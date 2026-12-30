/* Creator portal: sign up, apply, submit videos, see pay. Data comes from the cp_*
   database functions (supabase/migrations/20261230000000_creator_platform.sql);
   every rule is enforced there, this page only shows it. */
(() => {
  const API = location.hostname === 'localhost' ? location.origin : 'https://tegznesegnhlqjtiwdjn.supabase.co';
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRlZ3puZXNlZ25obHFqdGl3ZGpuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMzNzQ0MjgsImV4cCI6MjEwODk1MDQyOH0.qWrpiGBBnfuHV3Eirr9G8RyZvKoXATshtyw-zesMVv4';
  const HELP = 'basimibsiesjr@gmail.com';
  const root = document.getElementById('app');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const usd = (n, short) => { n = Number(n || 0); return (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: short && Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }); };
  const num = (n) => Number(n || 0).toLocaleString('en-US');
  const date = (d) => new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const month = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const PLAT = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube' };
  const PAY = { paypal: ['PayPal', 'PayPal email'], wise: ['Wise', 'Wise email or @username'], zelle: ['Zelle (US)', 'Zelle email or phone'], venmo: ['Venmo (US)', 'Venmo @username'] };

  // ---------- session ----------
  const KEY = 'qs-creator-session';
  let ses = null; try { ses = JSON.parse(localStorage.getItem(KEY)); } catch {}
  const setSes = (s) => {
    ses = s && s.access_token ? { access_token: s.access_token, refresh_token: s.refresh_token, exp: Date.now() + s.expires_in * 1000 } : null;
    try { ses ? localStorage.setItem(KEY, JSON.stringify(ses)) : localStorage.removeItem(KEY); } catch {}
  };
  async function call(path, body, opt = {}) {
    let res;
    try {
      res = await fetch(API + path, { method: opt.method || 'POST', body: opt.raw || JSON.stringify(body || {}),
        headers: { apikey: ANON, Authorization: 'Bearer ' + (opt.anon ? ANON : ses.access_token), 'Content-Type': opt.type || 'application/json' } });
    } catch { throw new Error('No connection. Check your internet and try again.'); }
    const j = await res.json().catch(() => null);
    if (!res.ok) throw Object.assign(new Error((j && (j.message || j.msg || j.error_description)) || 'Something went wrong. Please try again.'), { status: res.status, code: j && (j.error_code || j.code) });
    return j;
  }
  let refreshing = null;
  function fresh() {
    if (!ses) return Promise.reject(Object.assign(new Error('Please log in again.'), { out: true }));
    if (ses.exp - Date.now() > 60000) return Promise.resolve();
    refreshing ||= call('/auth/v1/token?grant_type=refresh_token', { refresh_token: ses.refresh_token }, { anon: true })
      .then(setSes, (e) => { if (e.status >= 400 && e.status < 500 && e.status !== 429) { setSes(null); e = Object.assign(new Error('Please log in again.'), { out: true }); } throw e; })
      .finally(() => { refreshing = null; });
    return refreshing;
  }
  const rpc = async (fn, body) => { await fresh(); return call('/rest/v1/rpc/' + fn, body); };
  const login = async (email, password) => {
    try { setSes(await call('/auth/v1/token?grant_type=password', { email: email.trim().toLowerCase(), password }, { anon: true })); }
    catch (e) { throw e.code === 'invalid_credentials' ? new Error('That email and password don’t match.') : e; }
  };

  // ---------- helpers ----------
  let D = null, step = 0, busy = false;
  const top = (end = '') => `<header class="top"><img src="/icon.png" alt="" width="38" height="38"><b>Quran Scroll<small>Creator program</small></b><div class="end">${end}</div></header>`;
  const show = (html) => { root.innerHTML = html; };
  const toast = (t) => { document.querySelector('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2800); };
  const opts = (o, v, first) => (first ? `<option value="">${first}</option>` : '') + o.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(v ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('');
  /** Runs a form: locks the button, shows the error next to it. */
  function onForm(sel, fn) {
    const f = root.querySelector(sel); if (!f) return;
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault(); if (busy) return;
      const b = ev.submitter || f.querySelector('[type=submit]'), er = f.querySelector('.err'), label = b.textContent;
      busy = true; b.disabled = true; b.textContent = 'One moment…'; er.textContent = '';
      try { await fn(Object.fromEntries(new FormData(f)), f, b); }
      catch (e) { if (e.out) { busy = false; return auth('login', e.message); } er.textContent = e.message; b.disabled = false; b.textContent = label; }
      busy = false;
    });
  }
  const go = (h) => { if (location.hash === h) render(); else location.hash = h; };

  // ---------- log in, sign up, new password ----------
  function auth(mode, msg) {
    D = null;
    const up = mode === 'signup';
    show(`${top()}
      <div class="head"><h1>${up ? 'Create your creator account' : 'Welcome back'}</h1>
      <p>${up ? 'Then a short application. It takes about three minutes.' : 'Log in to see your videos and pay.'}</p></div>
      <form class="card" id="f">
        ${up ? '<label>Your name<input name="name" autocomplete="name" required maxlength="80"><small>Only we see this.</small></label>' : ''}
        <label>Email<input name="email" type="email" autocomplete="email" inputmode="email" required maxlength="200"></label>
        <label>Password<input name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" required ${up ? 'minlength="8" maxlength="72"' : ''}>${up ? '<small>At least 8 characters.</small>' : ''}</label>
        ${up ? '<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>' : ''}
        <p class="err" role="alert">${esc(msg || '')}</p>
        <button class="btn" type="submit">${up ? 'Create account' : 'Log in'}</button>
      </form>
      <div class="btns"><a class="link" href="${up ? '#login' : '#signup'}">${up ? 'I already have an account' : 'Create an account'}</a>
      ${up ? '' : `<a class="link" href="mailto:${HELP}?subject=${encodeURIComponent('Creator portal password')}">Forgot your password? Email us</a>`}</div>
      <p class="sm mut">${up ? 'We use your details to run the program and pay you. See the <a href="/privacy/">privacy policy</a>.' : ''} <a href="/creators/">How the program works</a></p>`);
    onForm('#f', async (v) => {
      if (up) {
        await call('/functions/v1/creator-portal', { action: 'signup', ...v }, { anon: true });
      }
      await login(v.email, v.password);
      history.replaceState(null, '', '#home');
      await load();
    });
  }
  function newPassword(token) {
    show(`${top()}<div class="head"><h1>Choose a new password</h1></div><form class="card" id="f">
      <label>New password<input name="password" type="password" autocomplete="new-password" required minlength="8" maxlength="72"><small>At least 8 characters.</small></label>
      <p class="err" role="alert"></p><button class="btn" type="submit">Save password</button></form>`);
    let done = false;
    onForm('#f', async (v) => {
      if (!done) {
        try { setSes(await call('/auth/v1/verify', { type: 'recovery', token_hash: token }, { anon: true })); done = true; }
        catch (e) { throw e.status ? new Error('This link has expired or was already used. Email us for a new one.') : e; }
      }
      await call('/auth/v1/user', { password: v.password }, { method: 'PUT' });
      history.replaceState(null, '', '#home'); toast('Password saved'); await load();
    });
  }

  // ---------- application ----------
  const DRAFT = 'qs-creator-draft';
  let form = null;
  function apply() {
    const m = D.member, T = D.terms;
    if (!form) {
      let saved = {}; try { saved = JSON.parse(sessionStorage.getItem(DRAFT)) || {}; } catch {}
      form = { name: m.name, viewers: m.viewers, residence: m.residence, about: m.about, code_wanted: m.code_wanted || '', adult: m.adult, accounts: m.accounts.length ? m.accounts : [{}], ...(saved.id === m.id ? saved.form : {}) };
    }
    const titles = ['Where do you post?', 'About you', 'The deal'];
    const bar = `<div class="bar" role="img" aria-label="Step ${step + 1} of 3">${[0, 1, 2].map((i) => `<i${i <= step ? ' class="on"' : ''}></i>`).join('')}</div>`;
    let f = '';
    if (step === 0) f = `${form.accounts.map((a, i) => `<div class="acct" data-i="${i}">
        <label>Platform<select name="platform">${opts(Object.entries(PLAT), a.platform)}</select></label>
        <label>Followers<input name="followers" inputmode="numeric" maxlength="20" value="${esc(a.followers)}" placeholder="5,000"></label>
        <label class="full">Username<input name="handle" value="${esc(a.handle)}" placeholder="@yourname" autocapitalize="none" autocorrect="off" maxlength="60" ${i ? '' : 'required'}></label></div>`).join('')}
      ${form.accounts.length < 4 ? '<button type="button" class="link" id="more">+ Add another account</button>' : ''}
      <p class="sm mut">No follower minimum. Put your main account first: people who open your link will see that username.</p>`;
    if (step === 1) f = `
      <label>Where are most of your viewers?<input name="viewers" required maxlength="200" value="${esc(form.viewers)}" placeholder="US, then UK"><small>Your platform’s stats show this under audience or followers.</small></label>
      <label>What do you usually post?<textarea name="about" required maxlength="1000" placeholder="A sentence or two is fine">${esc(form.about)}</textarea></label>
      <label>Which country do you live in?<input name="residence" required maxlength="80" autocomplete="country-name" value="${esc(form.residence)}"></label>
      <label>The code you’d like<input name="code_wanted" required pattern="[A-Za-z0-9_]{2,24}" maxlength="24" autocapitalize="none" autocorrect="off" value="${esc(form.code_wanted)}" placeholder="yourname"><small>Viewers type this in the app. Letters and numbers, no spaces.</small></label>`;
    if (step === 2) f = `${payTerms(T)}
      <div>${rules()}</div>
      <label class="check"><input type="checkbox" name="adult" required ${form.adult ? 'checked' : ''}><span>I’m 18 or over.</span></label>
      <label class="check"><input type="checkbox" name="agree" required><span>I agree to the pay terms, the pay details and the ground rules above. If I’m accepted, I’ll follow them on every video.</span></label>`;
    show(`${top('<button class="btn alt mini" data-out>Log out</button>')}
      ${bar}<div class="head"><h1>${titles[step]}</h1>${step === 2 ? '<p>Read this once. It’s what you agree to if we accept you.</p>' : ''}</div>
      <form class="card" id="f">${f}<p class="err" role="alert"></p>
      <button class="btn" type="submit">${step < 2 ? 'Continue' : m.status === 'submitted' ? 'Save changes' : 'Send application'}</button>
      ${step ? '<button class="link" type="button" id="back">Back</button>' : ''}</form>`);
    const el = root.querySelector('#f');
    const keep = () => {
      if (step === 0) form.accounts = [...el.querySelectorAll('.acct')].map((d) => ({ platform: d.querySelector('[name=platform]').value, followers: d.querySelector('[name=followers]').value, handle: d.querySelector('[name=handle]').value }));
      else if (step === 1) for (const k of ['viewers', 'about', 'residence', 'code_wanted']) form[k] = el.elements[k].value;
      else form.adult = el.elements.adult.checked;
      try { sessionStorage.setItem(DRAFT, JSON.stringify({ id: m.id, form })); } catch {}
    };
    el.addEventListener('input', keep);
    root.querySelector('#more')?.addEventListener('click', () => { keep(); form.accounts.push({}); apply(); });
    root.querySelector('#back')?.addEventListener('click', () => { keep(); step--; apply(); scrollTo(0, 0); });
    onForm('#f', async (v) => {
      keep();
      if (step < 2) { step++; apply(); scrollTo(0, 0); return; }
      try { D = await rpc('cp_save_application', { p: { ...form, agree: v.agree === 'on' }, p_submit: true }); }
      catch (e) { if (/code/i.test(e.message)) { step = 1; apply(); root.querySelector('.err').textContent = e.message; return; } throw e; }
      try { sessionStorage.removeItem(DRAFT); } catch {}
      form = null; step = 0; go('#home'); scrollTo(0, 0);
    });
  }

  function payTerms(T) {
    return `<div class="list">
      <div class="row"><div><b>Views</b><p class="sm">Videos with ${num(T.minViews)} views or more, up to ${num(T.maxViews)} views each</p></div><b class="num">${usd(T.cpm, 1)} per 1,000</b></div>
      <div class="row"><div><b>50,000 views</b><p class="sm">Bonus for that video</p></div><b class="num">+${usd(T.bonus50k, 1)}</b></div>
      <div class="row"><div><b>100,000 views</b><p class="sm">Another bonus for the same video</p></div><b class="num">+${usd(T.bonus100k, 1)}</b></div>
      <div class="row"><div><b>${T.subsNeeded} new subscribers</b><p class="sm">From your code in one month</p></div><b class="num">+${usd(T.subsBonus, 1)}</b></div>
      <div class="row"><div><b>Your code</b><p class="sm">Of what subscribers pay after Apple’s fee, for ${T.shareMonths} months</p></div><b class="num">${T.sharePercent}%</b></div>
      </div><p>Views and bonuses are capped at <b>${usd(T.monthlyCap, 1)} a month</b>. Your first ${T.trialDays} days of posting share one ${usd(T.monthlyCap, 1)} cap.</p>
      <div><details><summary>The pay details</summary><div><ul class="plain">
        <li><b>Counting.</b> We count views ${T.countDays} days after you post, from your platform’s own stats. Bought or boosted views don’t count.</li>
        <li><b>Views and bonuses</b> are paid the month after we count them. Anything over the cap doesn’t roll over.</li>
        <li><b>First ${T.trialDays} days.</b> The one cap covers every view payment and bonus from that time, the subscriber bonus included.</li>
        <li><b>Subscriber bonus.</b> Once a month at most. It counts first payments that weren’t refunded, so we work it out two weeks after the month ends.</li>
        <li><b>Code earnings</b> come later, because Apple pays us 30 to 45 days after the month ends. Refunds are taken off. The first code someone enters is the one that stays.</li>
        <li><b>Minimum payout</b> is ${usd(T.minPayout, 1)}. Smaller amounts roll over. We pay in US dollars and may ask for tax details before your first payment.</li>
        <li><b>If rates change</b> we tell you 14 days ahead. Videos already agreed, and people who already added your code, keep the old rates.</li>
        <li><b>Your videos stay yours.</b> We’ll ask before we reuse one.</li>
        <li><b>Stopping.</b> Either of us can stop any time. You’re still paid for videos already up, and for people who already added your code.</li>
      </ul></div></details></div>`;
  }
  const rules = () => `<details><summary>Ground rules</summary><div><ul class="plain">
      <li><b>Say it’s paid.</b> Say or show “ad” in the video itself, and turn on the platform’s paid partnership label too.</li>
      <li><b>Respect the text.</b> Show whole ayahs with their surah and number. No music over recitation, and get permission before using a reciter’s audio.</li>
      <li><b>Respectful images.</b> No depictions of Allah, prophets or angels, and no national flags.</li>
      <li><b>Be truthful.</b> Only say what’s true for you. No made-up reviews or numbers.</li>
      <li><b>Don’t speak for Allah.</b> No “Allah wants you to see this”, and no promises of reward for sharing or downloading. Leave rulings to scholars.</li>
      <li><b>No bought views, followers or installs.</b> We don’t pay for those videos.</li></ul></div></details>`;

  // ---------- waiting / declined ----------
  function waiting() {
    const m = D.member;
    const end = '<button class="btn alt mini" data-out>Log out</button>';
    if (m.status === 'declined') return show(`${top(end)}<div class="head"><h1>It isn’t a match right now</h1></div><div class="card"><p>Thank you for applying, ${esc(m.name)}.${m.decision_note ? ' ' + esc(m.decision_note) : ''}</p><p>If things change, write to <a class="brk" href="mailto:${HELP}">${HELP}</a>.</p></div>`);
    show(`${top(end)}<div class="head"><h1>We have your application</h1><p>We look at every one ourselves. Log in here to see the answer. We may also message you on the account you gave us.</p></div>
      <div class="card"><ol class="steps"><li class="done"><b>Application sent</b><span class="sm">${date(m.submitted_at)}</span></li><li><b>We review your account</b></li><li><b>You get your code and link</b></li></ol>
      <button class="btn alt" id="edit">Change my application</button></div>
      <div class="head"><h2>While you wait: what works</h2><p>Please don’t post yet. Only videos posted after you’re accepted count.</p></div>${library(true)}`);
    root.querySelector('#edit').onclick = () => { step = 0; apply(); };
    wireEmbeds();
  }

  // ---------- approved ----------
  const TABS = [['home', 'Home', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z'], ['videos', 'Videos', 'M4 5h16v14H4zM10 9l5 3-5 3z'], ['ideas', 'Ideas', 'M9 18h6M10 21h4M8 15a6 6 0 118 0z'], ['pay', 'Pay', 'M4 7h16v12H4zM4 11h16M15 15h2'], ['guide', 'Guide', 'M6 4h12v16H6zM9 8h6M9 12h6']];
  const tabs = (on) => `<nav class="tabs" aria-label="Main">${TABS.map(([k, l, p]) => `<a href="#${k}"${k === on ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>${l}</a>`).join('')}</nav>`;
  const ST = { idea: ['', 'We’re reading it'], agreed: ['do', 'Agreed: go post it'], review: ['', 'We’re checking it'], changes: ['bad', 'Needs a fix'], counting: ['good', 'Approved'], views_in: ['', 'Confirming views'], counted: ['good', 'Counted'], declined: ['bad', 'Not paid'] };
  const ready = (p) => p.status === 'counting' && p.count_on <= D.today;

  function postCard(p) {
    const [cls, label] = ready(p) ? ['do', 'Send your views'] : ST[p.status];
    const link = /^https:\/\//.test(p.url || '') ? `<a class="sm" href="${esc(p.url)}" target="_blank" rel="noopener">Open on ${PLAT[p.platform]}</a>` : '';
    let line = '';
    if (p.status === 'counting' && !ready(p)) line = `<p class="sm">We count views on ${date(p.count_on)}. Come back then.</p>`;
    if (p.status === 'counted') line = `<div class="row"><p class="sm">${num(p.counted_views)} views</p><b class="num">${usd(p.earned)}</b></div>${Number(p.earned_raw) > Number(p.earned || 0) ? '<p class="sm mut">Reduced by the cap.</p>' : !Number(p.earned) ? `<p class="sm mut">Under ${num(D.terms.minViews)} views, so nothing to pay this time.</p>` : ''}`;
    const act = ready(p) ? ['views', 'Send your views'] : D.member.status === 'approved' ? { agreed: ['link', 'Add the link'], changes: ['link', 'I’ve fixed it'] }[p.status] : null;
    return `<article class="card"><span class="pill ${cls}">${label}</span><div><h3>${esc(p.title)}</h3>${p.posted_on ? `<p class="sm mut">Posted ${date(p.posted_on)}</p>` : ''}</div>
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}${line}
      <div class="row">${link || '<span></span>'}${['idea', 'agreed', 'review', 'changes'].includes(p.status) ? `<button class="link sm" data-withdraw="${p.id}">Withdraw</button>` : ''}</div>
      ${act ? `<a class="btn" href="#${act[0]}-${p.id}">${act[1]}</a>` : ''}</article>`;
  }

  function home() {
    const m = D.member, b = D.balance, c = D.code_stats, link = `quranscrollapp.com/c/${m.code}`;
    const todo = D.posts.filter((p) => ready(p) || ['agreed', 'changes'].includes(p.status));
    const first = !D.posts.length;
    return `<div class="head"><h1>Salaam, ${esc(m.name.split(' ')[0])}</h1></div>
      ${m.status === 'paused' ? '<p class="note">Your account is paused, so you can’t send videos right now. You’ll still be paid for approved videos. Need to fix one? Email us.</p>' : ''}
      <section class="card"><p>Ready to be paid</p><p class="big">${usd(Math.max(0, b.ready))}</p>
        <p class="sm">${Number(b.ready) >= D.terms.minPayout ? (m.payout_method ? 'Going out with the next monthly payment.' : 'Tell us how to pay you to get it.') : `We pay from ${usd(D.terms.minPayout, 1)}. ${Number(b.pending) > 0 ? usd(b.pending) + ' more is on its way.' : ''}`}</p>
        ${m.payout_method ? '' : '<a class="btn alt" href="#pay">Add how to pay you</a>'}</section>
      ${first && m.status === 'approved' ? `<section class="card"><h2>Your first video</h2><ol class="steps"><li><b>Pick an idea</b>Any idea in the list is already approved.</li><li><b>Film and post it</b>Say it’s an ad, and put your code on screen.</li><li><b>Paste the link here</b>We check it, then count the views after ${D.terms.countDays} days.</li></ol><a class="btn" href="#ideas">Pick an idea</a></section>` : m.status === 'approved' ? '<a class="btn" href="#submit">Submit a video</a>' : ''}
      ${todo.length ? `<h2>Your turn</h2>${todo.map(postCard).join('')}` : ''}
      <section class="card"><h2>Your code</h2><div class="row"><b class="brk" style="font-size:25px">${esc(m.code)}</b><button class="btn alt mini" data-copy="${esc(m.code)}">Copy</button></div>
        <div class="row"><span class="sm brk">${esc(link)}</span><button class="btn alt mini" data-copy="https://${esc(link)}">Copy</button></div>
        <p class="sm">Tell viewers: download Quran Scroll, open <b>Menu</b>, tap <b>Creator code</b>, enter <b>${esc(m.code)}</b>.</p></section>
      <div class="pair"><div class="card"><b>${num(c.clicks)}</b><span class="sm mut">Link visits</span></div><div class="card"><b>${num(c.signups)}</b><span class="sm mut">Added your code</span></div></div>`;
  }
  const videos = () => `<div class="head"><h1>Your videos</h1></div>${D.member.status === 'approved' ? '<a class="btn" href="#submit">Submit a video</a>' : ''}
      ${D.posts.length ? D.posts.map(postCard).join('') : '<div class="card"><p>Nothing here yet. Post your first video, then paste its link here.</p></div>'}`;

  function library(readonly) {
    const L = D.library, idea = (l) => `<details><summary>${esc(l.title)}</summary><div>${l.hook ? `<p class="hook">“${esc(l.hook)}”</p>` : ''}<p>${esc(l.body)}</p>${readonly || D.member.status !== 'approved' ? '' : `<a class="btn alt mini" href="#submit-${l.id}">I posted this one</a>`}</div></details>`;
    const ex = (l) => { const id = (String(l.url).match(/tiktok\.com\/@[^/]+\/video\/(\d+)/) || [])[1], yt = (String(l.url).match(/(?:shorts\/|v=|youtu\.be\/)([\w-]{6,})/) || [])[1];
      return `<article class="card"><div class="row"><h3>${esc(l.title)}</h3>${l.views ? `<b class="num">${compact(l.views)} views</b>` : ''}</div>${l.hook ? `<p class="hook">“${esc(l.hook)}”</p>` : ''}<p>${esc(l.body)}</p>
      <p class="sm mut">${esc(l.source || '')}${l.checked_on ? `. Views checked ${date(l.checked_on)}` : ''}</p>
      <div class="btns">${id || yt ? `<button class="btn alt mini" data-embed="${id ? 'https://www.tiktok.com/player/v1/' + id : 'https://www.youtube-nocookie.com/embed/' + yt}">Watch here</button>` : ''}<a class="btn alt mini" href="${esc(l.url)}" target="_blank" rel="noopener">Open</a></div></article>`; };
    return `<section class="card"><h2>Video ideas</h2><div>${L.filter((l) => l.kind === 'idea').map(idea).join('')}</div></section>
      <div class="head"><h2>Videos that did well</h2><p>From other faith apps, not made for us. Copy the format, not the words.</p></div>${L.filter((l) => l.kind === 'example').map(ex).join('')}`;
  }
  const compact = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : num(n);
  const ideas = () => `<div class="head"><h1>What to make</h1><p>Ideas in this list are already approved. Use your own words.</p></div>${library()}
      ${D.member.status === 'approved' ? '<section class="card"><h2>Have your own idea?</h2><p>Send it to us first. We say yes to the idea, never to your opinion.</p><a class="btn alt" href="#pitch">Send an idea</a></section>' : ''}`;

  function pay() {
    const m = D.member, b = D.balance;
    const hist = D.payouts.map((p) => `<div class="row"><div><b>${date(p.paid_at)}</b><p class="sm mut">${esc((PAY[p.method] || [p.method])[0])}${p.reference ? ' · ' + esc(p.reference) : ''}</p></div><b class="num">${usd(p.amount)}</b></div>`).join('');
    const earned = D.posts.filter((p) => Number(p.earned)).map((p) => `<div class="row"><div><b>${esc(p.title)}</b><p class="sm mut">${num(p.counted_views)} views</p></div><b class="num">${usd(p.earned)}</b></div>`).join('')
      + D.bonuses.map((x) => `<div class="row"><div><b>Subscriber bonus</b><p class="sm mut">${month(x.for_month)}</p></div><b class="num">${usd(x.amount)}</b></div>`).join('');
    return `<div class="head"><h1>Your pay</h1></div>
      <section class="card"><p>Ready to be paid</p><p class="big">${usd(Math.max(0, b.ready))}</p><p class="sm">Payments go out once a month, from ${usd(D.terms.minPayout, 1)}.</p></section>
      <div class="pair"><div class="card"><b>${usd(b.pending)}</b><span class="sm mut">Pending</span></div><div class="card"><b>${usd(b.paid)}</b><span class="sm mut">Paid so far</span></div></div>
      <p class="sm mut">Pending is money you’ve earned that isn’t due yet. Video pay is due the month after we count it. Code pay is due after Apple pays us.</p>
      <section class="card"><h2>What you’ve earned</h2><div class="list">${earned}<div class="row"><div><b>Your code</b><p class="sm mut">${num(D.code_stats.paying)} paying subscribers</p></div><b class="num">${usd(b.code_all)}</b></div></div>
        <p class="sm">Counted this month: ${usd(b.month_used)} of the ${usd(b.month_cap, 1)} cap.</p></section>
      <section class="card"><h2>Payments</h2>${hist ? `<div class="list">${hist}</div>` : '<p>No payments yet.</p>'}</section>
      <form class="card" id="payf"><h2>How we pay you</h2>
        <label>Method<select name="method" required>${opts(Object.entries(PAY).map(([k, v]) => [k, v[0]]), m.payout_method, 'Choose one')}</select></label>
        <label><span id="hl">${(PAY[m.payout_method] || ['', 'Email, phone or username'])[1]}</span><input name="handle" required minlength="3" maxlength="120" autocapitalize="none" autocorrect="off" value="${esc(m.payout_handle)}"><small>Check it twice. We send money to exactly this. Never enter a card or bank number.</small></label>
        <p class="err" role="alert"></p><button class="btn alt" type="submit">Save</button></form>`;
  }
  const guide = () => `<div class="head"><h1>Guide</h1></div>
      <section class="card"><h2>Every video</h2><ul class="plain"><li>Hook in the first two seconds.</li><li>Show the app on screen. Around second 5 in a short video, by second 20 when you talk to camera.</li><li>Keep one whole ayah readable, with its surah and number.</li><li>Say or show “ad”, and turn on the paid partnership label.</li><li>End with: “Download Quran Scroll, open Menu, tap Creator code, enter ${esc(D.member.code)}.”</li></ul></section>
      <section class="card"><h2>About the app</h2><p>Quran Scroll is an iPhone app for reading the Quran one ayah per swipe, in Arabic and English. Reading, streaks and reading plans are free. A paid plan adds deeper studies.</p></section>
      <section class="card"><h2>Your pay terms</h2><p class="sm mut">You agreed to these on ${date(D.member.agreed_at)}.</p>${payTerms(D.terms)}<div>${rules()}</div></section>
      <section class="card"><h2>Your account</h2><p class="brk">${esc(D.member.email)}</p><p>Questions? <a class="brk" href="mailto:${HELP}">${HELP}</a></p><button class="btn alt" data-out>Log out</button></section>`;

  function submitForm(ideaId, post) {
    const list = D.library.filter((l) => l.kind === 'idea').map((l) => [l.id, l.title]);
    return `<div class="head"><h1>${post ? esc(post.title) : 'Submit a video'}</h1><p>Post it first, then paste the link.</p></div>${post && post.note ? `<p class="note">${esc(post.note)}</p>` : ''}
      <form class="card" id="subf">
      ${post ? '' : `<label>Which idea is it?<select name="idea" required>${opts(list, ideaId, 'Choose one')}</select><small>Your own idea? <a href="#pitch">Send it to us first</a>.</small></label>`}
      <label>Link to the video<input name="url" type="url" inputmode="url" required maxlength="500" value="${esc(post && post.url)}" placeholder="https://"><small>TikTok, Instagram or YouTube. Use Share, then Copy link.</small></label>
      <label>Date you posted it<input name="posted" type="date" required max="${D.today}" value="${esc((post && post.posted_on) || D.today)}"></label>
      <label class="check"><input type="checkbox" name="ad" required><span>The video says it’s an ad, and the paid partnership label is on.</span></label>
      <p class="err" role="alert"></p><button class="btn" type="submit">Submit video</button></form>`;
  }
  const viewsForm = (p) => `<div class="head"><h1>Send your views</h1><p>${esc(p.title)}, posted ${date(p.posted_on)}</p></div>
      <form class="card" id="viewf"><label>Views right now<input name="views" inputmode="numeric" required maxlength="14" placeholder="24,500"></label>
      <label>Screen recording of your stats<input name="file" type="file" accept="image/*,video/*" required><small>Open the video’s stats in the app and record your screen, up to 50 MB. A full screenshot works too.</small></label>
      <p class="err" role="alert"></p><button class="btn" type="submit">Send</button></form>`;
  const pitchForm = () => `<div class="head"><h1>Send us your idea</h1><p>Wait for our yes before you post it.</p></div><form class="card" id="pitchf">
      <label>Name it<input name="title" required minlength="3" maxlength="100"></label><label>What happens in the video?<textarea name="pitch" required minlength="10" maxlength="1500" placeholder="The first line, what we see, and where the app comes in"></textarea></label>
      <p class="err" role="alert"></p><button class="btn" type="submit">Send idea</button></form>`;

  function wireEmbeds() {
    root.querySelectorAll('[data-embed]').forEach((b) => b.addEventListener('click', () => {
      const f = document.createElement('iframe'); f.className = 'embed'; f.src = b.dataset.embed; f.title = 'Example video'; f.allow = 'fullscreen; encrypted-media'; f.allowFullscreen = true;
      b.closest('.card').append(f); b.remove();
    }));
  }

  async function sendProof(file) {
    const types = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', heic: 'image/heic', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!types[ext]) throw new Error('Use a photo (PNG or JPG) or a video (MP4 or MOV).');
    if (file.size > 50 * 1024 * 1024) throw new Error('That file is over 50 MB. Record a shorter clip or send a screenshot.');
    const path = `${D.member.id}/${crypto.randomUUID()}.${ext === 'jpeg' ? 'jpg' : ext}`;
    await fresh(); await call('/storage/v1/object/cp-proof/' + path, null, { raw: file, type: types[ext] });
    return path;
  }

  function render() {
    const h = location.hash.slice(1);
    if (h.startsWith('reset=')) return newPassword(h.slice(6));
    if (!ses) return auth(h === 'login' ? 'login' : 'signup');
    if (!D) return load();
    const s = D.member.status;
    if (s === 'draft') return apply();
    if (s === 'submitted' || s === 'declined') return waiting();
    const [view, id] = h.split('-'), post = D.posts.find((p) => String(p.id) === id), can = s === 'approved';
    let on = 'home', html;
    if (view === 'videos') [on, html] = ['videos', videos()];
    else if (view === 'ideas') [on, html] = ['ideas', ideas()];
    else if (view === 'pay') [on, html] = ['pay', pay()];
    else if (view === 'guide') [on, html] = ['guide', guide()];
    else if (view === 'submit' && can) [on, html] = ['videos', submitForm(id)];
    else if (view === 'pitch' && can) [on, html] = ['ideas', pitchForm()];
    else if (view === 'link' && post && can) [on, html] = ['videos', submitForm(null, post)];
    else if (view === 'views' && post) [on, html] = ['videos', viewsForm(post)];
    else html = home();
    show(top() + html + tabs(on)); wireEmbeds();

    onForm('#payf', async (v) => { D = await rpc('cp_save_payout', { p_method: v.method, p_handle: v.handle }); render(); toast('Saved'); });
    root.querySelector('#payf select')?.addEventListener('change', (e) => { root.querySelector('#hl').textContent = (PAY[e.target.value] || ['', 'Email, phone or username'])[1]; });
    onForm('#subf', async (v) => {
      let url = v.url.trim();
      await fresh();
      if (/^https:\/\/(vm|vt)\.tiktok\.com\/|^https:\/\/(www\.)?tiktok\.com\/t\//.test(url)) url = (await call('/functions/v1/creator-portal', { action: 'resolve', url })).url;
      if (/instagram\.com\/share\//i.test(url)) throw new Error('That is a short share link. Open it in your browser and paste the full address.');
      D = await rpc('cp_submit_video', { p_url: url, p_posted: v.posted, p_ad: v.ad === 'on', p_idea: v.idea ? Number(v.idea) : null, p_post: post ? post.id : null });
      go('#videos'); toast('Sent. We’ll check it.');
    });
    onForm('#pitchf', async (v) => { D = await rpc('cp_pitch', { p_title: v.title, p_pitch: v.pitch }); go('#videos'); toast('Idea sent'); });
    onForm('#viewf', async (v) => {
      const views = Number(String(v.views).replace(/[,\s]/g, ''));
      if (!Number.isInteger(views)) throw new Error('Enter the full number, like 24500.');
      const path = await sendProof(v.file);
      D = await rpc('cp_submit_views', { p_post: post.id, p_views: views, p_proof: path }); go('#videos'); toast('Sent. We’ll confirm it.');
    });
  }

  async function load() {
    try { D = await rpc('cp_me'); }
    catch (e) { if (e.out || e.status === 401) { setSes(null); return auth('login', e.out ? '' : 'Please log in again.'); }
      show(`${top()}<div class="card"><p>${esc(e.message)}</p><button class="btn" id="again">Try again</button></div>`); root.querySelector('#again').onclick = load; return; }
    if (!D) { setSes(null); return auth('login', 'We couldn’t find a creator account for that email.'); }
    render();
  }

  root.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-copy],[data-out],[data-withdraw]'); if (!t) return;
    if (t.dataset.copy) { try { await navigator.clipboard.writeText(t.dataset.copy); toast('Copied'); } catch { toast('Press and hold to copy'); } }
    else if ('out' in t.dataset) {
      if (ses) call('/auth/v1/logout?scope=local', {}).catch(() => {});
      setSes(null); D = null; form = null; step = 0; try { sessionStorage.removeItem(DRAFT); } catch {}
      history.replaceState(null, '', '#login'); auth('login');
    } else if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Tap again to withdraw'; }
    else { try { D = await rpc('cp_withdraw', { p_post: Number(t.dataset.withdraw) }); render(); toast('Withdrawn'); } catch (err) { toast(err.message); } }
  });
  addEventListener('hashchange', () => { scrollTo(0, 0); render(); });
  render();
})();
