/* Signing in and creating an account (Dec 17, 2026). Load right after launch.js.
   - One sign-in screen: email or username, password (with Show), Sign in. No "who are you?" first:
     one account works for every team and role.
   - "Forgot password?" under the password box emails a link (supabase/functions/account-email). The link opens
     the app at #reset=<token>, where they pick a new password and are signed in.
   - "Email me a sign-in code instead": a 6-digit code instead of the password.
   - Both email buttons only show once the email side answers "ready". Until then Forgot password says who
     can reset it. Kids who sign in with a username are told to ask the parent who made it.
   - Create an account: who it's for (Parent, Coach, Player), players give their birth year (under 13 → a parent
     sets them up), then name, email, password. An email that already has an account offers to sign in.
   - Backend: supabase/basepaths-signin.sql. Draws view 'zsign'; every other screen is the app's own. */
(function () {
  if (typeof netBoot !== 'function') return;
  function safe(f, d) { try { return f(); } catch (e) { return d; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function net() { return safe(function () { return !!NET && !BP.legacy; }, false); }
  function $(s) { return document.querySelector(s); }
  function ss(k, v) { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(k) || 'null'); if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  var EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  var SITE = window.BP_TEST ? 'test' : 'live';

  Object.assign(NERR, {
    no_account: "We couldn't find an account with that email. Check the spelling, or create an account.",
    code_wait: 'We just sent one. Give it a minute, then try again.',
    code_limit: "That's the most emails for today. Try again tomorrow.",
    email_failed: "The email didn't send. Try again in a minute.",
    bad_login: "That email or password isn't right. Try again, or tap Forgot password.",
    login_locked: 'Too many wrong passwords. Wait 15 minutes, then try again. To get in now, tap Forgot password, or have a parent change it.',
    taken: 'There is already an account with that email.'
  });
  function msg(e) { var m = (e && e.message) || String(e || ''); return NERR[m] || (/\s/.test(m) && !/function|schema|fetch|undefined/i.test(m) ? m : safe(function () { return nmsg(e); }, 'Something went wrong. Try again.')); }

  /* ---- state ---- */
  var Z = { step: 'in', email: '', msg: '', ok: '', busy: false, show: false, role: '', by: '', wait: 0, tok: '', name: '' };
  var READY = null;                        /* null = still asking, true/false = can the app send email */
  function ready() {
    if (READY !== null || !net()) return;
    var c = ss('bp-mail-ready'); if (c && Date.now() - c.t < 600000) { READY = c.r; return; }
    READY = false;   /* hide the email buttons until we hear back */
    fn({ action: 'ready' }).then(function (j) { READY = !!(j && j.ready); }, function () { READY = false; }).then(function () {
      ss('bp-mail-ready', { r: READY, t: Date.now() }); if (view === 'zsign') draw();
    });
  }
  async function fn(body) {
    var r; try { r = await fetch(NET.url.replace(/\/$/, '') + '/functions/v1/account-email', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: NET.key }, body: JSON.stringify(body) }); }
    catch (e) { throw new Error('offline'); }
    var j = await r.json().catch(function () { return null; });
    if (body.action === 'ready') return j;
    if (!r.ok || !j || j.error) throw new Error((j && j.error) || 'email_failed');
    return j;
  }

  /* ---- after any sign-in: My teams, where they pick the team ---- */
  async function finish(token, up) {
    TOK = token; try { localStorage.setItem('dz-token', TOK); } catch (e) {}
    ss('bp-want', { uid: null, org: null, park: true, any: true });
    var h = await bpLoadHome();
    try { bwRemember(TOK, h.user); } catch (e) {}
    auth = { mode: 'in', msg: '', busy: false, pw: '' };
    Z = { step: 'in', email: '', msg: '', ok: '', busy: false, show: false };
    BP.out = true; view = 'bphome'; render(); scrollTo(0, 0);
    var first = ((h.user && h.user.name) || '').split(' ')[0];
    toast((up ? 'Welcome to Basepaths' : 'Welcome back') + (first ? ', ' + first : '') + '!');
  }
  function busy(on, m) { Z.busy = on; if (m != null) { Z.msg = m; } draw(); }
  function err(e) { Z.busy = false; Z.ok = ''; Z.msg = msg(e); draw(); }
  function val(id) { var i = document.getElementById(id); return i ? i.value.trim() : ''; }
  function keepEmail() { var v = val('si-em'); if (v) Z.email = v; }
  function tick() {            /* the "send again" countdown */
    if (Z.wait <= 0) return; Z.wait--; var b = document.getElementById('si-again');
    if (b) { b.disabled = Z.wait > 0; b.textContent = Z.wait > 0 ? 'Send again in ' + Z.wait + 's' : (Z.step === 'sent' ? 'Send the link again' : 'Send a new code'); }
    if (Z.wait > 0) setTimeout(tick, 1000);
  }

  /* ---- actions ---- */
  async function signIn() {
    var em = val('si-em'), pw = (document.getElementById('si-pw') || {}).value || '';
    Z.email = em;
    if (!em || !pw) return err(new Error(em ? 'Type your password.' : 'Type your email or username.'));
    busy(true, '');
    try { var r = await rpc('dz_login', { p_email: em, p_pw: pw }); await finish(r.token, false); }
    catch (e) { err(e); }
  }
  async function sendLink(again) {
    if (!again) keepEmail(); var em = Z.email;
    if (!EMAIL.test(em)) return err(new Error(em ? 'bad_email' : 'Type the email you signed up with.'));
    busy(true, '');
    try { await fn({ action: 'link', email: em, site: SITE }); Z.busy = false; Z.msg = ''; Z.ok = again ? 'Sent again.' : ''; Z.step = 'sent'; Z.wait = 60; draw(); setTimeout(tick, 1000); }
    catch (e) { err(e); }
  }
  async function sendCode(again) {
    if (!again) keepEmail(); var em = Z.email;
    if (!EMAIL.test(em)) return err(new Error(em ? 'bad_email' : 'Type the email you signed up with.'));
    busy(true, '');
    try { await fn({ action: 'code', email: em }); Z.busy = false; Z.msg = ''; Z.ok = again ? 'New code sent.' : ''; Z.step = 'code2'; Z.wait = 60; draw(); setTimeout(tick, 1000); setTimeout(function () { var i = document.getElementById('si-code'); if (i) i.focus(); }, 60); }
    catch (e) { err(e); }
  }
  async function useCode() {
    var c = val('si-code').replace(/\D/g, '');
    if (c.length !== 6) return err(new Error('The code is 6 numbers.'));
    busy(true, '');
    try {
      var r = await rpc('dz_code_login', { p_email: Z.email, p_code: c });
      if (!r.ok) return err(new Error(r.err === 'bad_code' ? "That code isn't right. Check the email and try again." : 'That code ran out. Tap Send a new code.'));
      await finish(r.token, false);
    } catch (e) { err(e); }
  }
  async function checkReset() {
    Z.step = 'reset'; Z.busy = true; Z.msg = ''; draw();
    try {
      var r = await rpc('dz_reset_check', { p_token: Z.tok });
      Z.busy = false;
      if (!r.ok) { Z.step = 'dead'; } else { Z.name = r.name || ''; Z.email = r.email || ''; }
      draw(); var i = document.getElementById('si-pw'); if (i && Z.step === 'reset') i.focus();
    } catch (e) { Z.step = 'dead'; err(e); }
  }
  async function saveReset() {
    var pw = (document.getElementById('si-pw') || {}).value || '';
    if (pw.length < 6) return err(new Error('short_password'));
    busy(true, '');
    try {
      var r = await rpc('dz_reset_finish', { p_token: Z.tok, p_pw: pw });
      if (!r.ok) { Z.busy = false; Z.step = 'dead'; Z.msg = ''; return draw(); }
      Z.tok = '';
      safe(function () { bwAccts().filter(function (a) { return a.email && a.email === Z.email; }).forEach(function (a) { bwForget(a.id); }); });   /* that account's old sign-ins on this phone stopped working */
      await finish(r.token, false); toast('Password saved. You\'re signed in.');
    } catch (e) { err(e); }
  }
  async function signUp() {
    var nm = val('si-nm'), em = val('si-em'), pw = (document.getElementById('si-pw') || {}).value || '';
    Z.email = em; Z.name = nm;
    if (!nm) return err(new Error('need_name'));
    if (!EMAIL.test(em)) return err(new Error(em ? 'bad_email' : 'Type your email.'));
    if (pw.length < 6) return err(new Error('short_password'));
    busy(true, '');
    try { var r = await rpc('dz_signup', { p_email: em, p_pw: pw, p_name: nm, p_role: Z.role === 'player' ? 'player' : Z.role }); await finish(r.token, true); }
    catch (e) { if (e && e.message === 'taken') { Z.busy = false; Z.msg = ''; Z.step = 'taken'; return draw(); } err(e); }
  }
  function birth() {
    var y = +val('si-by'), now = new Date().getFullYear();
    if (!(y > now - 100 && y <= now - 3)) return err(new Error('Type the year you were born, like 2014.'));
    Z.by = y;
    if (safe(function () { return bkAge(y); }, now - y) < 13) { try { localStorage.setItem('bp-u13', '1'); } catch (e) {} Z.step = 'kid'; Z.msg = ''; return draw(); }
    Z.step = 'up2'; Z.msg = ''; draw(); focus('si-nm');
  }
  function focus(id) { setTimeout(function () { var i = document.getElementById(id); if (i) i.focus(); }, 60); }
  function to(step, keep) {
    if (!keep) keepEmail();
    Z.step = step; Z.msg = ''; Z.ok = ''; Z.busy = false; Z.show = false;
    if (step === 'up' && safe(function () { return localStorage.getItem('bp-u13') === '1'; }, false)) Z.blocked = true;
    draw(); scrollTo(0, 0);
    focus(step === 'in' ? (Z.email ? 'si-pw' : 'si-em') : step === 'forgot' || step === 'code' ? 'si-em' : step === 'up2' ? 'si-nm' : step === 'age' ? 'si-by' : '');
  }

  /* ---- drawing ---- */
  var LOGIN = { coach: 'Coach', parent: 'Parent', player: 'Player' };
  function pw(label, auto, hint) {
    return '<div class="si-f"><label for="si-pw">' + label + '</label><div class="si-pwrow"><input id="si-pw" name="password" type="' + (Z.show ? 'text' : 'password') + '" autocomplete="' + auto + '" autocapitalize="off" autocorrect="off" spellcheck="false"' + (hint ? ' aria-describedby="si-pwh"' : '') + '>' +
      '<button type="button" class="si-show" data-si="show" aria-pressed="' + Z.show + '">' + (Z.show ? 'Hide' : 'Show') + '</button></div>' + (hint ? '<small id="si-pwh">' + hint + '</small>' : '') + '</div>';
  }
  function em(label, auto, kid) {
    return '<div class="si-f"><label for="si-em">' + label + '</label><input id="si-em" name="' + (auto === 'username' ? 'username' : 'email') + '" type="' + (kid ? 'text' : 'email') + '" inputmode="email" autocomplete="' + auto + '" autocapitalize="off" autocorrect="off" spellcheck="false" value="' + E(Z.email) + '"' + (kid ? ' placeholder="you@email.com or your username"' : ' placeholder="you@email.com"') + '></div>';
  }
  function note() { return (Z.msg ? '<p class="si-msg" role="alert">' + E(Z.msg) + '</p>' : '') + (Z.ok ? '<p class="si-ok" role="status">' + E(Z.ok) + '</p>' : ''); }
  function btn(t, a, cls) { return '<button type="' + (a === 'submit' ? 'submit' : 'button') + '" class="si-b ' + (cls || '') + '"' + (a === 'submit' ? '' : ' data-si="' + a + '"') + (Z.busy ? ' disabled' : '') + '>' + (Z.busy && a === 'submit' ? '<i class="si-spin" aria-hidden="true"></i>' : '') + t + '</button>'; }
  function back(t, step) { return '<button type="button" class="si-back" data-si="to:' + (step || 'in') + '">‹ ' + (t || 'Back to sign in') + '</button>'; }
  function head(t, p) { return '<h1>' + t + '</h1>' + (p ? '<p class="si-lead">' + p + '</p>' : ''); }
  var FOOT = '<p class="si-foot"><a href="../privacy.html" target="_blank" rel="noopener">Privacy</a> · <a href="../terms.html" target="_blank" rel="noopener">Terms</a></p>';

  function body() {
    var s = Z.step, kidName = Z.email && Z.email.indexOf('@') < 0;
    if (s === 'in') return head('Sign in') +
      '<form data-si-form="in" novalidate>' + em('Email or username', 'username', true) + pw('Password', 'current-password') +
      '<button type="button" class="si-link si-forgot" data-si="to:forgot">Forgot password?</button>' + note() + btn('Sign in', 'submit', 'pri') + '</form>' +
      (READY ? btn('Email me a sign-in code instead', 'to:code', 'ghost') : '') +
      '<div class="si-or"><span>New to Basepaths?</span></div>' + btn('Create an account', 'to:up', 'sec');
    if (s === 'forgot') {
      if (kidName) return back() + head('Forgot your password?', 'You sign in with a username, so the parent who set it up can reset it. On their Basepaths account they tap <b>My players</b>, then <b>Change password</b> under your name.') +
        btn('Back to sign in', 'to:in', 'pri') + '<button type="button" class="si-link" data-si="clearem">I sign in with an email</button>';
      if (!READY) return back() + head('Forgot your password?', 'Ask your coach to reset it for you. Then sign in with the new password they give you.') + btn('Back to sign in', 'to:in', 'pri');
      return back() + head('Forgot your password?', "Type your email and we'll send you a link to pick a new one.") +
        '<form data-si-form="forgot" novalidate>' + em('Email', 'email') + note() + btn('Email me a link', 'submit', 'pri') + '</form>';
    }
    if (s === 'sent') return head('Check your email', 'We sent a link to <b>' + E(Z.email) + '</b>. Open it on this phone to pick a new password. It works for 1 hour.') +
      '<p class="si-tip">Not there? Check spam or junk, or try the email again in a minute.</p>' + note() +
      '<button type="button" class="si-b sec" id="si-again" data-si="relink" disabled>Send again in ' + Z.wait + 's</button>' + btn('Back to sign in', 'to:in', 'ghost');
    if (s === 'code') return back() + head('Sign in with a code', "We'll email you a 6-digit code. No password needed.") +
      '<form data-si-form="code" novalidate>' + em('Email', 'email') + note() + btn('Email me a code', 'submit', 'pri') + '</form>';
    if (s === 'code2') return back('Use my password instead') + head('Check your email', 'Type the 6-digit code we sent to <b>' + E(Z.email) + '</b>.') +
      '<form data-si-form="code2" novalidate><div class="si-f"><label for="si-code">Code</label><input id="si-code" class="si-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="6" placeholder="123456"></div>' + note() + btn('Sign in', 'submit', 'pri') + '</form>' +
      '<p class="si-tip">Not there? Check spam or junk.</p><button type="button" class="si-b sec" id="si-again" data-si="recode"' + (Z.wait > 0 ? ' disabled' : '') + '>' + (Z.wait > 0 ? 'Send again in ' + Z.wait + 's' : 'Send a new code') + '</button>';
    if (s === 'reset') return Z.busy && !Z.email ? head('One moment…') + '<i class="si-spin big" aria-label="Checking your link"></i>' :
      head('Pick a new password', (Z.name ? 'Hi ' + E(Z.name) + '. ' : '') + 'This is for <b>' + E(Z.email) + '</b>.') +
      '<form data-si-form="reset" novalidate><input type="email" name="username" autocomplete="username" value="' + E(Z.email) + '" class="si-hid" tabindex="-1" aria-hidden="true">' +
      pw('New password', 'new-password', 'At least 6 characters.') + note() + btn('Save and sign in', 'submit', 'pri') + '</form>';
    if (s === 'dead') return head('That link ran out', 'Reset links work once, for 1 hour. Send yourself a new one.') + note() + btn('Send a new link', 'to:forgot', 'pri') + btn('Back to sign in', 'to:in', 'ghost');
    if (s === 'up') return back() + head('Create an account', "Who's it for?") + '<div class="si-roles">' +
      role('parent', 'Parent or family', "Your player's schedule, homework and payments") +
      role('coach', 'Coach', 'Run your team, plan practice, send homework') +
      role('player', 'Player', 'Drills, games and homework') + '</div>' +
      '<p class="si-tip">Brother or sister of a player? Open the invite link they sent you.</p>';
    if (s === 'age') return back('Back', 'up') + head('What year were you born?') +
      '<form data-si-form="age" novalidate><div class="si-f"><label for="si-by">Birth year</label><input id="si-by" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="2014" autocomplete="bday-year"></div>' + note() + btn('Next', 'submit', 'pri') + '</form>';
    if (s === 'kid') return head('Ask a parent to set you up', 'Players under 13 get their account from a parent. Your parent creates a <b>Parent</b> account, taps <b>My players</b>, then <b>Add my player</b>. They give you a username and password.') +
      btn('I have a username, sign in', 'to:in', 'pri') + btn("I'm the parent: create my account", 'role:parent', 'sec');
    if (s === 'up2') {
      var r = Z.role, next = r === 'coach' ? "Next you'll make your team, or find it if another coach already did." : r === 'parent' ? "Next you'll find your team and ask to join. Your coach approves you." : "Next you'll find your team. Your coach approves you.";
      return back('Back', r === 'player' ? 'age' : 'up') + head('Create your ' + LOGIN[r].toLowerCase() + ' account') +
        '<form data-si-form="up" novalidate><div class="si-f"><label for="si-nm">Your name</label><input id="si-nm" name="name" autocomplete="name" autocapitalize="words" placeholder="First and last name" value="' + E(Z.name || '') + '"></div>' +
        em('Email', 'email') + pw('Password', 'new-password', 'At least 6 characters.') + note() + btn('Create account', 'submit', 'pri') + '</form>' +
        '<p class="si-tip">' + next + ' No confirmation email needed.</p>';
    }
    if (s === 'taken') return head('You already have an account', '<b>' + E(Z.email) + '</b> is already signed up. Sign in with it instead.') +
      btn('Sign in', 'to:in', 'pri') + '<button type="button" class="si-link" data-si="to:forgot">Forgot password?</button>';
    return '';
  }
  function role(k, t, s) { return '<button type="button" class="si-role" data-si="role:' + k + '"><b>' + t + '</b><small>' + s + '</small><i aria-hidden="true">›</i></button>'; }
  function draw() {
    var a = document.getElementById('app'); if (!a) return;
    var f = document.activeElement && document.activeElement.id, v = {}, same = a.firstChild && a.firstChild.dataset && a.firstChild.dataset.step === Z.step;
    if (same) ['si-em', 'si-nm', 'si-pw', 'si-code', 'si-by'].forEach(function (id) { var i = document.getElementById(id); if (i) v[id] = i.value; });
    if (!same) f = null;
    a.innerHTML = '<div class="si" data-step="' + Z.step + '"><div class="si-card"><div class="si-brand">' + safe(function () { return BPMARK(48); }, '') + safe(function () { return BPWM; }, '<b>Basepaths</b>') + '</div>' + body() + '</div>' + FOOT + '</div>';
    Object.keys(v).forEach(function (id) { var i = document.getElementById(id); if (i && !i.value && v[id]) i.value = v[id]; });
    var sh = document.getElementById('sheet'); if (sh) { sh.innerHTML = ''; sh.className = ''; }
    if (f) { var x = document.getElementById(f); if (x) { x.focus(); try { var n = x.value.length; x.setSelectionRange(n, n); } catch (e) {} } }
    document.documentElement.classList.add('si-on');
  }

  /* ---- hooks into the app ---- */
  window.zSign = function (step, m) { Z.msg = m || ''; Z.ok = ''; Z.busy = false; Z.step = step || 'in'; view = 'zsign'; ready(); render(); scrollTo(0, 0); };
  var r0 = render;
  render = function () {
    /* the app's old sign-in form → this screen (keeps its message, like "Your account is deleted.") */
    if (net() && view === 'auth' && !TOK && !safe(function () { return zBooting(); }, false)) {
      Z.step = auth && auth.mode === 'up' ? 'up' : 'in'; Z.msg = (auth && auth.msg && !/…$/.test(auth.msg)) ? auth.msg : ''; Z.ok = ''; Z.busy = false;
      if (auth && auth.keep && auth.keep.ae) Z.email = auth.keep.ae;
      view = 'zsign'; ready();
    }
    if (view === 'zsign') { draw(); return; }
    document.documentElement.classList.remove('si-on');
    r0.apply(this, arguments);
  };
  /* a reset link: #reset=<token> opens the "new password" screen, signed in or not */
  var RT = ((window.ZHASH || location.hash || '').match(/reset=([0-9a-f]{64})/) || [])[1];
  window.addEventListener('hashchange', function () {   /* a reset link opened while the app was already open */
    var t = (location.hash.match(/reset=([0-9a-f]{64})/) || [])[1]; if (!t || !net()) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    Z.tok = t; view = 'zsign'; ready(); checkReset();
  });
  if (RT) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    var nb = netBoot;
    netBoot = async function () { if (!net()) return nb.apply(this, arguments); Z.tok = RT; view = 'zsign'; ready(); await checkReset(); };
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-si]'); if (!b || view !== 'zsign') return;
    e.preventDefault(); e.stopImmediatePropagation();
    var a = b.dataset.si, x = a.split(':');
    if (a === 'show') { Z.show = !Z.show; var i = document.getElementById('si-pw'); if (i) { i.type = Z.show ? 'text' : 'password'; i.focus(); } b.textContent = Z.show ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', String(Z.show)); return; }
    if (Z.busy) return;
    if (x[0] === 'to') return to(x[1]);
    if (x[0] === 'role') { Z.role = x[1]; return to(x[1] === 'player' ? (safe(function () { return localStorage.getItem('bp-u13') === '1'; }, false) ? 'kid' : 'age') : 'up2'); }
    if (a === 'relink') return sendLink(true);
    if (a === 'recode') return sendCode(true);
    if (a === 'clearem') { Z.email = ''; return to('forgot', true); }
  }, true);
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('[data-si-form]'); if (!f) return;
    e.preventDefault(); if (Z.busy) return;
    var k = f.dataset.siForm;
    if (k === 'in') signIn(); else if (k === 'forgot') sendLink(false); else if (k === 'code') sendCode(false);
    else if (k === 'code2') useCode(); else if (k === 'reset') saveReset(); else if (k === 'age') birth(); else if (k === 'up') signUp();
  }, true);
  document.addEventListener('input', function (e) {   /* the code signs in by itself at 6 numbers */
    if (e.target && e.target.id === 'si-code' && e.target.value.replace(/\D/g, '').length === 6 && !Z.busy) useCode();
  });

  var st = document.createElement('style');
  st.textContent =
    'html.si-on body{background:radial-gradient(120% 40% at 50% -6%,rgba(47,111,214,.45),transparent 70%),#070a12 fixed}' +
    'html.si-on body::before{content:"";position:fixed;inset:0;background:linear-gradient(180deg,rgba(8,12,24,.72),rgba(8,12,24,.9));backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);pointer-events:none}' +
    '.si{position:relative;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;padding:calc(24px + env(safe-area-inset-top)) 18px calc(24px + env(safe-area-inset-bottom));max-width:440px;margin:0 auto;color:#f2f4f8;font:400 16px/1.45 Inter,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '.si-card{background:rgba(16,22,36,.86);border:1px solid rgba(255,255,255,.1);border-radius:24px;padding:24px 20px 22px;box-shadow:0 18px 50px rgba(0,0,0,.45)}' +
    '.si-brand{display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:18px}.si-brand svg{border-radius:22%;flex:none}.si-brand .bpwm{font-size:26px;color:#f2f4f8}.si-brand .bpwm span{color:#3D8BFF}' +
    '.si h1{margin:0 0 6px;font:700 26px/1.15 Archivo,Inter,sans-serif;text-align:center}' +
    '.si-lead{margin:0 0 18px;color:#c3cad6;text-align:center}.si-lead b,.si-tip b{color:#fff}' +
    '.si form{display:grid;gap:14px;margin-top:14px}.si-f{display:grid;gap:6px}.si-f label{font-weight:600;font-size:15px;color:#dfe4ec}.si-f small{color:#9aa3b2;font-size:13.5px}' +
    '.si input{width:100%;box-sizing:border-box;min-height:52px;padding:12px 14px;border-radius:14px;border:1.5px solid #34405a;background:#0c1220;color:#fff;font:500 17px Inter,-apple-system,sans-serif;outline:none}' +
    '.si input::placeholder{color:#6f7a8e}.si input:focus{border-color:#3D8BFF;box-shadow:0 0 0 3px rgba(61,139,255,.3)}' +
    '.si-pwrow{position:relative}.si-pwrow input{padding-right:78px}' +
    '.si-show{position:absolute;right:6px;top:50%;transform:translateY(-50%);min-width:60px;min-height:40px;border:0;border-radius:10px;background:#1c2638;color:#cfe0ff;font:600 15px Inter,sans-serif;cursor:pointer}' +
    '.si-forgot{justify-self:end;margin-top:-6px}' +
    '.si-link{background:none;border:0;padding:8px 2px;color:#8fbcff;font:600 15px Inter,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer;min-height:44px}' +
    '.si .si-link:not(.si-forgot){display:block;margin:6px auto 0}' +
    '.si-b{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:54px;margin-top:10px;border-radius:14px;border:0;font:700 17px Inter,sans-serif;cursor:pointer}' +
    'form .si-b{margin-top:0}.si-b.pri{background:#3D8BFF;color:#08111f}.si-b.sec{background:#1c2638;color:#fff;border:1.5px solid #34405a}.si-b.ghost{background:none;color:#cfe0ff}.si-b:disabled{opacity:.6;cursor:default}' +
    '.si-or{display:flex;align-items:center;gap:10px;margin:20px 0 0;color:#9aa3b2;font-size:14px}.si-or::before,.si-or::after{content:"";flex:1;height:1px;background:#2a3346}' +
    '.si-msg{margin:0;padding:10px 12px;border-radius:12px;background:rgba(255,92,92,.14);border:1px solid rgba(255,92,92,.4);color:#ffd2d2;font-size:15px}' +
    '.si-ok{margin:0;padding:10px 12px;border-radius:12px;background:rgba(70,200,120,.14);border:1px solid rgba(70,200,120,.4);color:#c9f5d8;font-size:15px}' +
    '.si-tip{margin:14px 0 0;color:#9aa3b2;font-size:14.5px;text-align:center}' +
    '.si-back{display:inline-flex;align-items:center;min-height:40px;margin:-6px 0 8px -4px;padding:0 6px;background:none;border:0;color:#8fbcff;font:600 15px Inter,sans-serif;cursor:pointer}' +
    '.si-roles{display:grid;gap:10px;margin-top:6px}.si-role{display:grid;grid-template-columns:1fr 14px;align-items:center;gap:2px 10px;width:100%;min-height:68px;padding:12px 16px;border-radius:16px;border:1.5px solid #34405a;background:#121a2b;color:#fff;text-align:left;cursor:pointer}' +
    '.si-role b{font:700 17px Inter,sans-serif}.si-role small{grid-column:1;color:#aab3c2;font-size:14px}.si-role i{grid-row:1/3;grid-column:2;font-style:normal;font-size:22px;color:#8fbcff}' +
    '.si-code{text-align:center;letter-spacing:.4em;font-size:26px!important;font-weight:700!important}' +
    '.si-hid{position:absolute!important;width:1px!important;height:1px!important;opacity:0;pointer-events:none}' +
    '.si-foot{margin:16px 0 0;text-align:center;font-size:13.5px;color:#9aa3b2}.si-foot a{color:#9aa3b2}' +
    '.si-spin{width:18px;height:18px;border-radius:50%;border:2.5px solid rgba(8,17,31,.3);border-top-color:#08111f;animation:sisp .8s linear infinite}.si-spin.big{display:block;width:36px;height:36px;margin:18px auto;border-color:rgba(61,139,255,.25);border-top-color:#3D8BFF}' +
    '@keyframes sisp{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.si-spin{animation-duration:2s}}' +
    'html.si-on #zbar,html.si-on .nav,html.si-on #pnav{display:none!important}' +
    /* the app's painted theme styles every input, button and h1: keep these screens clean */
    'html.si-on body{background:radial-gradient(120% 40% at 50% -6%,rgba(47,111,214,.45),transparent 70%),#070a12 fixed!important}' +   /* Dec 18: Basepaths blue, no park photo */
    'html.si-on .si h1{text-shadow:none!important;color:#fff!important}' +
    'html.si-on .si input{background:#0c1220!important;border:1.5px solid #34405a!important;color:#fff!important;border-radius:14px!important;box-shadow:none!important}' +
    'html.si-on .si input:focus{border-color:#3D8BFF!important;box-shadow:0 0 0 3px rgba(61,139,255,.3)!important}html.si-on .si input::placeholder{color:#6f7a8e!important}' +
    'html.si-on .si .si-b{border-radius:14px!important;box-shadow:none!important;text-shadow:none!important;font:700 17px Inter,-apple-system,sans-serif!important}' +
    'html.si-on .si .si-b.pri{background:#3D8BFF!important;color:#08111f!important;border:0!important}' +
    'html.si-on .si .si-b.sec{background:#1c2638!important;color:#fff!important;border:1.5px solid #34405a!important}' +
    'html.si-on .si .si-b.ghost{background:none!important;color:#8fbcff!important;border:0!important}' +
    'html.si-on .si .si-show{background:#1c2638!important;color:#cfe0ff!important;border:0!important;box-shadow:none!important}' +
    'html.si-on .si .si-role{background:#121a2b!important;border:1.5px solid #34405a!important;box-shadow:none!important}';
  document.head.appendChild(st);
})();
