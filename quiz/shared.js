export const COLORS = ['#ff7a1a', '#7cc6f2', '#ffc928', '#f9a9c6', '#8fd694', '#ff8f7d', '#c7a6f5', '#fff4df', '#4fc3b5', '#f2b27a', '#9db4ff', '#d9e26a'];
export const color = i => COLORS[i % COLORS.length];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = n => (n < 0 ? '−' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, '\u202f');
export const signed = n => (n < 0 ? '−' : '+') + num(Math.abs(n));
export const plural = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c; };
export const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
export const mandarin = (extra = '') => `<svg class="mandarin" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="108" r="86" fill="var(--m,#ff7a1a)"/><path d="M100 22a86 86 0 0 1 0 172z" fill="#000" opacity=".09"/><path d="M100 30c4-22 26-32 54-28-4 26-24 38-54 28z" fill="#3fa35b"/><path d="M100 30c-2-10-8-18-16-24" stroke="#26512f" stroke-width="7" stroke-linecap="round" fill="none"/>${extra}</svg>`;
let lock;
export async function keepAwake() {
  try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && lock && keepAwake());
