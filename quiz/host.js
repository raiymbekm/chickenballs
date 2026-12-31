import { STEPS, CLASSIC, cats, needs, draw as drawDeck, question, value } from './questions.js?v=3';
import { MAPS } from './maps.js?v=3';
import { Net, rid } from './net.js?v=3';
import { color, esc, num, signed, plural, store, mandarin, keepAwake } from './shared.js?v=3';
import { play, setSound, unlock } from './sound.js?v=3';
import { mosaic } from './art.js?v=3';

const KEY = 'mandariny-host', SEEN = 'mandariny-seen', SETS = 'mandariny-set', SITE = location.host + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
const $ = s => document.querySelector(s);
let G, net, root, links = 0, timers = [], pend = [], pendT = 0, seen = {}, prevScores = {}, editing = null, menu = false;
// Какие темы на этом экране уже играли: новая игра начинается с тех, что не играли
const seenCats = () => store.get(SEEN) || {};
const markSeen = id => { const s = seenCats(); s[id] = (s[id] || 0) + 1; store.set(SEEN, s); };
function migrate() {  // партия, начатая в первой версии: её темы тоже считаются сыгранными
  const g = store.get(KEY); if (store.get(SEEN) || !g || g.deck !== undefined) return;
  store.set(SEEN, {}); new Set((g.used || []).map(u => u.split('.').slice(0, 2).join('.'))).forEach(k => { const [a, b] = k.split('.'); if (CLASSIC[a]?.[b]) markSeen(CLASSIC[a][b]); });
}
export const saved = () => { const g = store.get(KEY); return g && Date.now() - g.saved < 24 * 36e5 ? g : null; };

const fresh = () => ({
  sid: rid(6), deck: null, hv: 2, code: String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000), v: 1, ph: 'lobby', rd: 0, used: [], cur: null, sub: '', qk: 0,
  lock: [], buzz: null, order: [], rev: false, pick: null, pl: [], ko: [], hid: null, hname: '', last: null, hist: [], ci: 0,
  early: [], set: { read: 5, ans: 15, snd: true, ...(store.get(SETS) || {}) },
});

export function startHost(el, resume) {
  migrate(); root = el; G = (resume && saved()) || fresh();
  G.early ||= []; G.pl.forEach(p => seen[p.id] = Date.now());
  document.body.className = 'tv-body';
  if (G.sub === 'read' || G.sub === 'pause') { G.sub = 'armed'; G.qk++; G.armedAt = Date.now(); }
  setSound(G.set.snd); unlock(); keepAwake();
  net = new Net(G.code, 'h', onMsg, n => { links = n; draw(); });
  root.innerHTML = `<header class="bar"></header><section class="stage"></section><footer class="score"></footer><section class="q" hidden></section><div class="flash" hidden></div><div class="modal" hidden></div>`;
  root.onclick = onClick;
  addEventListener('keydown', onKey);
  setInterval(pub, 1500); setInterval(clock, 1000);
  G.pl.forEach(p => prevScores[p.id] = p.sc);
  if (G.sub === 'buzzed') answerTimer();
  commit(); preload();
}

/* ---------- состояние и связь ---------- */
function commit() { G.v++; G.saved = Date.now(); store.set(KEY, G); store.set(SETS, G.set); pub(); draw(); }
function pub() {
  net.send({ t: 's', sid: G.sid, v: G.v, ph: G.ph, rd: G.rd, cur: G.cur, sub: G.sub, qk: G.qk, lock: G.lock, fs: G.early, buzz: G.buzz, rev: G.rev, pick: G.pick, used: G.used, deck: G.deck, last: G.last,
    hid: G.hid, hn: G.hname, ko: G.ko, pl: G.pl.map(p => [p.id, p.n, p.sc, p.c]) });
}
const P = id => G.pl.find(p => p.id === id);
const online = id => Date.now() - (seen[id] || 0) < 12000;
const cat = () => question(G.deck, G.rd, ...G.cur);

function onMsg(m) {
  if (typeof m.p !== 'string' || m.p.length > 24) return;
  if (G.ko.includes(m.p) && m.t !== 'j') return;
  const was = online(m.p); seen[m.p] = Date.now();
  if (m.t === 'j') join(m);
  else if (m.t === 'i') { net.send({ t: 'o', p: m.p, c: m.c, h: Date.now() }); if (!was) draw(); }
  else if (m.t === 'b') buzz(m);
  else if (m.t === 'e') early(m);
  else if (m.t === 'c' && m.p === G.hid) act(m.a, m.x);
}
function join(m) {
  const n = String(m.n || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Игрок';
  if (m.fresh) G.ko = G.ko.filter(x => x !== m.p); else if (G.ko.includes(m.p)) return;
  if (m.role === 'host') {
    if ((m.v || 1) < needs(G.deck)) return pub();   // старая страница на телефоне не знает новых тем
    if (G.hid === m.p) return pub();
    if (G.hid && online(G.hid)) return pub();
    G.hid = m.p; G.hname = n; G.hv = m.v || 1; G.pl = G.pl.filter(p => p.id !== m.p || p.sc);
    return commit();
  }
  if (G.hid === m.p) { G.hid = null; G.hname = ''; }
  if (P(m.p)) { const p = P(m.p), v = m.v || 1; if ((p.v || 1) !== v) { p.v = v; return commit(); } return pub(); }
  const same = G.pl.find(p => p.n.toLowerCase() === n.toLowerCase());
  if (same && !online(same.id)) {           // тот же человек вернулся с другого браузера
    const old = same.id; same.id = m.p; same.v = m.v || 1; prevScores[m.p] = same.sc;
    G.lock = G.lock.map(x => x === old ? m.p : x); if (G.buzz === old) G.buzz = m.p; if (G.pick === old) G.pick = m.p;
    return commit();
  }
  let name = n; for (let k = 2; G.pl.some(p => p.n.toLowerCase() === name.toLowerCase()); k++) name = `${n.slice(0, 12)} ${k}`;
  G.pl.push({ id: m.p, n: name, sc: 0, c: G.ci++, v: m.v || 1 }); prevScores[m.p] = 0;
  play.tick(); commit();
}

/* ---------- кнопка: кто первый ---------- */
function buzz(m) {
  if (G.ph !== 'q' || m.k !== G.qk || !P(m.p) || G.lock.includes(m.p)) return;
  const now = Date.now(), at = typeof m.at === 'number' ? Math.min(now, Math.max(m.at, G.armedAt)) : Math.max(G.armedAt, now - 60);
  if (G.sub === 'buzzed') {                 // опоздавшие — просто показываем, на сколько
    if (m.p !== G.buzz && !G.order.some(o => o.id === m.p)) { G.order.push({ id: m.p, d: Math.max(1, at - G.bAt) }); G.order.sort((a, b) => a.d - b.d); draw(); }
    return;
  }
  if (G.sub !== 'armed' || pend.some(x => x.id === m.p)) return;
  pend.push({ id: m.p, at });
  // Ждём 0,2 с: у кого медленнее интернет, тот не проигрывает из-за сети
  pendT ||= setTimeout(() => {
    pendT = 0; const list = pend.sort((a, b) => a.at - b.at); pend = [];
    if (G.sub !== 'armed') return;
    G.sub = 'buzzed'; G.buzz = list[0].id; G.bAt = list[0].at; G.order = list.slice(1).map(x => ({ id: x.id, d: Math.max(1, x.at - G.bAt) }));
    play.buzz(P(G.buzz).c); answerTimer(); commit();
  }, 200);
}

/* ---------- фальстарт: нажал до сигнала — пропускает вопрос ---------- */
const nobody = () => G.lock.length > 0 && G.pl.every(q => G.lock.includes(q.id) || !online(q.id));
function early(m) {
  if (G.ph !== 'q' || !P(m.p) || G.lock.includes(m.p) || m.u !== `${G.rd}.${G.cur.join('.')}`) return;
  const at = typeof m.at === 'number' ? m.at : Date.now() - 60;
  // Телефон узнаёт о сигнале чуть позже экрана: если на экране кнопки уже открылись, это честное нажатие
  if (G.sub !== 'read' && at >= G.armedAt - 60) return buzz({ p: m.p, k: G.qk, at });
  if (G.sub === 'buzzed' && G.buzz === m.p) return;
  G.lock.push(m.p); G.early.push(m.p); play.foul();
  if (G.sub === 'armed' && nobody()) { stop(); G.sub = 'over'; }
  commit();
}

/* ---------- ход игры ---------- */
const stop = () => { timers.forEach(clearTimeout); timers = []; };
const snap = () => { const { hist, ...g } = G; G.hist.push(JSON.stringify({ ph: g.ph, rd: g.rd, used: g.used, cur: g.cur, sub: g.sub, lock: g.lock, early: g.early, buzz: g.buzz, order: g.order, rev: g.rev, pick: g.pick, sc: g.pl.map(p => [p.id, p.sc]) })); if (G.hist.length > 40) G.hist.shift(); };
function arm() { stop(); pend = []; clearTimeout(pendT); pendT = 0; if (nobody()) { G.sub = 'over'; G.buzz = null; return commit(); } G.qk++; G.sub = 'armed'; G.buzz = null; G.order = []; G.armedAt = Date.now(); play.armed(); commit(); }
function reading() {
  stop(); G.sub = 'read'; const s = G.set.read;
  if (!s) return arm();
  G.readEnd = Date.now() + s * 1000;
  for (let k = 0; k < s; k++) timers.push(setTimeout(() => { $('.count') && ($('.count').textContent = s - k); play.tick(); }, k * 1000));
  timers.push(setTimeout(arm, s * 1000));
}
function answerTimer() { stop(); G.ansEnd = Date.now() + G.set.ans * 1000; timers.push(setTimeout(() => { play.time(); $('.who')?.classList.add('late'); }, G.set.ans * 1000)); }

const A = {
  start() { if (!G.pl.length || G.ph !== 'lobby') return; snap(); G.deck = drawDeck(seenCats()); if ((G.hv || 1) < needs(G.deck)) { G.hid = null; G.hname = ''; } G.ph = 'board'; G.pick = G.pl[crypto.getRandomValues(new Uint32Array(1))[0] % G.pl.length].id; roundCard(); preload(); commit(); },
  open(x) {
    const [c, i] = x || []; if (G.ph !== 'board' || !cats(G.deck, G.rd)[c]?.q[i] || G.used.includes(`${G.rd}.${c}.${i}`)) return;
    if (!G.used.some(u => u.startsWith(`${G.rd}.${c}.`))) markSeen(cats(G.deck, G.rd)[c].id);
    snap(); G.used.push(`${G.rd}.${c}.${i}`); G.ph = 'q'; G.cur = [c, i]; G.lock = []; G.early = []; G.rev = false; G.buzz = null; G.order = []; G.last = null;
    play.open(); reading(); commit();
  },
  arm() { if (G.ph === 'q' && G.sub === 'read') arm(); },
  right() {
    if (G.sub !== 'buzzed') return; snap(); stop(); const p = P(G.buzz), v = cat().value;
    p.sc += v; G.pick = p.id; G.last = { id: p.id, d: v, k: G.qk }; G.rev = true; G.sub = 'done'; play.right(); burst(p.c); commit();
  },
  wrong() {
    if (G.sub !== 'buzzed') return; snap(); stop(); const p = P(G.buzz), v = cat().value;
    p.sc -= v; G.lock.push(p.id); G.last = { id: p.id, d: -v, k: G.qk }; play.wrong();
    if (G.rev) { G.sub = 'done'; G.buzz = null; return commit(); }
    if (G.pl.every(q => G.lock.includes(q.id) || !online(q.id))) { G.sub = 'over'; G.buzz = null; return commit(); }
    G.sub = 'pause'; G.buzz = null; commit(); timers.push(setTimeout(arm, 900));
  },
  reveal() { if (G.ph !== 'q' || G.rev) return; snap(); stop(); G.rev = true; if (G.sub !== 'buzzed') { G.sub = 'done'; G.buzz = null; } play.reveal(); commit(); },
  back() { if (G.ph !== 'q' || G.sub === 'buzzed') return; stop(); G.ph = 'board'; G.cur = null; G.sub = ''; G.buzz = null; G.rev = false; commit(); if (left() === 0) menuOpen('round'); },
  undo() {
    const h = G.hist.pop(); if (!h) return; stop(); const s = JSON.parse(h); const sc = Object.fromEntries(s.sc); delete s.sc;
    Object.assign(G, s); G.early ||= []; G.pl.forEach(p => { if (p.id in sc) p.sc = sc[p.id]; }); G.last = null; $('.modal').hidden = true;
    if (G.sub === 'buzzed') answerTimer(); else if (G.sub === 'read' || G.sub === 'armed' || G.sub === 'pause') { arm(); return; }
    commit();
  },
  next() { if (G.ph !== 'board') return; snap(); $('.modal').hidden = true; if (G.rd + 1 < STEPS.length) { G.rd++; const min = [...G.pl].sort((a, b) => a.sc - b.sc)[0]; G.pick = min?.id; roundCard(); preload(); commit(); } else A.finish(); },
  finish() { if (G.ph !== 'board') return; snap(); $('.modal').hidden = true; G.ph = 'final'; play.round(); commit(); fireworks(); },
  pardon(id) { if (G.ph !== 'q' || !G.early.includes(id)) return; G.early = G.early.filter(x => x !== id); G.lock = G.lock.filter(x => x !== id); if (G.sub === 'over') return arm(); commit(); },
  resume() { if (G.ph === 'final') { G.ph = 'board'; commit(); } },
  adj([id, d]) { const p = P(id); if (!p || ![100, -100].includes(d)) return; snap(); p.sc += d; commit(); },
};
function act(a, x) { if (['start', 'open', 'arm', 'right', 'wrong', 'reveal', 'back', 'undo', 'next', 'finish'].includes(a)) A[a](x); }
const left = () => 30 - G.used.filter(u => u.startsWith(G.rd + '.')).length;

function preload() { if (G.ph === 'lobby') return; for (const r of [G.rd, G.rd + 1]) if (r < STEPS.length) cats(G.deck, r).forEach(c => c.q.forEach(q => { const f = q[3]?.img ? `img/${q[3].img}.jpg` : q[3]?.flag ? `img/flag-${q[3].flag}.svg` : ''; if (f) new Image().src = f; })); }
function roundCard() {
  const f = $('.flash'); play.round();
  f.innerHTML = `<b>Раунд ${G.rd + 1}</b><span>от ${num(value(G.rd, 0))} до ${num(value(G.rd, 4))} очков</span>`; f.hidden = false;
  clearTimeout(f.t); f.t = setTimeout(() => f.hidden = true, 2600);
}
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
function burst(c) { if (!calm) window.confetti?.({ particleCount: 130, spread: 100, startVelocity: 55, origin: { y: .75 }, colors: [color(c), '#fff4df', '#ffc928', '#e23b2e'] }); }
function fireworks() { if (calm) return; let n = 0; const t = setInterval(() => { window.confetti?.({ particleCount: 90, spread: 360, startVelocity: 34, ticks: 90, origin: { x: .15 + Math.random() * .7, y: .1 + Math.random() * .35 }, colors: ['#ff7a1a', '#ffc928', '#f9a9c6', '#7cc6f2', '#fff4df', '#e23b2e'] }); if (++n > 14 || G.ph !== 'final') clearInterval(t); }, 550); }

/* ---------- отрисовка ---------- */
const put = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; return true; } };
function draw() {
  if (!root) return;
  root.dataset.ph = G.ph;
  drawBar(); drawScore();
  const st = $('.stage');
  if (G.ph === 'lobby') put(st, lobby()); else if (G.ph === 'final') put(st, final()); else put(st, board());
  drawQ();
}
const ny = () => {
  const now = new Date(), y = now.getMonth() ? now.getFullYear() + 1 : now.getFullYear(), d = new Date(y, 0, 1) - now;
  if (d <= 0) return `<b>С Новым ${now.getFullYear()} годом!</b>`; if (d > 864e5) return '';
  const s = Math.ceil(d / 1000), z = n => String(n).padStart(2, '0'); return `До Нового года <b>${z(s / 3600 | 0)}:${z((s / 60 | 0) % 60)}:${z(s % 60)}</b>`;
};
function clock() { const e = $('.ny'); if (e) e.innerHTML = ny(); drawScore(); }
function drawBar() {
  const net = links ? '' : `<span class="off">Нет связи с телефонами. Проверьте интернет</span>`;
  if (put($('.bar'), `<div class="brand">${mandarin()}<b>Мандарины</b></div>
    ${G.ph === 'board' || G.ph === 'q' ? `<div class="rd">Раунд ${G.rd + 1} из ${STEPS.length}</div>` : ''}${net}
    <div class="ny"></div>
    ${G.ph !== 'lobby' ? `<div class="join">${esc(SITE)} <b>${G.code}</b></div>` : ''}
    <div class="tools">
      ${G.ph !== 'lobby' ? `<button data-a="undo" ${G.hist.length ? '' : 'disabled'} title="Вернуть на шаг назад">Отменить</button>` : ''}
      <button data-a="menu">Меню</button></div>`)) clock();
}
function drawScore() {
  const max = Math.max(...G.pl.map(p => p.sc), 1);
  put($('.score'), G.ph === 'lobby' || G.ph === 'final' ? '' : G.pl.map(p => `<button class="pl ${online(p.id) ? '' : 'gone'} ${G.pick === p.id && G.ph === 'board' ? 'pick' : ''} ${p.sc === max && p.sc > 0 ? 'top' : ''}" data-a="edit" data-id="${esc(p.id)}" style="--c:${color(p.c)}">
    <span>${esc(p.n)}</span><b class="${p.sc < 0 ? 'neg' : ''}">${num(p.sc)}</b>${G.pick === p.id && G.ph === 'board' ? '<i>выбирает</i>' : online(p.id) ? '' : '<i>не на связи</i>'}</button>`).join(''));
}
function qr() { const q = qrcode(0, 'M'); q.addData(`${location.origin}${location.pathname.replace(/index\.html$/, '')}${location.search}#${G.code}`); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="QR-код для входа"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff4df"/><path d="${d}" fill="#0a2c25"/></svg>`; }
const seg = (k, vals, f) => `<div class="seg">${vals.map(v => `<button data-a="set" data-k="${k}" data-v="${v}" aria-pressed="${G.set[k] === v}">${f(v)}</button>`).join('')}</div>`;
function lobby() {
  return `<div class="lob"><div class="info">
      <h1>Мандарины</h1><p class="sub">Новогодняя викторина</p>
      <div class="enter">${qr()}<div><p>Наведите камеру телефона на код или откройте</p><p class="url">${esc(SITE)}</p><p>и введите</p><p class="code">${G.code}</p></div></div>
      <div class="opts"><div><span>Время прочитать вопрос</span>${seg('read', [0, 3, 5, 8], v => v ? v + ' с' : 'Нет')}</div><div><span>Время на ответ</span>${seg('ans', [10, 15, 30], v => v + ' с')}</div></div>${G.set.read ? '<p class="rule">Кто нажмёт раньше, чем загорится кнопка, пропускает вопрос</p>' : ''}
    </div><div class="art">${mosaic()}</div>
    <div class="crew"><div class="names">${G.pl.length ? G.pl.map(p => `<button class="mp" data-a="edit" data-id="${esc(p.id)}" style="--m:${color(p.c)}">${mandarin()}<span>${esc(p.n)}</span>${(p.v || 1) < 3 ? '<em>обновите страницу</em>' : ''}</button>`).join('') : '<p class="empty">Здесь появятся имена игроков</p>'}${G.hid ? `<p class="hostis">Ведущий: ${esc(G.hname)}</p>` : ''}</div>
      <button class="go" data-a="start" ${G.pl.length ? '' : 'disabled'}>Начать игру</button></div></div>`;
}
function board() {
  return `<div class="grid">${cats(G.deck, G.rd).map((c, ci) => `<div class="col k${ci}"><h2>${esc(c.t)}</h2>${c.q.map((_, i) => { const u = G.used.includes(`${G.rd}.${ci}.${i}`); return `<button class="tile s${(ci * 2 + i * 3) % 6}" data-a="open" data-c="${ci}" data-i="${i}" ${u ? 'disabled aria-label="Сыграно"' : ''}>${u ? '' : num(value(G.rd, i))}</button>`; }).join('')}</div>`).join('')}</div>`;
}
function final() {
  const s = [...G.pl].sort((a, b) => b.sc - a.sc), top = s.slice(0, 3), ord = [top[1], top[0], top[2]], pos = p => 1 + s.filter(q => q.sc > p.sc).length;
  return `<div class="fin"><h1>${s[0] ? (s.filter(p => p.sc === s[0].sc).length > 1 ? 'Ничья за первое место!' : `Победа: ${esc(s[0].n)}!`) : 'Игра окончена'}</h1>
    <div class="pod">${ord.map((p, i) => p ? `<div class="st h${i}" style="--c:${color(p.c)};"><strong>${esc(p.n)}</strong><b>${num(p.sc)}</b><em>${pos(p)}</em></div>` : '').join('')}</div>
    <ol class="rest">${s.slice(3).map(p => `<li><i>${pos(p)}</i> ${esc(p.n)} <b class="${p.sc < 0 ? 'neg' : ''}">${num(p.sc)}</b></li>`).join('')}</ol>
    <div class="ends"><button class="go" data-a="again">Сыграть ещё раз</button></div></div>`;
}
function media(m) {
  if (m.img) return `<figure class="ph"><img src="img/${m.img}.jpg" alt="Фото к вопросу">${m.name ? `<figcaption>${esc(m.name)}</figcaption>` : ''}</figure>`;
  if (m.flag) return `<figure class="fl"><img src="img/flag-${m.flag}.svg" alt="Флаг"></figure>`;
  if (m.word) return `<figure class="wd">${esc(m.word)}</figure>`;
  if (m.map) return `<figure class="mp2"><svg viewBox="${MAPS[m.map].vb}" role="img" aria-label="Контур страны"><path d="${MAPS[m.map].d}"/></svg></figure>`;
  if (m.emoji) return `<figure class="em">${m.emoji.map(e => `<span>${e}</span>`).join('')}</figure>`;
  if (m.roles) return `<ul class="ro">${m.roles.map(r => `<li>${esc(r)}</li>`).join('')}</ul>`;
  return '';
}
function drawQ() {
  const q = $('.q');
  if (G.ph !== 'q') { if (!q.hidden) { q.hidden = true; q._h = ''; q.innerHTML = ''; } return; }
  const Q = cat(), [c, i] = G.cur, key = `${G.rd}.${c}.${i}`;
  if (q.dataset.key !== key || q.hidden) {
    q.dataset.key = key; q.className = `q k${c}`; q.hidden = false;
    q.innerHTML = `<div class="qh"><span>${esc(Q.cat)}</span><b>${num(Q.value)}</b></div><div class="qb ${Object.keys(Q.media)[0] || (Q.text.length > 62 ? 'txt long' : 'txt')}">${media(Q.media)}<div class="qt"><p class="ask">${esc(Q.text)}</p><div class="ans" hidden></div></div></div><div class="st"></div>`;
    const im = q.querySelector('.ph img'); if (im) im.onerror = () => { im.closest('.ph').classList.add('noimg'); im.remove(); };
    const t = document.querySelector(`.tile[data-c="${c}"][data-i="${i}"]`)?.getBoundingClientRect();
    if (t && !calm) q.animate([{ clipPath: `inset(${t.top}px ${innerWidth - t.right}px ${innerHeight - t.bottom}px ${t.left}px)` }, { clipPath: 'inset(0)' }], { duration: 480, easing: 'cubic-bezier(.7,0,.2,1)' });
  }
  const a = q.querySelector('.ans');
  if (G.rev && a.hidden) { a.hidden = false; a.innerHTML = `<small>Ответ</small><strong>${esc(Q.answer)}</strong>${Q.note ? `<em>${esc(Q.note)}</em>` : ''}`; } else if (!G.rev && !a.hidden) a.hidden = true;
  const st = q.querySelector('.st'), p = G.buzz && P(G.buzz), L = G.last && P(G.last.id);
  st.className = 'st ' + G.sub;
  const res = L ? `<span class="res ${G.last.d < 0 ? 'bad' : 'good'}">${esc(L.n)} ${signed(G.last.d)}</span>` : '';
  const fs = G.early.length ? `<div class="fs"><span>Фальстарт</span>${G.early.map(id => P(id) && `<button data-a="pardon" data-id="${esc(id)}" title="Простить и вернуть в вопрос">${esc(P(id).n)}</button>`).filter(Boolean).join('')}</div>` : '';
  let h = '';
  if (G.sub === 'read') h = `<div class="msg">Читаем вопрос <b class="count">${Math.max(1, Math.ceil((G.readEnd - Date.now()) / 1000))}</b></div>${fs}<div class="ctl"><button data-a="arm">Открыть кнопки сейчас</button></div>`;
  if (G.sub === 'armed') h = `<div class="msg live">${mandarin()}Жмите кнопку!</div>${res}${fs}<div class="ctl"><button data-a="reveal">Показать ответ</button></div>`;
  if (G.sub === 'pause') h = `<div class="msg">Неверно</div>${res}`;
  if (G.sub === 'over') h = `<div class="msg">${G.last ? 'Никто не угадал' : 'Все поспешили'}</div>${res}${fs}<div class="ctl"><button class="big" data-a="reveal">Показать ответ</button></div>`;
  if (G.sub === 'done') h = `<div class="msg">${L ? '' : 'Без ответа'}${res}</div><div class="ctl"><button class="big" data-a="back">К таблице</button></div>`;
  if (G.sub === 'buzzed' && p) h = `<div class="who" style="--c:${color(p.c)};--t:${G.set.ans}s"><i class="tm" style="animation-delay:-${Math.max(0, G.set.ans * 1000 - (G.ansEnd - Date.now())) / 1000 | 0}s"></i><small>Первая кнопка</small><strong>${esc(p.n)}</strong></div>
      <div class="side"><div class="late-list"></div><div class="ctl"><button class="ok" data-a="right">Верно <b>${signed(Q.value)}</b></button><button class="no" data-a="wrong">Неверно <b>${signed(-Q.value)}</b></button>${G.rev ? '' : '<button data-a="reveal">Показать ответ</button>'}</div></div>`;
  const k = G.sub + G.buzz + G.rev + G.qk + JSON.stringify(G.last) + G.early;
  if (st._k !== k) { st._k = k; st.innerHTML = h; fit(); }
  const ll = q.querySelector('.late-list'); if (ll) put(ll, G.order.slice(0, 3).map(o => P(o.id) && `<span>${esc(P(o.id).n)} <b>+${(o.d / 1000).toFixed(2).replace('.', ',')} с</b></span>`).filter(Boolean).join(''));
}
function fit() { const s = $('.who strong'); if (!s) return; let f = 100; s.style.fontSize = ''; const base = parseFloat(getComputedStyle(s).fontSize); while (s.scrollWidth > s.clientWidth && f > 35) s.style.fontSize = base * (f -= 5) / 100 + 'px'; }

/* ---------- меню и управление ---------- */
function menuOpen(kind, id) {
  const m = $('.modal'); editing = id;
  const last = G.rd + 1 >= STEPS.length, p = P(id);
  const box = kind === 'edit' && p ? `<h3>${esc(p.n)}</h3><p>Счёт: <b>${num(p.sc)}</b></p><div class="row"><button data-a="adj" data-d="-100">−100</button><button data-a="adj" data-d="100">+100</button></div><button data-a="kick">Убрать из игры</button>`
    : kind === 'round' ? `<h3>Раунд ${G.rd + 1} сыгран</h3>${last ? '' : `<p>Дальше от ${num(value(G.rd + 1, 0))} до ${num(value(G.rd + 1, 4))} очков.</p>`}<button class="go" data-a="next">${last ? 'Показать победителей' : `Начать раунд ${G.rd + 2}`}</button>${last ? '' : '<button data-a="finish">Закончить игру сейчас</button>'}`
    : `<h3>Меню</h3>${G.ph === 'board' ? `<button data-a="next">${last ? 'Показать победителей' : `Перейти к раунду ${G.rd + 2}`}</button>${last ? '' : '<button data-a="finish">Закончить и показать победителей</button>'}` : ''}
      <button data-a="full">${document.fullscreenElement ? 'Выйти из полного экрана' : 'На весь экран'}</button><button data-a="snd">Звук: ${G.set.snd ? 'включён' : 'выключен'}</button>
      ${G.hid ? `<button data-a="unhost">Убрать ведущего (${esc(G.hname)})</button>` : ''}
      <button data-a="new">Новая игра с новым кодом</button>
      <p class="keys">Клавиши: 1 верно, 2 неверно, пробел ответ, Enter к таблице</p><p class="keys"><a href="credits.html" target="_blank" rel="noopener">Авторы фотографий</a></p>`;
  m.innerHTML = `<div class="box" role="dialog" aria-modal="true">${box}<button class="x" data-a="close">Закрыть</button></div>`; m.hidden = false;
}
let sureNew = 0;
function onClick(e) {
  unlock();
  if (e.target.classList.contains('modal')) return void ($('.modal').hidden = true);
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a;
  if (a === 'open') return A.open([+b.dataset.c, +b.dataset.i]);
  if (a === 'menu') return menuOpen();
  if (a === 'edit') return menuOpen('edit', b.dataset.id);
  if (a === 'pardon') return A.pardon(b.dataset.id);
  if (a === 'close') return void ($('.modal').hidden = true);
  if (a === 'adj') { A.adj([editing, +b.dataset.d]); return menuOpen('edit', editing); }
  if (a === 'kick') { const id = editing; G.pl = G.pl.filter(p => p.id !== id); G.ko.push(id); if (G.pick === id) G.pick = G.pl[0]?.id; $('.modal').hidden = true; if (G.buzz === id) return arm(); return commit(); }
  if (a === 'set') { G.set[b.dataset.k] = +b.dataset.v; return commit(); }
  if (a === 'snd') { G.set.snd = !G.set.snd; setSound(G.set.snd); play.tick(); commit(); return menuOpen(); }
  if (a === 'full') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); return void ($('.modal').hidden = true); }
  if (a === 'unhost') { G.ko.push(G.hid); G.hid = null; G.hname = ''; $('.modal').hidden = true; return commit(); }
  if (a === 'again') { const keep = G.pl.map(p => ({ ...p, sc: 0 })); Object.assign(G, { ph: 'lobby', rd: 0, deck: null, used: [], cur: null, sub: '', lock: [], buzz: null, order: [], rev: false, pick: null, last: null, hist: [], pl: keep }); return commit(); }
  if (a === 'new') { if (Date.now() - sureNew > 4000) { sureNew = Date.now(); b.textContent = 'Точно? Счёт пропадёт. Нажмите ещё раз'; return; } store.del(KEY); return location.reload(); }
  A[a]?.();
}
function onKey(e) {
  if (e.repeat || e.ctrlKey || e.metaKey || !$('.modal').hidden) { if (e.key === 'Escape') $('.modal').hidden = true; return; }
  if (G.ph !== 'q') return;
  const hit = { Digit1: 'right', Digit2: 'wrong', Numpad1: 'right', Numpad2: 'wrong', Space: G.sub === 'read' ? 'arm' : 'reveal', Enter: 'back' }[e.code];
  if (hit) { e.preventDefault(); document.activeElement?.blur(); A[hit](); }
}
