// Basepaths: emails a "reset your password" link, or a 6-digit sign-in code.
//
// SETUP (once):
//  1. Run supabase/basepaths-signin.sql in the SQL Editor.
//  2. The two Gmail secrets the PIN emails used (skip if they're already there):
//     Supabase > Edge Functions > Secrets. Add:
//       GMAIL_USER          the Gmail address the emails come from
//       GMAIL_APP_PASSWORD  a 16-letter app password from myaccount.google.com/apppasswords
//                           (2-Step Verification has to be on for that Gmail)
//  3. Supabase > Edge Functions > Deploy a new function > name it "account-email" > paste this file.
//     "Verify JWT" can stay on: the app's publishable key passes it.
// The app only shows "Forgot password?" and "Email me a code" once this answers ready.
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
// where a reset link opens. Only these two, so a link can never point anywhere else.
const SITES: Record<string, string> = {
  live: "https://keeganbeckstrom-cu.github.io/bigdawgz-dugout/app/",
  test: "https://keeganbeckstrom-cu.github.io/bigdawgz-dugout-next/test/app/",
};
const KNOWN = ["no_account", "code_wait", "code_limit"];
const out = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const wrap = (inner: string) =>
  `<div style="background:#0C0F16;color:#F2F4F8;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;padding:32px 20px">` +
  `<div style="max-width:420px;margin:0 auto"><p style="font-size:20px;font-weight:bold;margin:0 0 20px">Basepaths</p>${inner}</div></div>`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return out({ error: "bad_method" }, 405);
  try {
    const b = await req.json();
    if (b.action === "ready") {
      if (!USER || !PASS) return out({ ready: false, why: "gmail" });
      const { error } = await sb.from("dg_acct_mail").select("account_id").limit(1);
      return out({ ready: !error, why: error ? "sql" : "" });
    }
    const kind = b.action === "link" ? "link" : b.action === "code" ? "code" : "";
    if (!kind) return out({ error: "bad_action" }, 400);
    const email = String(b.email ?? "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return out({ error: "bad_email" }, 400);
    const site = SITES[String(b.site ?? "live")] ?? SITES.live;
    if (!USER || !PASS) return out({ error: "email_failed" }, 400);

    const { data: r, error } = await sb.rpc("dz_mail_begin", { p_email: email, p_kind: kind });
    if (error) {
      const code = KNOWN.find((k) => error.message.includes(k));
      if (!code) console.error("begin failed:", error.message);
      return out({ error: code ?? "email_failed" }, 400);
    }
    const first = String(r.name ?? "").trim().split(/\s+/)[0] || "there";
    const link = `${site}#reset=${r.secret}`;
    const mailText = kind === "link"
      ? `Hi ${first},\n\nTap this link to pick a new Basepaths password:\n${link}\n\nIt works once, for 1 hour.\n\n` +
        `If you didn't ask for this, you can ignore this email. Your password hasn't changed.\n`
      : `Hi ${first},\n\nYour Basepaths sign-in code is ${r.secret}\n\nType it in the app. It works for 10 minutes.\n\n` +
        `If you didn't ask for this, you can ignore this email. Nobody can sign in without the code.\n`;
    const mailHtml = kind === "link"
      ? wrap(`<p style="margin:0 0 16px">Hi ${esc(first)}, tap the button to pick a new password.</p>` +
          `<p style="margin:0 0 16px"><a href="${esc(link)}" style="display:inline-block;background:#3D8BFF;color:#0C0F16;font-weight:bold;text-decoration:none;padding:14px 24px;border-radius:12px">Pick a new password</a></p>` +
          `<p style="margin:0 0 12px">It works once, for 1 hour.</p>` +
          `<p style="color:#9AA3B2;font-size:14px;margin:0">If you didn't ask for this, you can ignore this email. Your password hasn't changed.</p>`)
      : wrap(`<p style="margin:0 0 12px">Hi ${esc(first)}, here's your sign-in code:</p>` +
          `<p style="font-size:34px;font-weight:bold;letter-spacing:8px;background:#151A24;border:1px solid #2A3040;border-radius:12px;padding:16px;text-align:center;margin:0 0 16px">${r.secret}</p>` +
          `<p style="margin:0 0 12px">Type it in the app. It works for 10 minutes.</p>` +
          `<p style="color:#9AA3B2;font-size:14px;margin:0">If you didn't ask for this, you can ignore this email. Nobody can sign in without the code.</p>`);
    try {
      const mail = nodemailer.createTransport({
        host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass: PASS },
      });
      await mail.sendMail({
        from: { name: "Basepaths", address: USER },
        to: { name: "", address: r.email },
        subject: kind === "link" ? "Reset your Basepaths password" : `${r.secret} is your Basepaths code`,
        text: mailText,
        html: mailHtml,
      });
    } catch (e) {
      console.error("send failed:", String((e as Error)?.message ?? e));
      await sb.rpc("dz_mail_undo", { p_email: email, p_kind: kind });
      return out({ error: "email_failed" }, 400);
    }
    return out({ ok: true });
  } catch (e) {
    console.error(String((e as Error)?.message ?? e));
    return out({ error: "email_failed" }, 400);
  }
});
