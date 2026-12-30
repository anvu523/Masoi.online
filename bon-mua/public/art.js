/* Hình lá bài Bốn Mùa: vẽ bằng SVG ngay trong trang, không dùng ảnh. Khung lá bài là 60 x 90. */
const ART = (() => {
  const INK = '#251d35', CREAM = '#fff8e7', DARK = '#3d3160';
  const SEASON = [{ n: 'Xuân', c: '#e2588c' }, { n: 'Hạ', c: '#2b9e6c' }, { n: 'Thu', c: '#ef8a1b' }, { n: 'Đông', c: '#3478d6' }];
  const T = (t, y, size, col, extra = '') => `<text x="30" y="${y}" text-anchor="middle" font-family="Phudu,'Be Vietnam Pro',sans-serif" font-weight="700" font-size="${size}" fill="${col}" ${extra}>${t}</text>`;

  /* Biểu tượng của từng mùa, vẽ quanh điểm (0,0), rộng chừng 14. */
  const ICON = [
    col => [0, 1, 2, 3, 4].map(i => { const a = (i * 72 - 90) * Math.PI / 180; return `<circle cx="${(Math.cos(a) * 3.7).toFixed(2)}" cy="${(Math.sin(a) * 3.7).toFixed(2)}" r="3" fill="${col}"/>`; }).join('') + `<circle r="1.7" fill="${INK}"/>`, // hoa năm cánh
    col => `<circle r="3.3" fill="${col}"/><path d="M0-5.4V-7.3M0 5.4V7.3M-5.4 0H-7.3M5.4 0H7.3M-3.8-3.8L-5.2-5.2M3.8-3.8L5.2-5.2M-3.8 3.8L-5.2 5.2M3.8 3.8L5.2 5.2" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>`, // mặt trời
    col => `<path d="M0-7.2C5.8-4 6.2 3 0 7.2-6.2 3-5.8-4 0-7.2Z" fill="${col}"/><path d="M0-3.6V7.2" stroke="${INK}" stroke-width="1" stroke-linecap="round"/>`, // chiếc lá
    col => `<path d="M0-7V7M-6.1-3.5L6.1 3.5M-6.1 3.5L6.1-3.5M-2-5.6L0-3.8 2-5.6M-2 5.6L0 3.8 2 5.6" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`, // bông tuyết
  ];
  const icon = (s, x, y, k = 1, col = '#fff') => `<g transform="translate(${x} ${y}) scale(${k})">${ICON[s](col)}</g>`;

  /* Hình giữa lá của từng loại lá chức năng, vẽ quanh điểm (30,45). */
  const G = {
    skip: col => T('Zz', 53, 22, col),
    rev: col => `<path d="M38.4 52.1A11 11 0 1 1 39.5 39.5" fill="none" stroke="${col}" stroke-width="4.2" stroke-linecap="round"/><path d="M42.6 45.6L44.6 36.4 34.4 41.6Z" fill="${col}" stroke="${col}" stroke-width="1.5" stroke-linejoin="round"/>`,
    two: col => T('+2', 54, 24, col),
    gift: col => `<rect x="20" y="43" width="20" height="13" rx="1.6" fill="${col}"/><rect x="17.5" y="37.5" width="25" height="6.5" rx="1.6" fill="${col}"/><path d="M30 37.5C25.5 29.5 18.5 32.5 23.5 37ZM30 37.5C34.5 29.5 41.5 32.5 36.5 37Z" fill="${col}" stroke="${col}" stroke-width="1.2" stroke-linejoin="round"/><path d="M30 37.5V56" stroke="${CREAM}" stroke-width="2.6"/>`,
    wild: () => [[30, 36.6], [38.4, 45], [30, 53.4], [21.6, 45]].map(([x, y], s) => `<circle cx="${x}" cy="${y}" r="7.2" fill="${SEASON[s].c}"/>`).join('') + `<circle cx="30" cy="45" r="3.6" fill="${INK}"/>`,
    storm: col => `<circle cx="30" cy="45" r="3.4" fill="${col}"/><path d="M30 33.5A11.5 11.5 0 0 1 41.5 45M30 56.5A11.5 11.5 0 0 1 18.5 45M36.6 45A6.6 6.6 0 0 1 30 51.6M23.4 45A6.6 6.6 0 0 1 30 38.4" fill="none" stroke="${col}" stroke-width="3.4" stroke-linecap="round"/>`,
    swap: col => `<path d="M19.5 40H39M34 35L39.6 40 34 45M40.5 50.5H21M26 45.5L20.4 50.5 26 55.5" fill="none" stroke="${col}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  };
  const corner = c => c.k === 'n'
    ? `<text x="11.5" y="19" text-anchor="middle" font-family="Phudu,'Be Vietnam Pro',sans-serif" font-weight="700" font-size="15" fill="#fff" stroke="${INK}" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round">${c.n}</text>${icon(c.s, 11.5, 29.5, .68)}`
    : `<g transform="translate(12 15.5) scale(.46) translate(-30 -45)">${G[c.k]('#fff')}</g>${c.s >= 0 ? icon(c.s, 11.5, 29.5, .68) : ''}`;

  const memo = new Map();
  /** Mặt trước của lá c = { s: mùa 0..3 hoặc -1, k: loại, n: số }. */
  const card = c => {
    const key = c.s + c.k + (c.n || ''); if (memo.has(key)) return memo.get(key);
    const col = c.s < 0 ? DARK : SEASON[c.s].c, cn = corner(c);
    const ring = c.s < 0 ? SEASON.map((s, i) => `<circle cx="30" cy="45" r="21.6" fill="none" stroke="${s.c}" stroke-width="3.4" stroke-dasharray="33.93 101.79" stroke-dashoffset="${-33.93 * i}" transform="rotate(-135 30 45)"/>`).join('') : '';
    const svg = `<svg viewBox="0 0 60 90" aria-hidden="true"><rect x="1.5" y="1.5" width="57" height="87" rx="8.5" fill="${col}" stroke="${INK}" stroke-width="3"/>${ring}<circle cx="30" cy="45" r="19.4" fill="${CREAM}" stroke="${INK}" stroke-width="${c.s < 0 ? 0 : 2}"/>${c.k === 'n' ? T(c.n, 56, 31, col) : G[c.k](c.s < 0 ? INK : col)}${cn}<g transform="rotate(180 30 45)">${cn}</g></svg>`;
    memo.set(key, svg); return svg;
  };
  /** Mặt sau lá bài. */
  const back = `<svg viewBox="0 0 60 90" aria-hidden="true"><rect x="1.5" y="1.5" width="57" height="87" rx="8.5" fill="${DARK}" stroke="${INK}" stroke-width="3"/><rect x="7" y="7" width="46" height="76" rx="5" fill="none" stroke="${CREAM}" stroke-opacity=".35" stroke-width="1.5"/>${[[30, 34], [41, 45], [30, 56], [19, 45]].map(([x, y], s) => `<circle cx="${x}" cy="${y}" r="8.6" fill="${SEASON[s].c}" stroke="${INK}" stroke-width="2"/>`).join('')}<circle cx="30" cy="45" r="4.4" fill="${CREAM}" stroke="${INK}" stroke-width="2"/></svg>`;
  /** Biểu tượng mùa đứng riêng (dùng trong chữ và nút chọn mùa). */
  const seasonIcon = (s, col) => `<svg viewBox="-9 -9 18 18" aria-hidden="true">${ICON[s](col || SEASON[s].c)}</svg>`;
  return { SEASON, card, back, seasonIcon };
})();
