// Basepaths: phone notifications (Web Push).
//
// SETUP (once):
//  1. Run supabase/basepaths-push.sql in the SQL Editor.
//  2. Supabase > Edge Functions > Deploy a new function > name it "push" > paste this file.
//     "Verify JWT" can stay on: the app's publishable key passes it.
// No secrets to add: the first time it runs it makes its own sending keys (VAPID) and keeps
// them in the dg_push_keys table, which only the server can read.
//
// The app calls it with:
//   { action: "key" }                                   -> { key }  (the public key phones subscribe with)
//   { action: "send", tok, kind, data, site }           -> { sent } (the database decides who gets it and what it says)
// The database's every-minute timer calls it with (Dec 31: deploy this file again for it):
//   { action: "due" }                                   -> { sent } alerts for chat messages that were sent later, once each
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
// where a tap on a notification opens. Only these two.
const SITES: Record<string, string> = {
  live: "https://keeganbeckstrom-cu.github.io/bigdawgz-dugout/",
  test: "https://keeganbeckstrom-cu.github.io/bigdawgz-dugout-next/test/",
};
const KINDS = ["test", "ann", "sched", "hw", "form", "chat", "join", "out", "arm"];
const KNOWN = ["signed_out", "no_team", "not_on_team", "not_coach", "not_active", "nothing_to_send", "slow_down", "bad_kind"];
const out = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

let keys: { pub: string; priv: string } | null = null;
async function vapid() {
  if (keys) return keys;
  let { data } = await sb.from("dg_push_keys").select("pub, priv").eq("id", 1).maybeSingle();
  if (!data) {
    const k = webpush.generateVAPIDKeys();
    await sb.from("dg_push_keys").insert({ id: 1, pub: k.publicKey, priv: k.privateKey });
    // if two calls raced, keep whichever one was saved first
    ({ data } = await sb.from("dg_push_keys").select("pub, priv").eq("id", 1).maybeSingle());
  }
  if (!data) throw new Error("no_keys");
  keys = data;
  webpush.setVapidDetails("mailto:keeganbeckstrom@gmail.com", data.pub, data.priv);
  return keys;
}

type Plan = { title: string; body: string; path?: string; tag?: string; team?: string; site?: string; subs?: { endpoint: string; keys: { p256dh: string; auth: string } }[] };
async function deliver(plan: Plan, kind: string, site: string) {
  const subs = plan?.subs ?? [];
  if (!subs.length) return 0;
  await vapid();
  const msg = JSON.stringify({
    title: plan.title,
    body: plan.team ? `${plan.body}\n${plan.team}` : plan.body,
    url: (SITES[site] ?? SITES.live) + (plan.path || "app/"),
    tag: plan.tag || kind,
  });
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification(s, msg, { TTL: 60 * 60 * 24, urgency: kind === "test" ? "high" : "normal" });
      sent++;
    } catch (e) {
      const st = (e as { statusCode?: number }).statusCode;
      if (st === 404 || st === 410) await sb.rpc("dg_push_gone", { p_endpoint: s.endpoint });
      else console.error("send failed:", st, String((e as Error).message ?? e).slice(0, 200));
    }
  }));
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return out({ error: "bad_method" }, 405);
  try {
    const b = await req.json();
    if (b.action === "key") {
      const k = await vapid();
      return out({ key: k.pub });
    }
    if (b.action === "due") {
      const { data, error } = await sb.rpc("dg_push_due");
      if (error) throw new Error(error.message);
      let sent = 0;
      for (const p of (data ?? []) as Plan[]) sent += await deliver(p, "chat", String(p.site ?? "live"));
      return out({ sent });
    }
    if (b.action !== "send") return out({ error: "bad_action" }, 400);
    const kind = String(b.kind ?? "");
    if (!KINDS.includes(kind)) return out({ error: "bad_kind" }, 400);
    const tok = String(b.tok ?? "");
    if (!tok || tok.length > 200) return out({ error: "signed_out" }, 400);
    const data = b.data && typeof b.data === "object" ? b.data : {};
    const { data: plan, error } = await sb.rpc("dg_push_plan", { p_tok: tok, p_kind: kind, p_data: data });
    if (error) {
      const code = KNOWN.find((k) => error.message.includes(k));
      if (!code) console.error("plan failed:", error.message);
      return out({ error: code ?? "push_failed" }, 400);
    }
    return out({ sent: await deliver(plan, kind, String(b.site ?? "live")) });
  } catch (e) {
    console.error(e);
    return out({ error: "push_failed" }, 500);
  }
});
