/* Giao diện người chơi. Chỉ vẽ những gì máy chủ gửi về (xem view() trong game.js), không tự giữ luật chơi. */
{
const $ = s => document.querySelector(s);
const E = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' và ' + a[a.length - 1];

const R = {
  wolf: { n: 'Ma sói', t: 'Phe Sói', d: 'Mỗi đêm cả bầy cùng chọn một người để cắn. Hoà thì máy chọn ngẫu nhiên.' },
  cub: { n: 'Sói con', t: 'Phe Sói', d: 'Đi săn cùng bầy. Khi Sói con chết, đêm kế tiếp bầy được cắn hai người.' },
  alpha: { n: 'Sói đầu đàn', t: 'Phe Sói', d: 'Đi săn cùng bầy. Tiên tri soi vào chỉ thấy “không phải Ma sói”.' },
  seer: { n: 'Tiên tri', t: 'Phe làng', d: 'Mỗi đêm soi một người, biết họ có phải Sói không.' },
  guard: { n: 'Bảo vệ', t: 'Phe làng', d: 'Mỗi đêm che một người khỏi Sói, kể cả chính mình. Không che một người hai đêm liền.' },
  witch: { n: 'Phù thủy', t: 'Phe làng', d: 'Biết ai bị Sói cắn. Có một bình cứu và một bình độc, mỗi bình dùng một lần cả ván.' },
  hunter: { n: 'Thợ săn', t: 'Phe làng', d: 'Khi chết, được bắn một người đi cùng.' },
  cupid: { n: 'Cupid', t: 'Phe làng', d: 'Đêm đầu ghép một cặp đôi. Một người chết thì người kia cũng bị loại. Cặp khác phe thắng khi chỉ còn hai người họ.' },
  half: { n: 'Bán sói', t: 'Phe làng', d: 'Bắt đầu ở phe làng. Nếu bị Sói cắn thì không chết mà hoá Sói.' },
  elder: { n: 'Già làng', t: 'Phe làng', d: 'Sống sót qua vết cắn đầu tiên của Sói.' },
  prince: { n: 'Hoàng tử', t: 'Phe làng', d: 'Lần đầu bị làng bỏ phiếu xử thì lật thẻ và được tha. Lần sau thì không.' },
  sick: { n: 'Người bệnh', t: 'Phe làng', d: 'Nếu bị Sói cắn chết, đêm kế tiếp cả bầy không cắn được ai.' },
  fool: { n: 'Chú hề', t: 'Một mình', d: 'Không thuộc phe nào. Thắng một mình nếu bị làng bỏ phiếu xử.' },
  vil: { n: 'Dân làng', t: 'Phe làng', d: 'Không có phép gì, chỉ có lý lẽ và lá phiếu.' },
  // Bản mở rộng (x: 1). "Sát bên" là hai nhà còn sống đứng ngay trước và ngay sau trong hàng nhà; nhà đầu và nhà cuối cũng sát nhau.
  girl: { n: 'Cô bé ti hí', t: 'Phe làng', x: 1, d: 'Mỗi đêm được chọn hé mắt nhìn trộm. Nếu nhìn, bạn biết hai cái tên mà đúng một người là Sói. Nhưng cứ bốn lần thì khoảng một lần bị bầy bắt gặp, khi đó Sói cắn bạn thay cho người chúng đã chọn.' },
  fox: { n: 'Cáo', t: 'Phe làng', x: 1, d: 'Mỗi đêm đánh hơi một nhà cùng hai nhà sát bên, biết trong nhóm đó có Sói hay không. Lần nào không có Sói thì mất khứu giác từ đó.' },
  bear: { n: 'Người dắt gấu', t: 'Phe làng', x: 1, d: 'Sáng nào một trong hai nhà sát bên bạn là Sói thì gấu gầm cho cả làng nghe. Làng không được báo bạn là ai.' },
  knight: { n: 'Hiệp sĩ', t: 'Phe làng', x: 1, d: 'Nếu bị Sói cắn chết, con Sói còn sống đứng sau bạn gần nhất trong hàng nhà sẽ chết vào sáng hôm sau vì vết kiếm rỉ.' },
  raven: { n: 'Con quạ', t: 'Phe làng', x: 1, d: 'Mỗi đêm có thể đậu lên một nhà. Hôm sau người đó mang sẵn 2 phiếu xử, và cả làng đều biết.' },
  goat: { n: 'Kẻ thế thân', t: 'Phe làng', x: 1, d: 'Khi làng bỏ phiếu lại mà vẫn hoà, bạn bị xử thay.' },
  wild: { n: 'Đứa trẻ hoang', t: 'Phe làng', x: 1, d: 'Đêm đầu chọn một người làm hình mẫu. Hình mẫu còn sống thì bạn thuộc phe làng. Hình mẫu chết thì bạn hoá Sói.' },
  minion: { n: 'Tay sai', t: 'Phe Sói', x: 1, d: 'Biết ai là Sói nhưng Sói không biết bạn. Không đi cắn, Tiên tri soi thấy không phải Ma sói, không tính là Sói khi đếm quân số. Thắng cùng phe Sói.' },
  piper: { n: 'Kẻ thổi sáo', t: 'Một mình', x: 1, d: 'Mỗi đêm mê hoặc tối đa hai người. Thắng một mình khi mọi người còn sống đều đã bị mê hoặc. Người bị mê hoặc biết mình và biết nhau.' },
  sleuth: { n: 'Thám tử', t: 'Phe làng', x: 1, d: 'Mỗi đêm chọn hai người, biết họ cùng phía hay khác phía. Bầy Sói là một phía, mọi người còn lại là phía kia.' },
  priest: { n: 'Thầy tu', t: 'Phe làng', x: 1, d: 'Một lần cả ván, ban đêm vẩy nước thánh vào một người. Nếu đó là Sói thì Sói chết. Nếu không thì chính bạn chết.' },
  medium: { n: 'Bà đồng', t: 'Phe làng', x: 1, d: 'Khi còn sống vẫn đọc được kênh Bên kia sông của người đã chết, nhưng không nhắn vào đó được.' },
  mayor: { n: 'Thị trưởng', t: 'Phe làng', x: 1, d: 'Lá phiếu của bạn tính thành 2, cả khi bỏ phiếu lẫn khi quyết định xử hay tha. Làng chỉ thấy có thêm một phiếu, không biết của ai.' },
  hush: { n: 'Thầy bùa', t: 'Phe làng', x: 1, d: 'Mỗi đêm có thể yểm bùa câm một người: hôm sau người đó không nhắn được ở kênh cả làng, và cả làng đều biết. Không yểm một người hai đêm liền.' },
  twin: { n: 'Chị em sinh đôi', t: 'Phe làng', x: 1, d: 'Hai người cùng nhận vai này. Hai chị em biết nhau từ đầu và có kênh chat kín riêng.' },
  roam: { n: 'Kẻ lang thang', t: 'Phe làng', x: 1, d: 'Mỗi đêm có thể sang ngủ nhờ nhà khác. Sói đến nhà bạn sẽ vồ hụt. Nhưng nếu nhà ngủ nhờ là nhà Sói hoặc bị Sói cắn, bạn bị cắn theo.' },
  grudge: { n: 'Kẻ thù dai', t: 'Phe làng', x: 1, d: 'Nếu bị làng xử, một người ngẫu nhiên trong số đã chọn xử bạn sẽ chết theo.' },
  hex: { n: 'Sói nguyền', t: 'Phe Sói', x: 1, d: 'Đi săn cùng bầy. Một lần cả ván, bạn nguyền thay vì cắn: nạn nhân không chết mà hoá Sói. Nếu nạn nhân được cứu thì lời nguyền vẫn còn.' },
};
const BASE = ['seer', 'guard', 'witch', 'hunter', 'cupid', 'half', 'elder', 'prince', 'sick', 'fool', 'cub', 'alpha'], EXTRA = ['girl', 'fox', 'bear', 'knight', 'raven', 'goat', 'wild', 'minion', 'piper', 'sleuth', 'priest', 'medium', 'mayor', 'hush', 'twin', 'roam', 'grudge', 'hex'], PACK = ['wolf', 'cub', 'alpha', 'hex'];
const roleName = p => R[p.role].n + (p.turned ? ' đã hoá Sói' : ''); // Bán sói bị cắn, Đứa trẻ hoang mất hình mẫu, nạn nhân của Sói nguyền
const isWolf = p => PACK.includes(p.role) || !!p.turned;

/* ---------- Bộ nhớ của trình duyệt ---------- */
/* Phiên nằm trong sessionStorage để mở nhiều thẻ thành nhiều người; bản sao ở localStorage để lỡ đóng thẻ vẫn vào lại được. */
const mem = (box, k, v) => { try { if (v === undefined) return JSON.parse(box.getItem(k)); v === null ? box.removeItem(k) : box.setItem(k, JSON.stringify(v)); } catch { return null; } };
let last = mem(localStorage, 'masoi.last'), me = mem(sessionStorage, 'masoi'), set = { voice: false, sound: true, sortRole: 'def', sortEnd: 'won', ...mem(localStorage, 'masoi.set') };

/* ---------- Sắp xếp vai ---------- */
/* Kiểu xếp là sở thích của từng máy (lưu trong localStorage), không gửi lên máy chủ. */
const TEAMS = ['Phe Sói', 'Phe làng', 'Một mình'], ORDER = Object.keys(R), vi = (a, b) => a.localeCompare(b, 'vi'), teamOf = k => TEAMS.indexOf(R[k].t);
const SORT = { sortRole: [['def', 'Mặc định'], ['team', 'Theo phe'], ['name', 'Tên A–Z'], ['on', 'Đang dùng']], sortEnd: [['won', 'Thắng trước'], ['team', 'Theo phe'], ['role', 'Theo vai'], ['name', 'Tên A–Z']] };
const how = (k, hide = []) => SORT[k].some(([v]) => v === set[k] && !hide.includes(v)) ? set[k] : SORT[k][0][0];
const sortBar = (k, hide = []) => `<div class="sort" role="group" aria-label="Sắp xếp"><span>Sắp xếp</span>${SORT[k].filter(([v]) => !hide.includes(v)).map(([v, l]) => `<button data-a="sort" data-k="${k}" data-v="${v}" aria-pressed="${how(k, hide) === v}">${l}</button>`).join('')}</div>`;
/** Xếp danh sách vai; on(k) cho biết vai k có trong ván không. sort() giữ thứ tự cũ khi hai vai ngang nhau. */
const sortRoles = (ks, mode, on) => { const c = { team: (a, b) => teamOf(a) - teamOf(b), name: (a, b) => vi(R[a].n, R[b].n), on: (a, b) => on(b) - on(a) }[mode]; return c ? [...ks].sort(c) : ks; };
/** Vẽ từng món, chèn tên nhóm trước mỗi nhóm. g = [hàm cho số thứ tự nhóm, tên các nhóm]; chỉ có một nhóm thì khỏi chèn. */
const grouped = (xs, g, f) => { const many = g && new Set(xs.map(g[0])).size > 1; return xs.map((x, i) => (many && (!i || g[0](xs[i - 1]) !== g[0](x)) ? `<h3 class="grp">${g[1][g[0](x)]}</h3>` : '') + f(x)).join(''); };
/** Nhóm các vai: xếp theo phe thì nhóm theo phe; ở thứ tự mặc định thì bộ cơ bản đứng trước, bản mở rộng đứng sau. */
const roleGroups = mode => mode === 'team' ? [teamOf, TEAMS] : mode === 'def' ? [k => R[k].x ? 1 : 0, ['Bộ cơ bản', 'Bản mở rộng']] : null;

/* ---------- Mạng ---------- */
let S = null, gotAt = 0, loop = 0, ctl = null, warn = '', broke = false;
const VER = 4; // phải bằng VER trong game.js; trang và máy chủ khác bản thì báo ngay thay vì vẽ sai
const post = async (a, q = {}) => {
  let r, o;
  try { r = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a, code: me?.code, token: me?.token, ...q }) }); o = await r.json(); } catch { throw new Error('Không gọi được máy chủ. Kiểm tra mạng rồi thử lại.'); }
  if (o.err) throw new Error(o.err); return o;
};
const send = (a, q) => post(a, q).catch(e => toast(e.message));
let toastT; const toast = (t, stay) => { const n = $('#net'); n.textContent = t; n.hidden = !t; clearTimeout(toastT); if (t && !stay) toastT = setTimeout(() => n.hidden = true, 4000); };

const listen = async () => {
  const my = ++loop; let v = 0, bad = 0;
  while (my === loop && me) {
    try {
      /* Hẹn giờ 30 giây chỉ được cắt đúng yêu cầu của lượt này, và phải gỡ cả khi lượt này hỏng. Trước đây nó cắt "ctl hiện tại"
         và bị bỏ sót khi yêu cầu hỏng, nên sau một lần rời tab rồi quay lại, cứ 10 đến 20 giây một yêu cầu đang tốt lại bị cắt nhầm:
         trang báo "Mất kết nối" dù mạng vẫn ổn, còn cửa sổ Cloudflare thì đầy dòng "Incoming request ended abruptly". */
      const c = ctl = new AbortController(), kill = setTimeout(() => c.abort(), 30000); let o;
      try { const r = await fetch(`/api/poll?code=${me.code}&token=${me.token}&v=${v}`, { signal: c.signal, cache: 'no-store' }); o = await r.json(); } finally { clearTimeout(kill); }
      if (my !== loop) return;
      if (o.gone) return leave(o.err || 'Bạn không còn ở trong phòng này.');
      if (o.err) throw 0;
      if (bad > 1) toast(''); bad = 0; v = o.v; gotAt = Date.now();
      if (o.ver !== VER) { // máy chủ bản mới hơn trang: tự tải lại một lần; máy chủ bản cũ hơn: nhắc khởi động lại máy chủ
        if (o.ver > VER && mem(sessionStorage, 'masoi.rl') !== o.ver) { mem(sessionStorage, 'masoi.rl', o.ver); return location.reload(); }
        warn = o.ver > VER ? 'Trang này là bản cũ. Tải lại trang để dùng bản mới.' : 'Máy chủ đang chạy bản cũ hơn trang này. Tắt cửa sổ máy chủ rồi mở lại (chay.bat) để dùng bản mới.';
      } else warn = '';
      try { apply(o); if (broke) { broke = false; toast(''); } } catch (e) { broke = true; console.error(e); warn ||= 'Trang gặp lỗi khi vẽ màn hình. Tải lại trang giúp mình nhé.'; } // lỗi vẽ không phải lỗi mạng, không được báo nhầm là mất kết nối
      if (warn && $('#net').hidden) toast(warn, true);
    } catch { if (my !== loop) return; if (++bad > 1) toast(bad > 8 ? 'Không nối được máy chủ. Nếu máy chủ đã tắt, hãy mở lại rồi tải lại trang.' : 'Mất kết nối, đang nối lại…', true); await new Promise(r => setTimeout(r, Math.min(500 * bad, 4000))); }
  }
};
/* Điện thoại vừa mở khoá: bỏ yêu cầu cũ đã chết, hỏi lại ngay. */
document.addEventListener('visibilitychange', () => { if (!document.hidden && me && S) { ctl?.abort(); listen(); wake(); } });
const wake = async () => { try { await navigator.wakeLock?.request('screen'); } catch { /* máy không cho giữ sáng màn hình */ } };

const enter = (o, name) => { me = { ...o, name }; mem(sessionStorage, 'masoi', me); mem(localStorage, 'masoi.last', me); mem(localStorage, 'masoi.name', name); history.replaceState(null, '', '#' + o.code); S = null; wake(); listen(); };
const leave = msg => { loop++; ctl?.abort(); const code = me?.code; me = last = null; S = null; mem(sessionStorage, 'masoi', null); mem(localStorage, 'masoi.last', null); home(msg, code); };

/* ---------- Tiếng ---------- */
let ac, viV;
const ctx = () => { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { /* không có âm thanh */ } return ac; };
const tone = (f0, f1, t, d, v, type = 'sine') => { if (!set.sound || !ac || ac.state !== 'running') return; const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + d); g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(v, s + Math.min(.03, d / 4)); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d + .05); };
const drum = n => { for (let i = 0; i < n; i++) { tone(150, 52, i * .32, .45, .6); tone(420, 120, i * .32, .08, .15, 'triangle'); } };
const howl = () => { tone(260, 620, 0, .8, .1, 'sawtooth'); tone(620, 600, .7, 1.1, .1, 'sawtooth'); tone(600, 280, 1.7, .9, .08, 'sawtooth'); };
const pickV = () => { try { viV = speechSynthesis.getVoices().find(v => /^vi/i.test(v.lang)); } catch { /* không có giọng đọc */ } };
try { speechSynthesis.addEventListener?.('voiceschanged', pickV); } catch { /* như trên */ } pickV();
const speak = t => { if (!set.voice || !viV || !t) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.voice = viV; u.lang = viV.lang; speak.u = u; speechSynthesis.speak(u); } catch { /* bỏ qua */ } };

/* ---------- Mảnh giao diện ---------- */
const roomInfo = () => ({ name: '', note: '', max: 20, lock: false, ...S.info }); // máy chủ bản cũ không gửi info
const P = id => S.ps.find(p => p.id === id), nm = id => E(P(id)?.name ?? '?'), living = () => S.ps.filter(p => p.alive);
const btn = (a, t, c = 'go', x = '') => `<button class="b ${c}" data-a="${a}" ${x}>${t}</button>`, ft = (...b) => { b = b.filter(Boolean); return b.length ? `<div class="ft">${b.join('')}</div>` : ''; };
const roof = i => `--roof:${ROOF[i % ROOF.length]}`;
const village = (ps, o = {}) => `<div class="vil">${ps.map(p => { const s = o.sub?.(p) ?? '', t = o.a ? 'button' : 'div'; return `<${t} class="h${p.alive || S.ph === 'lobby' ? '' : ' dead'}${p.on ? '' : ' off'}" style="${roof(p.id)}" ${o.a ? `data-a="${o.a}" data-v="${p.id}" aria-pressed="${!!o.sel?.includes(p.id)}" ${o.dis?.(p) ? 'disabled' : ''}` : ''}>${house(p.id)}<span>${E(p.name)}</span>${s ? `<small>${s}</small>` : ''}${o.x?.(p) || ''}</${t}>`; }).join('')}</div>`;
const wait = (h, p) => `<div class="cover"><h2>${h}</h2>${p ? `<p>${p}</p>` : ''}</div>`;
const roleCard = (r, turned) => `<div class="card">${mask(r)}<div><h2>${R[r].n}${turned ? ' đã hoá Sói' : ''}</h2><p class="mate">${turned ? 'Phe Sói' : R[r].t}</p><p>${turned ? 'Mỗi đêm cùng bầy chọn một người để cắn.' : R[r].d}</p>${mates()}${facts()}</div></div>`;
/** Bầy Sói, hiện cho Sói và cho Tay sai (Sói thì không được biết Tay sai là ai). */
const mates = () => { const pack = isWolf(S.me), m = pack || S.me.role === 'minion' ? S.ps.filter(p => p.id !== S.me.id && p.role && isWolf(p)).map(p => { const x = [p.role === 'wolf' ? '' : roleName(p), p.alive ? '' : 'đã chết'].filter(Boolean); return E(p.name) + (x.length ? ` (${x.join(', ')})` : ''); }) : []; return m.length ? `<p class="mate">${pack ? 'Cùng bầy' : 'Bầy Sói'}: ${list(m)}</p>` : ''; };
/** Hai nhà sát bên: người còn sống đứng ngay trước và ngay sau trong hàng nhà (giống near() trong game.js). */
const near = id => { const a = living(), i = a.findIndex(p => p.id === id), n = a.length; return i < 0 || n < 2 ? [] : [...new Set([a[(i + n - 1) % n], a[(i + 1) % n]])]; };
/** Những điều riêng của vai mình vào lúc này, hiện dưới thẻ vai. */
const facts = () => {
  const m = S.me, f = [], others = living().filter(p => p.id !== m.id);
  if (m.alive && ['bear', 'fox', 'knight'].includes(m.role)) f.push('Sát nhà bạn lúc này: ' + (list(near(m.id).map(p => E(p.name))) || 'không còn ai'));
  if (m.role === 'wild' && m.model && !m.turned) f.push('Hình mẫu của bạn: ' + nm(m.model));
  if (m.role === 'piper') f.push(`Đã mê hoặc ${others.filter(p => p.charm).length}/${others.length} người còn sống`);
  if (m.role === 'twin') { const t = S.ps.find(p => p.id !== m.id && p.role === 'twin'); if (t) f.push(`Chị em của bạn: ${E(t.name)}${t.alive ? '' : ' (đã chết)'}`); }
  if (m.role === 'priest') f.push(m.spent ? 'Nước thánh đã dùng' : 'Nước thánh còn nguyên');
  if (m.role === 'hex') f.push(m.hexed ? 'Lời nguyền đã dùng' : 'Lời nguyền còn nguyên');
  return f.map(x => `<p class="mate">${x}</p>`).join('');
};

/* Lựa chọn đang chọn dở trên máy này, xoá khi sang pha mới. */
let sel = [], healSel = false, hexSel = false, flip = false, key = '';

const OPT = [['talk', 'Phút thảo luận', [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [7, '7']]], ['vote', 'Bỏ phiếu', [['open', 'Công khai'], ['secret', 'Kín']]], ['reveal', 'Khi có người chết', [[true, 'Lật vai'], [false, 'Giữ kín vai']]], ['calm', 'Đêm đầu tiên', [[false, 'Sói cắn ngay'], [true, 'Sói chưa cắn']]], ['whisper', 'Chat kín của bầy Sói, cặp đôi, chị em', [['night', 'Chỉ ban đêm'], ['always', 'Cả ngày lẫn đêm']]]];
let base = location.origin;
const link = () => `${base}/#${S.code}`;

const WHY = { love: ', đi theo người yêu', left: ', bỏ ván giữa chừng', rust: ', trúng kiếm rỉ của Hiệp sĩ', goat: ', bị xử thay vì phiếu hoà', holy: ', trúng nước thánh của Thầy tu', vain: ', vẩy nước thánh nhầm người', grudge: ', bị Kẻ thù dai kéo theo' }; // lý do chết cần nói thêm
const VIEW = {
  lobby() {
    const h = S.me.host, r = S.roles, n = S.ps.length, w = PACK.reduce((a, k) => a + (r[k] || 0), 0), sp = Object.values(r).reduce((a, b) => a + b, 0), v = n - sp, solo = (r.fool || 0) + (r.piper || 0), mn = r.minion || 0, good = Math.max(0, n - w - mn - solo);
    const bad = n < 5 ? `Cần thêm ${5 - n} người` : v < 0 ? `Thừa ${-v} vai, bớt vai hoặc thêm người` : w * 2 >= n ? 'Nhiều Sói quá, bớt Sói đi' : '';
    const card = (k, tag, attr, foot) => `<${tag} class="r${r[k] || k === 'vil' ? '' : ' off'}" ${attr}>${mask(k)}<b>${R[k].n}</b><small>${R[k].d}</small>${foot ? (tag === 'button' ? `<i>${foot}</i>` : foot) : ''}</${tag}>`;
    const one = k => k === 'wolf' ? card('wolf', 'div', '', h ? `<div class="st"><button data-a="wolf" data-v="-1" aria-label="Bớt Sói">−</button><output>${r.wolf}</output><button data-a="wolf" data-v="1" aria-label="Thêm Sói">+</button></div>` : `<i>${r.wolf} người</i>`)
      : k === 'vil' ? card('vil', 'div', '', `<i>${v > 0 ? v + ' người, tự lấp chỗ còn lại' : 'Không còn chỗ'}</i>`)
      : h ? card(k, 'button', `data-a="role" data-v="${k}" aria-pressed="${!!r[k]}"`, r[k] ? 'Có trong ván' : 'Thêm vào ván') : card(k, 'div', '', `<i>${r[k] || 1} người</i>`);
    const I = roomInfo(), boss = S.ps.find(p => p.host);
    const info = `<div class="info"><div><h2>${E(I.name || 'Phòng của ' + (boss?.name ?? 'cả làng'))}</h2>${I.note ? `<p>${E(I.note)}</p>` : ''}<p class="note">Tối đa ${I.max} người · ${I.lock ? 'Đang khoá, không nhận người mới' : 'Đang nhận người mới'}</p></div>${h ? btn('info', 'Sửa thông tin phòng', 'sm') : ''}</div>`;
    // Người không phải chủ phòng chỉ thấy những vai có trong ván, nên kiểu xếp "Đang dùng" không có nghĩa với họ
    const hide = h ? [] : ['on'], mode = how('sortRole', hide), keys = sortRoles(['wolf', ...BASE, 'vil', ...EXTRA].filter(k => h || k === 'vil' || r[k]), mode, k => k === 'vil' ? v > 0 : r[k] > 0);
    return `${info}<div class="code"><div><p>Mã phòng</p><strong>${S.code}</strong><p class="note">Bạn bè mở <b>${E(base.replace(/^https?:\/\//, ''))}</b> rồi nhập mã, hoặc quét hình bên cạnh.</p><div class="acts">${btn('copy', 'Sao chép link mời', 'sm')}${navigator.share ? btn('share', 'Chia sẻ', 'sm') : ''}</div></div><div id="qr" role="img" aria-label="Mã QR vào phòng">${qr()}</div></div>
    <div class="hd"><h2>${n}/${I.max} người trong làng</h2>${h ? btn('bot', 'Thêm người máy', 'sm', n >= I.max ? 'disabled' : '') : ''}</div>
    ${village(S.ps, { sub: p => [p.host ? 'chủ phòng' : p.bot ? 'người máy' : p.on ? (p.id === S.me.id ? 'bạn' : '') : 'mất mạng', p.games ? `thắng ${p.wins}/${p.games}` : ''].filter(Boolean).join(', '), x: p => h && p.id !== S.me.id ? `<button class="x" data-a="who" data-v="${p.id}" aria-label="Tuỳ chọn cho ${E(p.name)}">⋯</button>` : '' })}
    <div class="hd"><h2>Vai trong ván</h2>${h && !S.auto ? btn('auto', 'Xếp theo số người', 'sm') : ''}</div>
    ${n >= 5 && v >= 0 ? `<div class="team"><div style="flex:${w + mn};background:var(--red);color:#fff8e6">${w} Sói${mn ? ' + Tay sai' : ''}</div><div style="flex:${good};background:#f8ecce;color:#17130d">${good} phe làng</div>${solo ? `<div style="flex:${solo};background:#f0913f;color:#17130d">${solo > 1 ? '2 đi riêng' : r.fool ? '1 Hề' : '1 Thổi sáo'}</div>` : ''}</div>` : ''}
    ${sortBar('sortRole', hide)}
    <div id="roles">${grouped(keys, roleGroups(mode), one)}</div>
    <div class="hd"><h2>Cách chơi</h2></div>
    <div id="opts">${OPT.map(([k, t, vs]) => `<div><h3>${t}</h3><div class="seg">${vs.filter(([x]) => h || S.opt[k] === x).map(([x, l]) => `<button data-a="opt" data-k="${k}" data-v='${JSON.stringify(x)}' aria-pressed="${S.opt[k] === x}" ${h ? '' : 'disabled'}>${l}</button>`).join('')}</div></div>`).join('')}</div>
    ${ft(h ? btn('start', bad || 'Bắt đầu ván', 'go', bad ? 'disabled' : '') : `<p class="note" style="flex:1">Chờ ${nm(S.ps.find(p => p.host)?.id)} bắt đầu ván.</p>`)}`;
  },
  deal() {
    if (S.me.spec) return wait('Ván đang chơi', 'Bạn sẽ được chia vai ở ván sau. Trong lúc chờ, bạn xem được những gì cả làng thấy.');
    const mine = P(S.me.id).ready, n = S.ps.filter(p => p.ready).length;
    if (!flip) return `<div class="cover" style="${roof(S.me.id)}">${house(S.me.id)}<h2>${E(S.me.name)}</h2><p>Che màn hình lại rồi lật thẻ.</p></div>${ft(btn('flip', 'Lật thẻ vai'))}`;
    return roleCard(S.me.role) + ft(mine ? `<p class="note" style="flex:1">Đã có ${n}/${S.ps.filter(p => p.alive).length} người sẵn sàng.</p>` : btn('ready', 'Đã nhớ vai'), btn('flip', 'Úp thẻ', ''));
  },
  night() {
    const a = S.act; if (!a) return village(S.ps, { sub: tag });
    if (a.res) { // kết quả của Thám tử (duo), của Cô bé ti hí (none, pair), của Cáo (ids) hoặc của Tiên tri (id)
      const r = a.res, [h, x] = r.duo ? [`${nm(r.duo[0])} và ${nm(r.duo[1])} ${r.same ? 'cùng phía' : 'khác phía'}`, 'Bầy Sói là một phía, mọi người còn lại là phía kia. '] : r.none ? ['Bầy Sói không rời hang', 'Đêm nay bạn không thấy gì. '] : r.pair ? [`${nm(r.pair[0])} hoặc ${nm(r.pair[1])}`, 'Đúng một trong hai người này là Sói. '] : r.ids ? [`${r.wolf ? 'Có Sói' : 'Không có Sói'} trong nhóm ${list(r.ids.map(nm))}`, r.wolf ? '' : 'Bạn mất khứu giác từ đêm nay. '] : [`${nm(r.id)} ${r.wolf ? 'là Ma sói' : 'không phải Ma sói'}`, ''];
      return wait(h, x + 'Chờ những người khác làm xong. Kết quả được ghi trong mục Vai của tôi.');
    }
    if (a.done) return wait('Đã ghi', S.wait ? `Đã có ${S.wait[0]}/${S.wait[1]} người làm xong.` : 'Chờ trời sáng.');
    if (a.job === 'girl') return `<div class="role">${mask('girl')}<div><h2>Cô bé ti hí</h2><p>Hé mắt thì biết hai cái tên mà đúng một người là Sói. Nhưng cứ bốn lần thì khoảng một lần bị bầy bắt gặp và bị cắn thay người khác.</p></div></div>${ft(btn('peek', 'Hé mắt nhìn trộm'), btn('sleep', 'Nhắm mắt ngủ', ''))}`;
    const al = living(), others = al.filter(p => p.id !== S.me.id), o = { a: 'pick', sel }; let p, h, t = 'Xác nhận', no = '', role = S.me.role;
    if (a.job === 'wolf') {
      p = (mates().replace(/<[^>]+>/g, '') || 'Bạn là con Sói duy nhất còn lại') + '. ' + (a.max > 1 ? 'Sói con vừa chết: đêm nay được cắn hai người.' : 'Chọn người để cắn.') + (a.hex != null ? ' Bạn còn lời nguyền: bật lên thì nạn nhân hoá Sói thay vì chết.' : '');
      h = village(al.filter(x => !isWolf(x)), { ...o, sub: x => a.marks[x.id] ? list(a.marks[x.id].map(E)) + ' chọn' : '' }); t = hexSel ? 'Nguyền' : 'Cắn'; no = btn('nobite', 'Không cắn ai', '') + (a.hex != null ? btn('hex', hexSel ? 'Đang bật lời nguyền' : 'Dùng lời nguyền', '', `aria-pressed="${hexSel}"`) : '');
    } else if (a.job === 'guard') { p = 'Chọn một nhà để canh đêm nay.'; h = village(al, { ...o, dis: x => x.id === a.last, sub: x => x.id === a.last ? 'đêm qua đã che' : x.id === S.me.id ? 'bạn' : '' }); t = 'Che nhà này'; } else if (a.job === 'seer') { p = 'Chọn một người để soi.'; h = village(others, o); t = 'Soi'; } else if (a.job === 'cupid') { p = 'Chọn hai người để ghép đôi, có thể chọn chính mình.'; h = village(al, { ...o, sub: x => x.id === S.me.id ? 'bạn' : '' }); t = 'Ghép đôi'; } else if (a.job === 'piper') { p = 'Chọn tối đa hai người để mê hoặc.'; h = village(others, { ...o, dis: x => x.charm, sub: x => x.charm ? 'đã bị mê hoặc' : '' }); t = 'Thổi sáo'; if (others.every(x => x.charm)) no = btn('nobite', 'Không còn ai để mê hoặc', ''); } else if (a.job === 'raven') { p = 'Chọn một nhà để đậu lên. Ngày mai người đó mang sẵn 2 phiếu xử.'; h = village(others, o); t = 'Đậu nhà này'; no = btn('nobite', 'Không đậu nhà ai', ''); } else if (a.job === 'fox') { const g = sel.length ? near(sel[0]).map(x => x.id) : []; p = 'Chọn một nhà. Bạn sẽ đánh hơi nhà đó cùng hai nhà sát bên.'; h = village(al, { ...o, sub: x => g.includes(x.id) ? 'cùng nhóm' : x.id === S.me.id ? 'bạn' : '' }); t = 'Đánh hơi'; } else if (a.job === 'wild') { p = 'Chọn một người làm hình mẫu. Người đó chết thì bạn hoá Sói.'; h = village(others, o); t = 'Chọn làm hình mẫu'; }
    else if (a.job === 'sleuth') { p = 'Chọn hai người để biết họ cùng phía hay khác phía.'; h = village(others, o); t = 'Điều tra'; }
    else if (a.job === 'priest') { p = 'Chọn một người để vẩy nước thánh. Chỉ dùng được một lần cả ván: trúng Sói thì Sói chết, trượt thì chính bạn chết.'; h = village(others, o); t = 'Vẩy nước thánh'; no = btn('nobite', 'Giữ lại nước thánh', ''); }
    else if (a.job === 'hush') { p = 'Chọn một người để yểm bùa câm cho ngày mai.'; h = village(others, { ...o, dis: x => x.id === a.last, sub: x => x.id === a.last ? 'đêm qua đã yểm' : '' }); t = 'Yểm bùa'; no = btn('nobite', 'Không yểm ai', ''); }
    else if (a.job === 'roam') { p = 'Chọn một nhà để ngủ nhờ đêm nay, hoặc ở nhà mình.'; h = village(others, o); t = 'Ngủ nhờ nhà này'; no = btn('nobite', 'Ở nhà mình', ''); } else if (a.job === 'witch') return this.witch();
    else {
      p = a.why === 'calm' ? 'Đêm đầu bầy Sói chưa cắn. Chạm một nhà bất kỳ để không ai nhìn ra vai của bạn.' : a.why === 'sick' ? 'Bầy vừa cắn phải Người bệnh nên đêm nay không cắn được ai. Chạm một nhà bất kỳ để che vai.'
        : S.ph === 'witch' ? 'Trong lúc chờ: bạn tin ai nhất? Lựa chọn này chỉ để che vai.' : 'Bạn ngờ ai là Sói nhất? Lựa chọn này chỉ để không ai nhìn ra vai của bạn.'; h = village(others, o);
    }
    return `<div class="role">${mask(role)}<div><h2>${roleName(S.me)}</h2><p>${p}</p></div></div>${h}${ft(btn('ok', t, 'go', (a.job === 'cupid' || (a.job === 'sleuth' && others.length > 1) ? sel.length === 2 : sel.length) ? '' : 'disabled'), no)}`;
  },
  witch() {
    const a = S.act; if (!a || a.job !== 'witch' || a.done) return this.night();
    const h = !a.heal ? '<div class="vial"><b>Bình cứu đã dùng</b></div>' : a.bites.length ? a.bites.map(x => `<div class="vial"><b>Sói cắn ${nm(x)}${x === S.me.id ? ' (bạn)' : ''}</b>${btn('heal', healSel === x ? 'Sẽ cứu' : 'Dùng bình cứu', 'sm', `data-v="${x}" aria-pressed="${healSel === x}"`)}</div>`).join('') : '<div class="vial"><b>Đêm nay Sói không cắn ai</b></div>';
    const k = a.poison ? `<div class="vial"><b>Bình độc: chọn một nhà nếu muốn dùng</b></div>${village(living().filter(p => p.id !== S.me.id), { a: 'pick', sel })}` : '<div class="vial"><b>Bình độc đã dùng</b></div>';
    return `<div class="role">${mask('witch')}<div><h2>Phù thủy</h2><p>Mỗi bình chỉ dùng được một lần cả ván.</p></div></div>${h}${k}${ft(btn('ok', healSel || sel.length ? 'Dùng thuốc đã chọn' : 'Không dùng bình nào'))}`;
  },
  news() {
    if (!S.dead.length) return village(S.ps, { sub: tag });
    return `<div class="cast big">${S.dead.map(o => { const p = P(o.id); return `<div>${p.role && S.opt.reveal ? mask(p.role) : `<div style="--roof:#7b776b">${house(p.id)}</div>`}<b>${E(p.name)}</b><small>${S.opt.reveal && p.role ? roleName(p) : 'vai được giữ kín'}${WHY[o.why] || ''}</small></div>`; }).join('')}</div>`;
  },
  hunt() {
    if (S.hunter !== S.me.id) return wait(`${nm(S.hunter)} đang ngắm`, 'Thợ săn được bắn một người trước khi rời làng.');
    return `<div class="role">${mask('hunter')}<div><h2>Bạn được bắn một phát</h2><p>Chọn một người đi cùng, hoặc hạ súng.</p></div></div>${village(living(), { a: 'pick', sel })}${ft(btn('shoot', 'Bắn', 'go', sel.length ? '' : 'disabled'), btn('hold', 'Không bắn', ''))}`;
  },
  talk() {
    const mine = P(S.me.id)?.ready, h = living().filter(p => !p.bot && p.on), n = h.filter(p => p.ready).length;
    return `${S.me.alive ? '' : `<p class="note">${S.me.spec ? 'Bạn đang xem, ván sau sẽ được chơi.' : 'Bạn đã chết. Bạn vẫn xem và trò chuyện với những người đã chết được.'}</p>`}${village(S.ps, { sub: p => tag(p) || (p.ready ? 'muốn bỏ phiếu' : '') })}${ft(S.me.alive ? btn('ready', mine ? `Đã xin bỏ phiếu sớm (${n}/${Math.floor(h.length / 2) + 1})` : `Bỏ phiếu sớm (${n}/${Math.floor(h.length / 2) + 1})`, mine ? '' : 'go') : '', S.me.host ? btn('more', 'Thêm 1 phút', '') : '')}`;
  },
  vote() {
    const n = living().filter(p => p.ready).length, c = S.ps.filter(p => S.cand.includes(p.id));
    if (!S.me.alive) return `<p>Đã có ${n}/${living().length} người bỏ phiếu.</p>${village(c)}`;
    return `<p>Chạm vào người bạn muốn xử, đổi ý được đến khi hết giờ. Đã có <b>${n}/${living().length}</b> người bỏ phiếu.</p>${village(c, { a: 'vote', sel: [S.mine], dis: p => p.id === S.me.id, sub: p => [p.id === S.me.id ? 'bạn' : S.mine === p.id ? 'phiếu của bạn' : p.shown ? R[p.role].n : '', S.curse === p.id ? 'quạ đậu: sẵn 2 phiếu' : ''].filter(Boolean).join(', ') })}${ft(btn('novote', 'Không xử ai', '', `aria-pressed="${S.mine === 0}"`))}`;
  },
  tally() {
    const mx = Math.max(1, ...S.row.map(r => r.n));
    return S.row.length ? `<div class="bars">${S.row.map(r => `<div class="${S.top.includes(r.id) ? 't' : ''}"><span>${r.id ? nm(r.id) : 'Không xử ai'}</span><i style="width:${r.n / mx * 100}%">${r.n}</i>${r.x || r.m || r.by?.length ? `<small>${[r.x ? 'gồm 2 phiếu của quạ' : '', r.m ? 'gồm 1 phiếu thêm của Thị trưởng' : '', r.by?.length ? list(r.by.map(nm)) : ''].filter(Boolean).join(' · ')}</small>` : ''}</div>`).join('')}</div>` : village(S.ps, { sub: tag });
  },
  plea() {
    const p = P(S.accused), v = living().filter(x => x.id !== p.id), n = v.filter(x => x.ready).length, my = S.me.id === p.id;
    return `<div class="cover" style="${roof(p.id)}">${house(p.id)}<h2>${my ? 'Bạn đang bị nghi' : E(p.name)}</h2><p>${my ? 'Hãy thuyết phục cả làng trước khi hết giờ.' : 'Đang biện hộ.'} Đã có ${n}/${v.length} người quyết định.</p></div>${my || !S.me.alive ? '' : ft(btn('yes', `Xử ${E(p.name)}`, 'go', `aria-pressed="${S.mine === true}"`), btn('no', `Tha ${E(p.name)}`, '', `aria-pressed="${S.mine === false}"`))}`;
  },
  end() {
    const mode = how('sortEnd'), team = p => isWolf(p) || p.role === 'minion' ? 0 : p.role === 'fool' || p.role === 'piper' ? 2 : 1;
    const ps = S.ps.filter(p => p.role).sort({ won: (a, b) => b.won - a.won, team: (a, b) => team(a) - team(b) || b.won - a.won, role: (a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role), name: (a, b) => vi(a.name, b.name) }[mode]);
    const score = S.round > 1 ? S.ps.filter(p => p.games).sort((a, b) => b.wins - a.wins || a.games - b.games || vi(a.name, b.name)) : [];
    const rank = i => { while (i && score[i - 1].wins === score[i].wins && score[i - 1].games === score[i].games) i--; return i + 1; }; // điểm bằng nhau thì đồng hạng
    return `${sortBar('sortEnd')}<div class="cast">${grouped(ps, mode === 'team' ? [team, TEAMS] : null, p => `<div class="${p.won ? '' : 'lost'}">${mask(p.role)}<b>${E(p.name)}</b><small>${roleName(p)}</small><small>${[p.won ? 'thắng' : '', p.alive ? '' : 'đã chết', p.charm ? 'bị mê hoặc' : ''].filter(Boolean).join(', ')}</small></div>`)}</div>
    ${score.length ? `<div class="hd"><h2>Bảng điểm của phòng</h2></div><ol class="score">${score.map((p, i) => `<li><i>${rank(i)}.</i><b>${E(p.name)}</b><span>${p.wins} thắng / ${p.games} ván</span></li>`).join('')}</ol>` : ''}
    <div class="hd"><h2>Chuyện đã xảy ra</h2></div><div class="log">${S.log.map(l => `<div><h3>${l.h}</h3><ul>${l.l.map(x => `<li>${E(x)}</li>`).join('')}</ul></div>`).join('')}</div>${ft(S.me.host ? btn('again', 'Chơi ván nữa') : `<p class="note" style="flex:1">Chờ chủ phòng mở ván mới.</p>`)}`;
  },
};
const tag = p => [p.id === S.me.id ? 'bạn' : '', p.alive || p.spec ? (p.shown ? R[p.role].n : '') : p.role ? roleName(p) : 'đã chết', p.spec ? 'đang xem' : '', p.charm && p.alive ? 'bị mê hoặc' : '', S.curse === p.id ? 'quạ đậu: sẵn 2 phiếu' : '', S.mute === p.id ? 'bị yểm bùa câm' : '', p.on ? '' : 'mất mạng'].filter(Boolean).join(', ');

let qrC = ['', '']; const qr = () => { if (qrC[0] !== link()) { try { const q = qrcode(0, 'M'); q.addData(link()); q.make(); qrC = [link(), q.createSvgTag({ scalable: true, margin: 0 })]; } catch { qrC = [link(), '']; } } return qrC[1]; };

/* ---------- Vẽ ---------- */
let html = '';
const draw = () => {
  if (!S) return; $('#hero').hidden = true; $('#room').hidden = false;
  const dark = S.night || ['lobby', 'deal'].includes(S.ph) || (S.ph === 'end' && S.win === 'wolf');
  document.body.className = dark ? 'night' : 'day'; $('meta[name=theme-color]').content = dark ? '#0e3a40' : '#f5b92e';
  $('#pt').textContent = { lobby: 'Phòng chờ', deal: 'Chia vai', end: 'Hết ván' }[S.ph] || (S.night ? 'Đêm ' : 'Ngày ') + S.day;
  $('#cap').textContent = S.ph === 'lobby' ? 'Gửi mã cho bạn bè, đủ 5 người là chơi được.' : S.say;
  $('#mb').hidden = !S.me.role; document.title = (S.info?.name ? S.info.name + ' · ' : '') + 'Ma Sói';
  const h = VIEW[S.ph]();
  if (h !== html) { // chỉ vẽ lại khi có gì đổi, và giữ nguyên nút đang được chọn
    const f = document.activeElement, id = f?.dataset?.a && $('#box').contains(f) ? `[data-a="${f.dataset.a}"]` + (f.dataset.v ? `[data-v='${f.dataset.v}']` : '') : ''; html = h; $('#box').innerHTML = h; if (id) $('#box').querySelector(id)?.focus({ preventScroll: true });
  }
  clock(); chat();
};
const clock = () => { const c = $('#clk'); if (!S || S.left == null) { c.textContent = ''; return; } const s = Math.max(0, Math.ceil((S.left - (Date.now() - gotAt)) / 1000)), t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (c.textContent !== t) { c.textContent = t; c.className = s <= 10 ? 'low' : ''; if (s && s <= 5) tone(1000, 980, 0, .07, .1, 'square'); } };
setInterval(clock, 250);

/* Kênh chat: [tên kênh, gợi ý trong ô nhập, nhãn trên tin nhắn]. Kênh kín chỉ thành viên của nhóm đọc được (xem hears() trong game.js). */
const CH = { day: ['Cả làng', 'Nhắn cả làng', ''], wolf: ['Hang Sói', 'Chỉ bầy Sói đọc được', 'Sói'], love: ['Cặp đôi', 'Chỉ người yêu của bạn đọc được', 'Đôi'], twin: ['Chị em', 'Chỉ chị em sinh đôi của bạn đọc được', 'Chị em'], dead: ['Bên kia sông', 'Người đã chết và Bà đồng đọc được', 'Hồn'] };
let seenMsg = 0, chatN = -1, chSel = null, wasNight = null;
const chat = () => {
  const chs = S.me.chs || (S.me.ch ? [S.me.ch] : []), last = S.chat.at(-1)?.i || 0, open = $('#chat').classList.contains('open') || innerWidth >= 1000;
  if (wasNight !== S.night) { wasNight = S.night; chSel = null; } // sang ngày hay sang đêm thì về kênh mặc định, để không nhắn nhầm kênh
  const ch = chSel = chs.includes(chSel) ? chSel : chs[0] ?? null;
  $('#ct').textContent = ch && ch !== 'day' ? CH[ch][0] : 'Trò chuyện';
  const i = $('#ci'); i.disabled = !ch; i.placeholder = ch ? CH[ch][1] : S.mute === S.me.id && !S.night ? 'Bạn bị yểm bùa câm hôm nay' : 'Đêm rồi, không ai nói được';
  const tabs = chs.length > 1 ? '<span>Gửi tới</span>' + chs.map(c => `<button type="button" data-a="chan" data-v="${c}" aria-pressed="${c === ch}">${CH[c][0]}</button>`).join('') : '', cs = $('#cs');
  if (cs.dataset.h !== tabs) { cs.dataset.h = tabs; cs.innerHTML = tabs; cs.hidden = !tabs; }
  if (last !== chatN || !S.chat.length) {
    const m = $('#msgs'), stick = m.scrollHeight - m.scrollTop - m.clientHeight < 60; chatN = last; m.replaceChildren(...(S.chat.length ? S.chat.map(x => { const p = document.createElement('p'), b = document.createElement('b'), t = CH[x.ch]?.[2]; b.textContent = x.name; p.className = x.ch; if (t) p.append(Object.assign(document.createElement('i'), { textContent: t })); p.append(b, x.text); return p; }) : [Object.assign(document.createElement('p'), { className: 'none', textContent: 'Chưa có tin nhắn nào.' })]));
    if (stick) m.scrollTop = 1e6;
  }
  if (open) seenMsg = last; const u = S.chat.filter(x => x.i > seenMsg && x.id !== S.me.id).length; $('#cb').innerHTML = 'Chat' + (u ? `<i>${u}</i>` : '');
};

let lastSid = -1;
const apply = o => {
  const k = o.ph + '/' + o.day + '/' + o.round + '/' + o.sid, fresh = k !== key, first = !S; S = o;
  if (fresh) {
    key = k; sel = o.act?.pick?.slice() || []; healSel = hexSel = false; if (o.ph !== 'deal' || first) flip = false; $('#dlg').open && $('#dl .card') && $('#dlg').close();
    if (!first) { window.scrollTo(0, 0); try { navigator.vibrate?.(o.ph === 'lobby' ? 0 : 90); } catch { /* không rung được */ } if (o.ph === 'night') howl(); else if (o.ph === 'news') drum(3); else if (['vote', 'plea', 'tally', 'hunt', 'deal'].includes(o.ph)) drum(1); else if (o.ph === 'end') { drum(5); if (o.win === 'wolf') howl(); } }
  }
  draw(); if (o.sid !== lastSid) { lastSid = o.sid; if (o.ph !== 'lobby') speak(o.say); }
};

/* ---------- Trang vào phòng ---------- */
const home = (msg, code) => {
  document.body.className = 'night'; $('#hero').hidden = false; $('#room').hidden = true; html = ''; key = ''; $('#dlg').open && $('#dlg').close(); toast('');
  $('#je').textContent = msg || ''; $('#je').hidden = !msg; $('#back').hidden = !last; if (last) $('#back').textContent = `Vào lại phòng ${last.code} (${last.name})`; $('#name').value ||= mem(localStorage, 'masoi.name') || '';
  const c = code || (location.hash.match(/^#(\d{5})$/) || [])[1]; if (c) $('#code').value = c; ($('#name').value ? $('#code') : $('#name')).focus({ preventScroll: true });
};
const go = async (a, q) => { try { const name = $('#name').value.normalize('NFC').replace(/\s+/g, ' ').trim(), len = [...name].length; if (!name) { $('#name').focus(); throw new Error('Bạn chưa nhập tên.'); } if (len > 20) { $('#name').focus(); throw new Error(`Tên dài tối đa 20 ký tự, tên này đang có ${len}.`); } enter(await post(a, { ...q, name }), name); } catch (e) { $('#je').textContent = e.message; $('#je').hidden = false; } };

/** own: hộp thoại tự có nút riêng (biểu mẫu), ẩn nút Đóng chung đi. */
const modal = (t, h, own) => { $('#dt').textContent = t; $('#dl').innerHTML = h; $('#dlg > .ft').hidden = !!own; const d = $('#dlg'); if (!d.open) d.showModal(); d.scrollTop = 0; };
const save = () => { mem(localStorage, 'masoi.set', set); A.menu(); };
const act = q => { const p = sel; send('act', { pick: p, heal: healSel || undefined, hex: hexSel || undefined, done: true, ...q }); };

const A = {
  create: () => go('create'), back() { me = last; last = null; mem(sessionStorage, 'masoi', me); history.replaceState(null, '', '#' + me.code); wake(); listen(); },
  start: () => send('start'), bot: () => send('bot'), auto: () => send('auto'), again: () => send('again'), more: () => send('more'), ready: () => send('ready'),
  who(v) { const p = P(+v); if (p) modal(p.name, (p.bot ? '' : btn('give', 'Trao quyền chủ phòng', '', `data-v="${v}"`)) + btn('kick2', 'Mời ra khỏi phòng', '', `data-v="${v}"`)); },
  kick2(v) { $('#dlg').close(); send('kick', { id: +v }); }, give(v) { $('#dlg').close(); send('host', { id: +v }); },
  hand() { modal('Trao quyền chủ phòng cho ai?', S.ps.filter(p => !p.bot && p.id !== S.me.id).map(p => btn('give', E(p.name) + (p.on ? '' : ' (mất mạng)'), '', `data-v="${p.id}"`)).join('')); },
  sort(v, b) { set[b.dataset.k] = v; mem(localStorage, 'masoi.set', set); if (b.closest('#dlg')) { A.rules(); $(`#dl [data-a="sort"][data-v="${v}"]`)?.focus(); } else draw(); },
  async share() { try { await navigator.share({ title: 'Ma Sói', text: `Vào phòng Ma Sói ${roomInfo().name || S.code} chơi cùng mình nhé`, url: link() }); } catch { /* người dùng đóng bảng chia sẻ */ } },
  wolf: v => send('role', { role: 'wolf', by: +v }), role: v => send('role', { role: v }), opt: (v, b) => send('opt', { key: b.dataset.k, value: JSON.parse(v) }),
  async copy(v, b) { let ok = false; try { await navigator.clipboard.writeText(link()); ok = true; } catch { const t = document.createElement('textarea'); t.value = link(); document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { /* trình duyệt chặn */ } t.remove(); } b.textContent = ok ? 'Đã sao chép' : link(); },
  flip() { flip = !flip; draw(); },
  pick(v) { v = +v; const mx = S.act?.max || 1; if (sel.includes(v)) sel = sel.filter(x => x !== v); else sel = [...sel, v].slice(-mx); draw(); if (S.act?.job === 'wolf') send('act', { pick: sel }); },
  heal(v) { healSel = healSel === +v ? false : +v; draw(); }, ok: () => act(), nobite() { sel = []; act(); },
  peek: () => send('act', { peek: true, done: true }), sleep: () => send('act', { peek: false, done: true }), hex() { hexSel = !hexSel; draw(); },
  shoot: () => send('shoot', { id: sel[0] }), hold: () => send('shoot', {}),
  vote: v => send('vote', { id: +v }), novote: () => send('vote', { id: 0 }), yes: () => send('judge', { yes: true }), no: () => send('judge', { yes: false }),
  info() { // chủ phòng sửa thông tin phòng
    const i = roomInfo(), n = S.ps.length;
    modal('Thông tin phòng', `<form class="form" id="inf"><p class="err" id="ie" role="alert" hidden></p>
      <label>Tên phòng<input name="name" lang="vi" spellcheck="false" value="${E(i.name)}" placeholder="Phòng của ${E(S.ps.find(p => p.host)?.name ?? '')}" autocomplete="off" enterkeyhint="done"></label>
      <label>Lời nhắn cho cả phòng<textarea name="note" lang="vi" rows="3" placeholder="Ví dụ: 9 giờ tối bắt đầu, nhớ bật loa">${E(i.note)}</textarea></label>
      <label>Số người tối đa<select name="max">${Array.from({ length: 16 }, (_, k) => k + 5).map(m => `<option${m === i.max ? ' selected' : ''}${m < n ? ' disabled' : ''}>${m}</option>`).join('')}</select></label>
      <label class="chk"><input type="checkbox" name="lock"${i.lock ? ' checked' : ''}><span>Khoá phòng: không nhận thêm người mới. Người đã ở trong phòng vẫn vào lại được.</span></label>
      <div class="ft"><button class="b go">Lưu</button><button class="b" type="button" data-a="shut">Huỷ</button></div></form>`, true);
  },
  mine() {
    const hist = [...(S.me.hist || [])].reverse(); // mới nhất ở trên
    modal('Vai của tôi', roleCard(S.me.role, S.me.turned) + (S.me.notes.length ? `<ul style="margin:0;padding-left:1.2em">${S.me.notes.map(n => `<li>${E(n)}.</li>`).join('')}</ul>` : '')
      + '<h3 class="grp">Lịch sử hành động của bạn</h3>' + (hist.length ? `<div class="log">${hist.map(l => `<div><h3>${l.h}</h3><ul>${l.l.map(x => `<li>${E(x)}.</li>`).join('')}</ul></div>`).join('')}</div>` : '<p class="note">Chưa có gì. Mỗi lựa chọn ban đêm và mỗi lá phiếu của bạn sẽ được ghi ở đây, chỉ mình bạn xem được.</p>')); },
  chan(v) { chSel = v; chat(); $('#ci').focus(); },
  chat() { const c = $('#chat'); c.classList.toggle('open'); if (c.classList.contains('open')) { $('#msgs').scrollTop = 1e6; if (!$('#ci').disabled) $('#ci').focus(); } chat(); },
  menu() {
    modal('Menu', btn('sound', set.sound ? 'Tắt tiếng trống và tiếng hú' : 'Bật tiếng trống và tiếng hú', '') + btn('voice', set.voice ? 'Tắt giọng đọc quản trò' : 'Đọc to lời quản trò', '', viV ? '' : 'disabled') + (viV ? '<p class="note">Ngồi chung một bàn thì chỉ cần một máy bật giọng đọc.</p>' : '<p class="note">Máy này không có giọng đọc tiếng Việt.</p>')
      + btn('rules', 'Luật các vai', '') + (S?.me.host && !['lobby', 'end'].includes(S.ph) ? btn('skip', 'Bỏ qua bước này, không chờ nữa', '') : '')
      + (S?.me.host ? btn('info', 'Thông tin phòng', '') : '') + (S?.me.host && S.ps.some(p => !p.bot && p.id !== S.me.id) ? btn('hand', 'Trao quyền chủ phòng', '') : '') + btn('quit', 'Rời phòng', ''));
  },
  sound() { set.sound = !set.sound; ctx(); save(); if (set.sound) drum(1); }, voice() { set.voice = !set.voice; save(); set.voice ? speak(S?.say || 'Đêm đã xuống.') : speechSynthesis.cancel(); },
  rules() {
    // Trong ván: theo bộ vai đã chia. Ở phòng chờ: theo bộ vai chủ phòng đang chọn.
    const r = S.roles, v = S.ps.length - Object.values(r).reduce((a, b) => a + b, 0), on = k => S.deck.length ? S.deck.includes(k) : k === 'vil' ? v > 0 : r[k] > 0, mode = how('sortRole');
    modal('Luật các vai', sortBar('sortRole') + grouped(sortRoles(ORDER, mode, on), roleGroups(mode), k => `<div class="role${on(k) ? '' : ' out'}">${mask(k)}<div><h2>${R[k].n}${on(k) ? '<small>trong ván này</small>' : ''}</h2><p>${R[k].d}</p></div></div>`) + '<p>Phe làng thắng khi hết Sói. Phe Sói thắng khi số Sói bằng hoặc hơn số người còn lại. Phiếu hoà thì bỏ phiếu lại một lần, vẫn hoà thì không ai bị xử, trừ khi ván có Kẻ thế thân. Người bị nhiều phiếu nhất được biện hộ, sau đó cả làng quyết định xử hay tha.</p><p>Bầy Sói, cặp đôi của Cupid và Chị em sinh đôi có kênh chat kín riêng, chỉ người trong nhóm đọc được. Người đã chết trò chuyện với nhau ở kênh Bên kia sông.</p><p>Bản mở rộng: “sát bên” là hai nhà còn sống đứng ngay trước và ngay sau trong hàng nhà; nhà đầu và nhà cuối cũng sát nhau. Chú hề và Kẻ thổi sáo không thuộc phe nào.</p>');
  },
  skip() { $('#dlg').close(); send('skip'); },
  quit() { modal('Rời phòng?', `<p>${S && !['lobby', 'end'].includes(S.ph) && S.me.alive ? 'Ván đang chơi: nhân vật của bạn sẽ bị loại.' : 'Bạn có thể vào lại bằng mã phòng.'}</p>` + btn('quit2', 'Rời phòng', '')); },
  async quit2() { await send('leave'); history.replaceState(null, '', location.pathname); leave(''); $('#code').value = ''; },
  shut: () => $('#dlg').close(),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); ctx(); if (b && !b.disabled) A[b.dataset.a](b.dataset.v, b); });
$('#join').addEventListener('submit', e => { e.preventDefault(); ctx(); const code = $('#code').value.replace(/\D/g, ''); if (code.length !== 5) { $('#je').textContent = 'Mã phòng gồm 5 chữ số.'; $('#je').hidden = false; $('#code').focus(); return; } go('join', { code }); });
document.addEventListener('submit', async e => { // biểu mẫu thông tin phòng nằm trong hộp thoại, được vẽ lại mỗi lần mở
  if (e.target.id !== 'inf') return; e.preventDefault(); const d = new FormData(e.target), f = e.target.elements;
  // Không dùng maxlength (chặn phím dấu của bộ gõ tiếng Việt khi chạm giới hạn): đếm ký tự ở đây và báo rõ thay vì lặng lẽ cắt bớt
  const tidy = k => d.get(k).normalize('NFC').replace(/\s+/g, ' ').trim(), name = tidy('name'), note = tidy('note');
  try {
    for (const [v, max, el, what] of [[name, 24, f.name, 'Tên phòng'], [note, 140, f.note, 'Lời nhắn']]) if ([...v].length > max) { el.focus(); throw new Error(`${what} dài tối đa ${max} ký tự, đang có ${[...v].length}.`); }
    await post('info', { name, note, max: +d.get('max'), lock: d.has('lock') }); $('#dlg').close();
  } catch (err) { $('#ie').textContent = err.message; $('#ie').hidden = false; $('#ie').scrollIntoView({ block: 'nearest' }); }
});
$('#cf').addEventListener('submit', e => { e.preventDefault(); const t = $('#ci').value.trim(); if (!t) return; $('#ci').value = ''; send('chat', { text: t, ch: chSel }); });
window.addEventListener('hashchange', () => { const c = (location.hash.match(/^#(\d{5})$/) || [])[1]; if (c && !me) $('#code').value = c; });

/* Mở bằng localhost thì link mời phải là địa chỉ wifi của máy này. */
if (/^(localhost|127\.|\[::1\])/.test(location.hostname)) fetch('/api/lan').then(r => r.json()).then(o => { if (o.lan) { base = `http://${o.lan}:${o.port}`; draw(); } }).catch(() => {});
const hash = (location.hash.match(/^#(\d{5})$/) || [])[1];
if (last && hash && last.code !== hash) last = null;
if (me && (!hash || hash === me.code)) listen(); else { me = null; home(); }
}
