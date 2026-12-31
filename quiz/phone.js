import { STEPS, cats, question, value } from './questions.js?v=3';
import { Net, rid } from './net.js?v=3';
import { color, esc, num, signed, store, mandarin, keepAwake } from './shared.js?v=3';

const KEY = 'mandariny-me';
let root, me, net, S = null, links = 0, joined = false, off = null, rtt = 1e9, pressed = -1, fouled = '', readAt = 0, tries = 0, pingT, joinT, lastAt = 0, showed = '';
export const savedMe = () => { const m = store.get(KEY); return m && Date.now() - m.ts < 10 * 36e5 ? m : null; };
export const forget = () => { const m = store.get(KEY); if (m) store.set(KEY, { ...m, on: false }); };

export function startPhone(el, { name, code, role }, fresh, onFail) {
  root = el; document.body.className = 'ph-body';
  const old = store.get(KEY); me = { id: old?.id || rid(12), name, code, role, on: true, ts: Date.now() }; store.set(KEY, me);
  S = null; joined = false; off = null; rtt = 1e9; tries = 0; pressed = -1; fouled = ''; showed = '';
  net?.end(); net = new Net(code, 'p', onMsg, n => { links = n; draw(); });
  const hello = f => net.send({ t: 'j', p: me.id, n: me.name, role: me.role, v: 3, ...(f ? { fresh: 1 } : {}) });
  net.onup = () => { hello(fresh && !joined); ping(); };
  clearInterval(joinT); clearInterval(pingT);
  joinT = setInterval(() => {
    if (joined) return; tries++;
    if (tries > 7 && !S) { net.end(); clearInterval(joinT); clearInterval(pingT); forget(); onFail(links ? `Игра с кодом ${code} не отвечает. Проверьте код на большом экране.` : 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.'); return; }
    hello(fresh);
  }, 1300);
  pingT = setInterval(ping, 2500); for (const t of [700, 1200, 1800]) setTimeout(ping, t);
  keepAwake(); addEventListener('pointerdown', keepAwake, { once: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { net.wake(); ping(); } });
  root.innerHTML = `<div class="phone"></div>`; root.onpointerdown = down; root.onclick = click; addEventListener('contextmenu', e => e.preventDefault());
  setInterval(draw, 1500); draw();
}
const ping = () => net.send({ t: 'i', p: me.id, c: Date.now() });
const qkey = s => s?.cur ? `${s.rd}.${s.cur.join('.')}` : '';
const mine = () => S?.pl.find(p => p[0] === me.id);

function onMsg(m) {
  if (m.t === 'o') { if (m.p !== me.id) return; const now = Date.now(), r = now - m.c; if (r < rtt || off === null) { rtt = r; off = m.h - (m.c + r / 2); } else rtt += 4; return; }
  if (m.t !== 's' || !Array.isArray(m.pl)) return;
  if (S && S.sid === m.sid && m.v < S.v) return;
  const prev = S; S = m; lastAt = Date.now();
  if (m.sub === 'read' && (prev?.sub !== 'read' || qkey(prev) !== qkey(m))) { readAt = Date.now(); fouled = ''; }
  if (prev?.fs?.includes(me.id) && !m.fs?.includes(me.id)) fouled = '';   // ведущий простил
  if (m.ko?.includes(me.id) && joined) { net.end(); clearInterval(joinT); clearInterval(pingT); forget(); return location.replace(location.pathname + location.search); }
  joined = me.role === 'host' ? m.hid === me.id : !!mine();
  if (m.last?.id === me.id && JSON.stringify(m.last) !== JSON.stringify(prev?.last)) navigator.vibrate?.(m.last.d > 0 ? [60, 50, 60, 50, 140] : [300]);
  else if (m.sub === 'armed' && prev?.qk !== m.qk && !m.lock.includes(me.id)) navigator.vibrate?.(25);
  if (m.buzz === me.id && prev?.buzz !== me.id) navigator.vibrate?.([90, 40, 90]);
  draw();
}
// Нажал до сигнала: вопрос пропускается. Первые 0,35 с после открытия вопроса не считаем, это случайные касания
function foul(e) {
  const u = qkey(S); if (fouled === u || Date.now() - readAt < 350) return;
  e.preventDefault(); fouled = u; const msg = { t: 'e', p: me.id, u, ...(off === null ? {} : { at: Math.round(Date.now() + off) }) };
  net.send(msg); navigator.vibrate?.([220, 60, 220]); draw();
  for (const t of [250, 600, 1100, 1800]) setTimeout(() => { if (fouled === u && qkey(S) === u && !S.lock.includes(me.id) && S.buzz !== me.id) net.send({ ...msg }); }, t);
}
function down(e) {
  if (e.target.closest('.buzz') && me.role !== 'host' && S?.ph === 'q' && S.sub === 'read' && !S.lock.includes(me.id)) return foul(e);
  if (!e.target.closest('.buzz') || me.role === 'host' || !S || S.sub !== 'armed' || S.lock.includes(me.id) || pressed === S.qk) return;
  e.preventDefault(); pressed = S.qk;
  const msg = { t: 'b', p: me.id, k: S.qk, ...(off === null ? {} : { at: Math.round(Date.now() + off) }) }, k = S.qk;
  net.send(msg); navigator.vibrate?.(40); draw();
  for (const t of [250, 600, 1100, 1800]) setTimeout(() => { if (S.qk === k && S.sub === 'armed') net.send(msg); }, t);
}
function click(e) {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  if (b.dataset.a === 'leave') { if (b.dataset.sure) { forget(); location.replace(location.pathname + location.search); } else { b.dataset.sure = 1; b.textContent = 'Точно выйти?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Выйти'; }, 3000); } return; }
  if (me.role !== 'host') return;
  net.send({ t: 'c', p: me.id, a: b.dataset.a, x: b.dataset.x ? b.dataset.x.split(',').map(Number) : undefined }); navigator.vibrate?.(20); b.classList.add('sent');
}
function draw() {
  const el = root?.querySelector('.phone'); if (!el) return;
  const lost = !links || (S && Date.now() - lastAt > 7000);
  const h = !joined ? wait() : me.role === 'host' ? remote(lost) : player(lost);
  if (h !== showed) { showed = h; el.innerHTML = h; }
}
const wait = () => S && me.role === 'host' && S.hid && S.hid !== me.id
  ? `<div class="mid"><h1>Ведущий уже есть</h1><p>Сейчас игру ведёт ${esc(S.hn)}. Его можно убрать в меню большого экрана.</p><button data-a="leave">Выйти</button></div>`
  : `<div class="mid">${mandarin()}<h1>Подключаемся</h1><p>Код ${esc(me.code)}</p></div>`;
const top = (n, sc, c, lost) => `<header style="--c:${c}"><b>${esc(n)}</b>${sc === null ? '' : `<strong class="${sc < 0 ? 'neg' : ''}">${num(sc)}</strong>`}<button data-a="leave">Выйти</button></header>${lost ? '<p class="lost">Связь пропала, подключаемся снова</p>' : ''}`;

function player(lost) {
  const p = mine(), c = color(p[3]), who = S.buzz && S.pl.find(q => q[0] === S.buzz), lk = S.lock.includes(me.id), L = S.last;
  let cls = 'idle', a = 'Ждём вопрос', b = '';
  if (S.ph === 'lobby') { a = 'Вы в игре'; b = 'Скоро начнём'; }
  else if (S.ph === 'final') { const pl = 1 + S.pl.filter(q => q[2] > p[2]).length; cls = pl === 1 ? 'win' : 'idle'; a = `${pl}-е место`; b = pl === 1 ? 'Победа!' : 'С Новым годом!'; }
  else if (S.ph === 'board') { if (S.pick === me.id) { cls = 'pick'; a = 'Ваш выбор'; b = 'Назовите тему и очки'; } }
  else if (S.sub === 'buzzed') { if (S.buzz === me.id) { cls = 'win'; a = 'Отвечайте!'; b = 'Ваша кнопка была первой'; } else { a = who ? who[1] : ''; b = 'отвечает'; } }
  else if (S.sub === 'done') { if (L?.id === me.id) { cls = L.d > 0 ? 'win' : 'bad'; a = signed(L.d); } else a = 'Ждём вопрос'; }
  else if (S.fs?.includes(me.id) || (S.sub === 'read' && fouled === qkey(S))) { cls = 'foul'; a = 'Рано!'; b = 'Вы пропускаете этот вопрос'; }
  else if (lk) { cls = L?.id === me.id ? 'bad' : 'idle'; a = L?.id === me.id ? signed(L.d) : 'Ждём'; b = 'Теперь отвечают другие'; }
  else if (S.sub === 'read' || S.sub === 'pause') { cls = 'ready'; a = 'Не жмите'; b = 'Ждите, пока кнопка загорится'; }
  else if (S.sub === 'armed') { if (pressed === S.qk) { cls = 'sent'; a = 'Нажато'; } else { cls = 'live'; a = 'ЖМИ'; } }
  return top(p[1], p[2], c, lost) + `<button class="buzz ${cls}" style="--c:${c}">${mandarin()}<span class="lab"><b>${esc(a)}</b>${b ? `<i>${esc(b)}</i>` : ''}</span></button>`;
}
function remote(lost) {
  const hd = top('Ведущий: ' + me.name, null, '#fff4df', lost), who = S.buzz && S.pl.find(q => q[0] === S.buzz);
  if (S.ph === 'lobby') return hd + `<div class="rem"><h2>Игроков: ${S.pl.length}</h2><p class="hint">Здесь вы видите ответы и засчитываете очки. Не показывайте экран игрокам.</p><button class="ok" data-a="start" ${S.pl.length ? '' : 'disabled'}>Начать игру</button></div>`;
  if (S.ph === 'final') return hd + `<div class="rem"><h2>Игра окончена</h2></div>`;
  if (S.ph === 'board') { const pk = S.pl.find(q => q[0] === S.pick), done = S.used.filter(u => u.startsWith(S.rd + '.')).length === 30;
    return hd + `<div class="rem"><h2>Раунд ${S.rd + 1}</h2>${pk && !done ? `<p class="hint">Выбирает ${esc(pk[1])}</p>` : ''}${cats(S.deck, S.rd).map((c, ci) => `<div class="rc k${ci}"><h3>${esc(c.t)}</h3><div>${c.q.map((_, i) => `<button data-a="open" data-x="${ci},${i}" ${S.used.includes(`${S.rd}.${ci}.${i}`) ? 'disabled' : ''}>${value(S.rd, i)}</button>`).join('')}</div></div>`).join('')}
      ${done ? `<button class="ok" data-a="next">${S.rd + 1 < STEPS.length ? 'Следующий раунд' : 'Показать победителей'}</button>` : ''}<button data-a="undo">Отменить последнее действие</button></div>`; }
  const Q = question(S.deck, S.rd, ...S.cur);
  return hd + `<div class="rem qv"><p class="hint">${esc(Q.cat)}, ${num(Q.value)}</p><h2>${esc(Q.text)}</h2>${Q.media.word || Q.media.name || Q.media.roles || Q.media.emoji ? `<p class="hint">${esc(Q.media.word || Q.media.name || (Q.media.roles || Q.media.emoji).join(', '))}</p>` : ''}<div class="sec"><small>Ответ</small><strong>${esc(Q.answer)}</strong>${Q.note ? `<em>${esc(Q.note)}</em>` : ''}</div>
    ${S.sub === 'buzzed' && who ? `<div class="now" style="--c:${color(who[3])}">${esc(who[1])}</div><div class="two"><button class="ok" data-a="right">Верно ${signed(Q.value)}</button><button class="no" data-a="wrong">Неверно ${signed(-Q.value)}</button></div>` : `<p class="hint">${{ read: 'Игроки читают, нажимать рано', armed: 'Кнопки открыты, ждём', pause: 'Неверно, кнопки сейчас откроются', over: 'Никто не угадал', done: 'Вопрос сыгран' }[S.sub] || ''}</p>`}
    ${S.sub === 'read' ? '<button data-a="arm">Открыть кнопки сейчас</button>' : ''}${S.rev ? '' : '<button data-a="reveal">Показать ответ на экране</button>'}${S.sub === 'done' ? '<button class="ok" data-a="back">К таблице</button>' : ''}<button data-a="undo">Отменить последнее действие</button></div>`;
}
