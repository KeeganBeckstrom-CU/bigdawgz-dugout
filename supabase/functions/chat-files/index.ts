// Basepaths: PDFs, GIFs and videos in team chat (Dec 31, 2026).
//
// SETUP (once):
//  1. Run supabase/basepaths-chat-joining.sql in the SQL Editor. It makes the private "chat-files" storage bucket.
//  2. Supabase > Edge Functions > Deploy a new function > name it "chat-files" > paste this file.
//     "Verify JWT": leave it the way the "push" function has it.
// No secrets to add.
//
// The file never goes through here. The database decides who may add or open one, and this hands out a link:
//   { action: "up", tok, room, name, type, size } -> { id, url }  a link to upload that one file to
//   { action: "open", tok, room, msg }            -> { url }      a link to that one file, good for an hour
//   { action: "tidy" }                            -> { gone }     removes files whose message was deleted
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const files = () => sb.storage.from("chat-files");
const KNOWN = ["signed_out", "no_team", "not_on_team", "parents_only", "grownups_only", "coach_only", "not_in_chat", "bad_room", "muted", "bad_file", "too_big", "bad_words", "slow_down", "storage_full", "gone"];
const out = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function ask(fn: string, args: Record<string, unknown>) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) {
    const code = KNOWN.find((k) => error.message.includes(k));
    if (!code) console.error(fn, error.message);
    throw new Error(code ?? "file_failed");
  }
  return data;
}
async function tidy() {
  const L = (await ask("dg_file_trash", {})) as { id: string; path: string }[];
  if (!L.length) return 0;
  const { error } = await files().remove(L.map((x) => x.path));
  if (error) throw new Error("file_failed");
  await ask("dg_file_trash", { p_done: L.map((x) => x.id) });
  return L.length;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return out({ error: "bad_method" }, 405);
  try {
    const b = await req.json();
    const tok = String(b.tok ?? "").slice(0, 200), room = String(b.room ?? "").slice(0, 40);
    if (b.action === "tidy") return out({ gone: await tidy() });
    if (b.action === "up") {
      const f = await ask("dg_file_start", { p_tok: tok, p_room: room, p_name: String(b.name ?? "").slice(0, 200), p_type: String(b.type ?? ""), p_size: Math.floor(Number(b.size) || 0) });
      const { data, error } = await files().createSignedUploadUrl(f.path);
      if (error) throw error;
      return out({ id: f.id, url: data.signedUrl });
    }
    if (b.action === "open") {
      const f = await ask("dg_file_open", { p_tok: tok, p_room: room, p_msg: Math.floor(Number(b.msg) || 0) });
      const { data, error } = await files().createSignedUrl(f.path, 3600);
      if (error) throw error;
      return out({ url: data.signedUrl });
    }
    return out({ error: "bad_action" }, 400);
  } catch (e) {
    const m = String((e as Error).message ?? e);
    if (!KNOWN.includes(m)) console.error(m);
    return out({ error: KNOWN.includes(m) ? m : "file_failed" }, 400);
  }
});
