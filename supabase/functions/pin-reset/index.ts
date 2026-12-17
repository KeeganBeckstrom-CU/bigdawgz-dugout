// Basepaths: emails a one-time code to a grown-up who forgot their PIN.
//
// SETUP (once):
//  1. Run supabase/basepaths-pin-reset.sql in the SQL Editor.
//  2. Make a Gmail app password for the team Gmail: myaccount.google.com/apppasswords
//     (2-Step Verification has to be on for that Gmail).
//  3. Supabase > Edge Functions > Secrets. Add two:
//       GMAIL_USER          the Gmail address the codes come from
//       GMAIL_APP_PASSWORD  the 16-letter app password
//  4. Supabase > Edge Functions > Deploy a new function > name it "pin-reset" > paste this file.
//  5. Open the function's settings and turn OFF "Verify JWT" (the app signs in with its own
//     tokens, and the database checks that token before anything is sent).
// The app shows "Email me a code" by itself once all of that is done.
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const USER = (Deno.env.get("GMAIL_USER") ?? "").trim();
const PASS = (Deno.env.get("GMAIL_APP_PASSWORD") ?? "").replace(/\s+/g, "");
const KNOWN = ["signed_out", "parents_only", "code_wait", "code_limit"];
const out = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return out({ error: "bad_method" }, 405);
  try {
    const b = await req.json();
    if (b.action === "ready") {
      if (!USER || !PASS) return out({ ready: false });
      const { error } = await sb.from("dg_pin_reset").select("account_id").limit(1);
      return out({ ready: !error });
    }
    if (b.action !== "send") return out({ error: "bad_action" }, 400);
    const tok = String(b.tok ?? "");
    if (!tok) return out({ error: "signed_out" }, 401);
    if (!USER || !PASS) return out({ error: "email_failed" }, 400);

    const { data: r, error } = await sb.rpc("dz_pin_reset_begin", { p_tok: tok });
    if (error) {
      const code = KNOWN.find((k) => error.message.includes(k));
      if (!code) console.error("begin failed:", error.message);
      return out({ error: code ?? "email_failed" }, code === "signed_out" ? 401 : 400);
    }
    const first = String(r.name ?? "").trim().split(/\s+/)[0] || "there";
    try {
      const mail = nodemailer.createTransport({
        host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass: PASS },
      });
      await mail.sendMail({
        from: { name: "Basepaths", address: USER },
        to: { name: "", address: r.email },
        subject: "Your Basepaths PIN code",
        text: `Hi ${first},\n\nYour Basepaths code is ${r.code}\n\nType it in the app to make a new PIN. It works for 15 minutes.\n\n` +
          `If you didn't ask for this, you can ignore this email. Your PIN hasn't changed.\n`,
        html: `<div style="background:#0C0F16;color:#F2F4F8;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;padding:32px 20px">` +
          `<div style="max-width:420px;margin:0 auto"><p style="font-size:20px;font-weight:bold;margin:0 0 20px">Basepaths</p>` +
          `<p style="margin:0 0 12px">Hi ${esc(first)}, here's your code to make a new PIN:</p>` +
          `<p style="font-size:34px;font-weight:bold;letter-spacing:8px;background:#151A24;border:1px solid #2A3040;border-radius:12px;padding:16px;text-align:center;margin:0 0 16px">${r.code}</p>` +
          `<p style="margin:0 0 12px">Type it in the app. It works for 15 minutes.</p>` +
          `<p style="color:#9AA3B2;font-size:14px;margin:0">If you didn't ask for this, you can ignore this email. Your PIN hasn't changed.</p></div></div>`,
      });
    } catch (e) {
      console.error("send failed:", String((e as Error)?.message ?? e));
      await sb.rpc("dz_pin_reset_undo", { p_tok: tok });
      return out({ error: "email_failed" }, 400);
    }
    return out({ ok: true });
  } catch (e) {
    console.error(String((e as Error)?.message ?? e));
    return out({ error: "email_failed" }, 400);
  }
});
