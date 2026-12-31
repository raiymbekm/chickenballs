import { startHost, saved } from './host.js?v=4';
import { startPhone, savedMe } from './phone.js?v=4';
import { esc, mandarin, store } from './shared.js?v=4';
import { mosaic } from './art.js?v=4';

const app = document.getElementById('app');
const hash = () => (location.hash.match(/^#(\d{4})$/) || [])[1] || '';
const small = () => matchMedia('(max-width:820px),(pointer:coarse) and (max-width:1100px)').matches;

function home(err = '', want) {
  const g = saved(), m = store.get('mandariny-me') || {}, code = hash() || (err ? m.code : '') || '';
  document.body.className = 'home-body';
  const join = `<form class="jf"><h2>${small() ? 'Войти в игру' : 'Играть с этого устройства'}</h2>
    <label for="code">Код с большого экрана</label><input id="code" name="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="0000" value="${esc(code)}" required>
    <label for="name">Ваше имя</label><input id="name" name="name" maxlength="14" autocomplete="given-name" value="${esc(m.name || '')}" required>
    ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}
    <button class="go" value="player">Играть</button><button class="alt" value="host">Войти как ведущий</button><p class="tip">Ведущий видит ответы на своём телефоне и засчитывает очки. Сам он не играет.</p></form>`;
  const tv = `<div class="tvc"><h2>Большой экран</h2><p>Откройте на телевизоре или ноутбуке. Здесь будут вопросы, таблица и счёт.</p>
    ${g ? `<button class="go" data-tv="old">Продолжить игру ${g.code}</button><button class="alt" data-tv="new">Новая игра</button>` : '<button class="go" data-tv="new">Создать игру</button>'}</div>`;
  app.innerHTML = `<div class="home ${small() ? 'sm' : ''}"><div class="hart">${mosaic()}</div><div class="hc"><h1>Мандарины</h1><p class="sub">Новогодняя викторина</p><div class="two">${small() ? join + tv : tv + join}</div></div></div>`;
  const f = app.querySelector('form'); if (small() && code) f.name.focus();
  f.onsubmit = e => { e.preventDefault(); const role = e.submitter?.value === 'host' ? 'host' : 'player'; go({ name: f.elements.name.value.trim(), code: f.elements.code.value, role }, true); };
  app.querySelectorAll('[data-tv]').forEach(b => b.onclick = () => { app.innerHTML = ''; startHost(app, b.dataset.tv === 'old'); });
}
function go(o, fresh) { if (!o.name) return; app.innerHTML = ''; if (hash() !== o.code) history.replaceState(null, '', '#' + o.code); startPhone(app, o, fresh, home); }

const m = savedMe();
if (m?.on && (!hash() || hash() === m.code)) go(m, false); else home();
