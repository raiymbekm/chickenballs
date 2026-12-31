// Все звуки синтезируются прямо в браузере
let ctx, on = true;
export const setSound = v => { on = v; };
export function unlock() { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); }
function tone(f, at = 0, dur = .2, type = 'triangle', vol = .25, to) {
  if (!ctx || !on) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + .05);
}
function bells(at = 0, n = 5) {
  if (!ctx || !on) return;
  for (let k = 0; k < n; k++) for (const f of [5200, 6700, 8100]) tone(f, at + k * .11, .09, 'sine', .035);
}
export const play = {
  open() { tone(330, 0, .16); tone(494, .09, .22); },
  tick() { tone(880, 0, .06, 'sine', .14); },
  armed() { tone(784, 0, .12); tone(1175, .1, .3); },
  buzz(i = 0) { const f = [392, 440, 494, 523, 587, 659, 349, 330, 698, 415, 466, 554][i % 12]; tone(f, 0, .5, 'square', .16); tone(f * 1.5, .02, .45, 'sawtooth', .08); },
  right() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * .08, .42, 'triangle', .2)); bells(.1, 7); },
  wrong() { tone(220, 0, .3, 'sawtooth', .16, 160); tone(165, .24, .6, 'sawtooth', .18, 82); },
  time() { tone(620, 0, .14, 'square', .12); tone(620, .22, .14, 'square', .12); tone(466, .44, .4, 'square', .12); },
  foul() { tone(300, 0, .12, 'square', .13); tone(190, .13, .32, 'square', .13); },
  reveal() { tone(523, 0, .18); tone(698, .1, .3); },
  round() { [392, 523, 659, 784, 659, 1047].forEach((f, i) => tone(f, i * .13, .4, 'triangle', .2)); bells(0, 9); },
};
