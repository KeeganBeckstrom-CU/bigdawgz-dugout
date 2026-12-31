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

// ---------- what the banner and the lock screen say (Dec 31) ----------
// The bell keeps the fuller wording the database wrote. On a phone the title says who or what, the next line says
// the rest: no emoji, no "(Coach)", nothing twice. A sore arm is never spelled out on a lock screen.
const bare = (s: string) => s.replace(/^[^\p{L}\p{N}"'(]+/u, "").trim();
const who = (s: string) => s.replace(/ \([^()]*\)$/, "").trim();
type Words = { title: string; body: string; line?: string; chat?: boolean };
function words(kind: string, title: string, body: string): Words {
  const t = bare(title || ""), b = (body || "").trim();
  let m: RegExpMatchArray | null;
  if (kind === "chat" && title.startsWith("💬")) {
    const i = t.indexOf(" · "), name = who(i < 0 ? t : t.slice(0, i)), room = i < 0 ? "" : t.slice(i + 3);
    if (!room) return { title: name, body: b, line: b, chat: true };
    const line = /^Sent a /.test(b) ? `${name} ${b[0].toLowerCase()}${b.slice(1)}` : `${name}: ${b}`;
    return { title: room, body: line, line, chat: true };
  }
  if (title.startsWith("📣")) return { title: `Announcement from ${who(t)}`, body: b };
  if (kind === "sched") return { title: "Schedule change", body: b.replace(/^Changed: /, "") };
  if (kind === "form") return { title: "Form to sign", body: b.replace(/ · Tap to sign it$/, "") };
  if (kind === "join" && (m = b.match(/^(.+?) asked to join as an? ([a-z ]+?)(?: \((.+)\))?$/))) {
    return { title: `${m[1]} wants to join`, body: m[3] ? `${m[2] === "parent" ? "Parent" : "Family"} of ${m[3]}. Tap to approve.` : `As a ${m[2]}. Tap to approve.` };
  }
  if (kind === "out" && (m = b.match(/^(.+?) can't make it(?:: (.+))?$/))) return { title: `${m[1]} can't make it`, body: m[2] || "Tap to see who's coming" };
  if (kind === "arm" && (m = b.match(/^(.+?) has a sore arm \(from (.+)\)\./))) return { title: `Check in with ${m[1]} before throwing`, body: `${m[2]} sent a note. Tap to read it.` };
  return { title: t || "Basepaths", body: b };
}
// The team's name is only worth a line for someone on more than one team. If this can't be looked up, it's shown.
async function manyTeams(ends: string[]): Promise<Set<string> | null> {
  try {
    const { data: p, error } = await sb.from("dg_push").select("endpoint, account_id").in("endpoint", ends);
    if (error || !p) return null;
    const { data: t, error: e2 } = await sb.from("dg_members").select("account_id").eq("status", "active").in("account_id", [...new Set(p.map((x) => x.account_id))]);
    if (e2 || !t) return null;
    const n: Record<string, number> = {};
    for (const x of t) n[x.account_id] = (n[x.account_id] || 0) + 1;
    return new Set(p.filter((x) => n[x.account_id] > 1).map((x) => x.endpoint));
  } catch { return null; }
}

type Plan = { title: string; body: string; path?: string; tag?: string; team?: string; site?: string; subs?: { endpoint: string; keys: { p256dh: string; auth: string } }[] };
async function deliver(plan: Plan, kind: string, site: string) {
  const subs = plan?.subs ?? [];
  if (!subs.length) return 0;
  await vapid();
  const w = words(kind, plan.title, plan.body);
  const many = plan.team && kind !== "test" ? await manyTeams(subs.map((s) => s.endpoint)) : new Set<string>();
  // one alert per chat (sw.js folds the older one in). Anything else stands alone, so a second one never hides the first.
  const tag = w.chat || kind === "test" ? plan.tag || kind : `${plan.tag || kind}-${Date.now()}`;
  const pack = (team: string) => JSON.stringify({ title: w.title, body: w.body, line: w.line, team, url: (SITES[site] ?? SITES.live) + (plan.path || "app/"), tag, chat: !!w.chat });
  const plain = pack(""), named = pack(plan.team || "");
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification(s, !many || many.has(s.endpoint) ? named : plain, { TTL: 60 * 60 * 24, urgency: kind === "test" ? "high" : "normal" });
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
