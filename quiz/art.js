// Мозаика для стартового экрана: каждая клетка 100×100
const C = { o: '#ff7a1a', y: '#ffc928', p: '#f9a9c6', s: '#7cc6f2', r: '#e23b2e', c: '#fff4df', g: '#1c6a50', d: '#0a2c25', b: '#2f5bd8', l: '#3fa35b' };
const bg = f => `<rect width="100.5" height="100.5" fill="${C[f]}"/>`;
const M = {
  tree: (a, b, t) => bg(a) + `<path d="M50 6 84 44H16zM50 28 92 74H8z" fill="${C[b]}"/><rect x="42" y="74" width="16" height="26" fill="${C[t]}"/><circle cx="50" cy="10" r="7" fill="${C.y}"/>`,
  mand: (a) => bg(a) + `<circle cx="50" cy="56" r="36" fill="${C.o}"/><path d="M50 20a36 36 0 0 1 0 72z" fill="#000" opacity=".1"/><path d="M50 22c2-14 16-20 32-17-3 16-16 23-32 17z" fill="${C.l}"/>`,
  slice: (a) => bg(a) + `<path d="M0 30a50 50 0 0 0 100 0z" fill="${C.o}"/><path d="M7 30a43 43 0 0 0 86 0z" fill="${C.c}"/><path d="M12 33 45 33 15 47zM17 52 47 37 32 66zM38 69 50 39 62 69zM68 66 53 37 83 52zM85 47 55 33 88 33z" fill="${C.o}"/>`,
  ball: (a, b, t) => bg(a) + `<path d="M50 0v18" stroke="${C.d}" stroke-width="3"/><rect x="42" y="16" width="16" height="10" fill="${C.y}"/><circle cx="50" cy="58" r="33" fill="${C[b]}"/><path d="M17.500 53h65a33 33 0 0 1 0 11h-65a33 33 0 0 1 0-11z" fill="${C[t]}"/>`,
  star: (a, b) => bg(a) + `<path d="M50 4 60 40 96 50 60 60 50 96 40 60 4 50 40 40z" fill="${C[b]}"/><path d="M50 26 56 44 74 50 56 56 50 74 44 56 26 50 44 44z" fill="${C.c}" transform="rotate(45 50 50)"/>`,
  snow: (a, b) => bg(a) + `<g stroke="${C[b]}" stroke-width="6" stroke-linecap="round">${[0, 60, 120].map(r => `<path transform="rotate(${r} 50 50)" d="M50 12V88M38 20 50 31 62 20M38 80 50 69 62 80" fill="none"/>`).join('')}</g>`,
  arc: (a, b, t, r = 0) => bg(a) + `<g transform="rotate(${r} 50 50)"><path d="M0 0h100A100 100 0 0 1 0 100z" fill="${C[b]}"/><path d="M0 0h62A62 62 0 0 1 0 62z" fill="${C[t]}"/><path d="M0 0h28A28 28 0 0 1 0 28z" fill="${C[a]}"/></g>`,
  glass: (a) => bg(a) + `<path d="M22 14h56a28 34 0 0 1-56 0z" fill="${C.c}"/><path d="M25 27h50a28 34 0 0 1-50 0z" fill="${C.y}"/><rect x="47" y="46" width="6" height="38" fill="${C.c}"/><rect x="30" y="84" width="40" height="7" fill="${C.c}"/><circle cx="42" cy="34" r="3" fill="${C.c}"/><circle cx="56" cy="38" r="2.500" fill="${C.c}"/>`,
  gift: (a, b, t) => bg(a) + `<rect x="14" y="36" width="72" height="56" fill="${C[b]}"/><rect x="42" y="36" width="16" height="56" fill="${C[t]}"/><path d="M50 36C30 36 20 22 30 13s20 8 20 23zM50 36c20 0 30-14 20-23s-20 8-20 23z" fill="${C[t]}"/>`,
};
const G = [
  ['snow', 'b', 'c'], ['tree', 'p', 'g', 'd'], ['arc', 'o', 'y', 'c', 0], ['ball', 's', 'r', 'c'],
  ['mand', 'y'], ['star', 'r', 'y'], ['tree', 's', 'd', 'r'], ['slice', 'g'],
  ['gift', 'g', 'p', 'r'], ['arc', 'c', 'r', 'p', 180], ['glass', 'o'], ['tree', 'y', 'g', 'r'],
  ['tree', 'c', 'l', 'd'], ['ball', 'p', 'b', 'y'], ['mand', 's'], ['star', 'b', 'p'],
];
export const mosaic = () => `<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${G.map(([k, ...a], i) => `<g transform="translate(${i % 4 * 100} ${(i / 4 | 0) * 100})">${M[k](...a)}</g>`).join('')}</svg>`;
