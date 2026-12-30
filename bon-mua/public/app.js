/* Giao diện Bốn Mùa. Chỉ vẽ những gì máy chủ gửi về (xem view() trong game.js), không tự giữ luật chơi. */
{
const $ = s => document.querySelector(s);
const E = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const { SEASON } = ART;
const VER = 2; // phải bằng VER trong game.js; trang và máy chủ khác bản thì báo ngay thay vì vẽ sai

/* Tên và lời mô tả các lá chức năng (tên phải khớp KIND trong game.js). */
const KIND = {
  skip: { n: 'Nghỉ', d: 'Người kế tiếp mất lượt.' },
  rev: { n: 'Quay', d: 'Đảo chiều đánh. Bàn hai người thì bạn được đi tiếp. Nếu chủ phòng cho phép, Quay (mùa nào cũng được) còn đỡ được Rút 2: số lá phạt dội ngược về người vừa đánh.' },
  two: { n: 'Rút 2', d: 'Người kế tiếp rút 2 lá và mất lượt. Tuỳ chủ phòng chọn, họ đỡ được bằng một lá Rút 2 khác (số lá phạt dồn sang người sau) hoặc bằng một lá Quay (phạt dội ngược lại).' },
  gift: { n: 'Tặng', d: 'Chọn một lá khác trên tay và tặng cho một người tuỳ ý.' },
  wild: { n: 'Đổi mùa', d: 'Đánh lúc nào cũng được. Bạn chọn mùa tiếp theo.' },
  storm: { n: 'Bão', d: 'Đánh lúc nào cũng được. Bạn chọn mùa, mọi người khác rút 1 lá.' },
  swap: { n: 'Tráo bài', d: 'Đánh lúc nào cũng được. Bạn chọn mùa và đổi toàn bộ bài trên tay với một người.' },
};
/* Các lựa chọn của chủ phòng (phải khớp OPT trong game.js). */
const OPTS = [
  ['hand', 'Số lá chia đầu ván', [[5, '5'], [7, '7'], [9, '9']]],
  ['stack', 'Lá Rút 2', [[true, 'Được cộng dồn'], [false, 'Không cộng dồn']]],
  ['bounce', 'Lá Quay', [[true, 'Đỡ được Rút 2'], [false, 'Không đỡ được']]],
  ['until', 'Khi không có lá hợp', [[false, 'Rút 1 lá'], [true, 'Rút đến khi đánh được']]],
  ['call', 'Còn một lá', [[true, 'Phải báo'], [false, 'Không cần báo']]],
  ['time', 'Giờ mỗi lượt', [[15, '15 giây'], [30, '30 giây'], [45, '45 giây'], [60, '60 giây'], [0, 'Không giới hạn']]],
];
const SORT = [['season', 'Mùa'], ['num', 'Số'], ['got', 'Lúc rút']];
const cname = c => c.k === 'n' ? `${c.n} ${SEASON[c.s].n}` : c.s < 0 ? KIND[c.k].n : `${KIND[c.k].n} ${SEASON[c.s].n}`;

const mem = (box, k, v) => { try { if (v === undefined) return JSON.parse(box.getItem(k)); v === null ? box.removeItem(k) : box.setItem(k, JSON.stringify(v)); } catch { return null; } };
let last = mem(localStorage, 'bonmua.last'), me = mem(sessionStorage, 'bonmua'), set = { sound: true, sort: 'season', ...mem(localStorage, 'bonmua.set') };

/* ---------- Mạng ---------- */
let S = null, gotAt = 0, loop = 0, ctl = null, warn = '', broke = false;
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
      // Hẹn giờ 30 giây chỉ cắt đúng yêu cầu của lượt này và phải được gỡ cả khi lượt này hỏng, nếu không nó sẽ cắt nhầm yêu cầu sau.
      const c = ctl = new AbortController(), kill = setTimeout(() => c.abort(), 30000); let o;
      try { const r = await fetch(`/api/poll?code=${me.code}&token=${me.token}&v=${v}`, { signal: c.signal, cache: 'no-store' }); o = await r.json(); } finally { clearTimeout(kill); }
      if (my !== loop) return;
      if (o.gone) return leave(o.err || 'Bạn không còn ở trong phòng này.');
      if (o.err) throw 0;
      if (bad > 1) toast(''); bad = 0; v = o.v; gotAt = Date.now();
      if (o.ver !== VER) { // máy chủ bản mới hơn trang: tự tải lại một lần; máy chủ bản cũ hơn: nhắc khởi động lại máy chủ
        if (o.ver > VER && mem(sessionStorage, 'bonmua.rl') !== o.ver) { mem(sessionStorage, 'bonmua.rl', o.ver); return location.reload(); }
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

const enter = (o, name) => { me = { ...o, name }; mem(sessionStorage, 'bonmua', me); mem(localStorage, 'bonmua.last', me); mem(localStorage, 'bonmua.name', name); history.replaceState(null, '', '#' + o.code); S = null; wake(); listen(); };
const leave = msg => { loop++; ctl?.abort(); const code = me?.code; me = last = null; S = null; mem(sessionStorage, 'bonmua', null); mem(localStorage, 'bonmua.last', null); home(msg, code); };

/* ---------- Tiếng ---------- */
let ac;
const ctx = () => { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { /* không có âm thanh */ } return ac; };
const tone = (f0, f1, t, d, v, type = 'sine') => { if (!set.sound || !ac || ac.state !== 'running') return; const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + d); g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(v, s + Math.min(.03, d / 4)); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d + .05); };
const SFX = {
  play: () => tone(520, 360, 0, .09, .12, 'triangle'), draw: () => tone(250, 190, 0, .08, .08, 'triangle'), start: () => [392, 523].forEach((f, i) => tone(f, f, i * .1, .14, .12, 'triangle')),
  turn: () => { tone(660, 660, 0, .12, .13); tone(880, 880, .13, .2, .13); }, catch: () => tone(210, 80, 0, .4, .2, 'sawtooth'),
  end: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, i * .13, .24, .14)),
};

/* ---------- Mẩu giao diện dùng chung ---------- */
let base = location.origin;
const link = () => `${base}/#${S.code}`;
let qrC = ['', '']; const qr = () => { if (qrC[0] !== link()) { try { const q = qrcode(0, 'M'); q.addData(link()); q.make(); qrC = [link(), q.createSvgTag({ scalable: true, margin: 0 })]; } catch { qrC = [link(), '']; } } return qrC[1]; };
const btn = (a, label, cls = '', off, v) => `<button class="b ${cls}" data-a="${a}"${v === undefined ? '' : ` data-v="${v}"`}${off ? ' disabled' : ''}>${label}</button>`;
const ft = h => `<div class="ft">${h}</div>`;
const pic = (c, cls = '') => `<span class="cd ${cls}" role="img" aria-label="${cname(c)}">${ART.card(c)}</span>`;
const who = p => p.id === S.me.id ? 'Bạn' : E(p.name);
const outs = () => [S.opt.stack && 'Rút 2', S.opt.bounce && 'Quay'].filter(Boolean).join(' hoặc '); // những lá đỡ được phạt Rút 2 trong phòng này
const ORDER = ['n', 'skip', 'rev', 'two', 'gift', 'wild', 'storm', 'swap'];
/** Xếp bài trên tay: theo mùa (lá không mùa đứng cuối), theo số, hoặc giữ thứ tự lúc rút. */
const sortHand = h => {
  const kind = c => ORDER.indexOf(c.k) * 10 + (c.n || 0), ssn = c => c.s < 0 ? 9 : c.s;
  return set.sort === 'got' ? h : [...h].sort(set.sort === 'num' ? (a, b) => kind(a) - kind(b) || ssn(a) - ssn(b) : (a, b) => ssn(a) - ssn(b) || kind(a) - kind(b));
};
const invite = () => `<div class="code"><div><p>Mã phòng</p><strong>${S.code}</strong><p class="note">Bạn bè mở <b>${E(base.replace(/^https?:\/\//, ''))}</b> rồi nhập mã, hoặc quét hình bên cạnh.</p><div class="acts">${btn('copy', 'Sao chép link mời', 'sm')}${navigator.share ? btn('share', 'Chia sẻ', 'sm') : ''}</div></div><div id="qr" role="img" aria-label="Mã QR vào phòng">${qr()}</div></div>`;
const scores = () => S.round && S.ps.some(p => p.wins) ? `<div class="hd"><h2>Bảng điểm</h2><span class="note">sau ${S.round} ván</span></div><table class="sc"><thead><tr><th>Người chơi</th><th>Ván thắng</th><th>Điểm</th></tr></thead><tbody>${[...S.ps].sort((a, b) => b.pts - a.pts || b.wins - a.wins).map(p => `<tr><td>${E(p.name)}${p.id === S.me.id ? ' <small>bạn</small>' : ''}</td><td>${p.wins}</td><td>${p.pts}</td></tr>`).join('')}</tbody></table>` : '';

/* ---------- Các màn hình ---------- */
const VIEW = {
  lobby() {
    const host = S.me.host, n = S.ps.length;
    const person = p => `<li><span class="dot${p.on ? ' on' : ''}"></span><b>${E(p.name)}</b><small>${[p.id === S.me.id ? 'bạn' : '', p.host ? 'chủ phòng' : '', p.bot ? 'máy' : '', p.on ? '' : 'mất mạng'].filter(Boolean).join(', ')}</small>${host && p.id !== S.me.id ? `<button class="b sm" data-a="who" data-v="${p.id}" aria-label="Tuỳ chọn cho ${E(p.name)}">⋯</button>` : ''}</li>`;
    const opt = ([k, label, cs]) => `<div class="opt"><span>${label}</span><div class="seg" role="group" aria-label="${label}">${cs.map(([v, l]) => host ? `<button data-a="opt" data-k="${k}" data-v="${v}" aria-pressed="${S.opt[k] === v}">${l}</button>` : S.opt[k] === v ? `<b>${l}</b>` : '').join('')}</div></div>`;
    return `${invite()}
      <div class="hd"><h2>Người chơi</h2><span class="note">${n}/${S.max}</span></div><ul class="ppl">${S.ps.map(person).join('')}</ul>
      ${host && n < S.max ? `<div class="acts">${btn('bot', 'Thêm người máy', 'sm')}</div>` : ''}
      <div class="hd"><h2>Cách chơi</h2>${host ? '' : '<span class="note">chủ phòng chọn</span>'}</div><div class="opts">${OPTS.map(opt).join('')}</div>
      ${scores()}
      ${ft(host ? btn('start', n < S.min ? `Cần ít nhất ${S.min} người` : 'Bắt đầu ván', 'go', n < S.min) : '<p class="note">Chờ chủ phòng bắt đầu ván.</p>')}`;
  },

  play() {
    const m = S.me, my = S.turn === m.id, seats = S.ps.filter(p => !p.wait), n = seats.length, cur = seats.find(p => p.id === S.turn), ci = seats.indexOf(cur);
    const order = seats.map((_, j) => seats[(((ci + S.dir * j) % n) + n) % n]); // thứ tự đánh, kể từ người đang đến lượt
    const mi = seats.findIndex(p => p.id === m.id), meP = seats[mi], others = mi < 0 ? seats : [...seats.slice(mi + 1), ...seats.slice(0, mi)];
    const sc = SEASON[S.season], anyOk = m.hand.some(c => c.ok);
    const st = m.wait ? 'Bạn vào giữa ván nên ngồi xem. Ván sau bạn sẽ được chia bài.'
      : meP.risk ? 'Bạn còn một lá mà chưa báo. Bấm Báo ngay kẻo bị bắt!'
      : !my ? `Lượt của ${E(cur.name)}.`
      : S.pend ? (anyOk ? `Đến lượt bạn: đỡ bằng một lá ${outs()}, hoặc rút ${S.pend} lá.` : `Đến lượt bạn: bạn phải rút ${S.pend} lá.`)
      : m.drew !== null ? 'Lá vừa rút đánh được: chạm vào nó để đánh, hoặc giữ lại.'
      : anyOk ? 'Đến lượt bạn: chạm một lá đang nhô lên để đánh.' : 'Đến lượt bạn: không có lá nào hợp, hãy rút bài.';
    const tags = p => [p.id === S.turn ? 'đang đánh' : p.id === order[1].id ? 'kế tiếp' : '', p.risk ? 'quên báo!' : p.n === 1 && p.said ? 'đã báo' : '', p.on ? '' : 'mất mạng'].filter(Boolean).join(', ');
    const opp = p => `<div class="op${p.id === S.turn ? ' turn' : ''}${p.on ? '' : ' off'}"><b>${E(p.name)}</b><span class="cnt"><span class="cd xs">${ART.back}</span>${p.n} lá</span>${tags(p) ? `<small>${tags(p)}</small>` : ''}${p.risk && !m.wait ? btn('catch', 'Bắt quên báo!', 'sm hot', false, p.id) : ''}</div>`;
    const canCall = S.opt.call && meP && ((my && m.hand.length === 2 && !m.pre && anyOk) || meP.risk);
    const f = [];
    if (canCall) f.push(btn('call', m.hand.length === 1 ? 'Báo: còn một lá!' : 'Báo trước: sắp còn một lá', 'hot'));
    if (my && m.drew === null) f.push(btn('draw', S.pend ? `Rút ${S.pend} lá` : 'Rút bài', anyOk ? '' : 'go'));
    if (my && m.drew !== null) f.push(btn('pass', 'Giữ lại, bỏ lượt'));
    if (!f.length) f.push(`<p class="note">${m.wait ? 'Đang xem ván.' : m.pre ? 'Đã báo trước. Giờ đánh một lá.' : my ? 'Chạm một lá để đánh.' : `Chờ ${E(cur.name)} đánh.`}</p>`);
    return `<div class="ops">${others.map(opp).join('')}</div>
      <p class="ord"><span>Thứ tự đánh:</span> ${order.slice(0, 4).map((p, j) => j ? who(p) : `<b>${who(p)}</b>`).join(' → ')}${n > 4 ? ' → …' : ''}</p>
      <div class="mid" style="--sc:${sc.c}">
        <button class="cd pile" data-a="draw"${my && m.drew === null ? '' : ' disabled'} aria-label="Chồng rút, còn ${S.deck} lá">${ART.back}<span class="n">${S.deck}</span></button>
        <span class="cd top${pop ? ' pop' : ''}" role="img" aria-label="Lá trên bàn: ${cname(S.top)}">${ART.card(S.top)}</span>
        <div class="now"><span class="ssn">${ART.seasonIcon(S.season, '#fff')}Mùa ${sc.n}</span>${S.pend ? `<span class="pend">Phạt dồn: ${S.pend} lá</span>` : ''}</div>
      </div>
      <ul class="log">${S.log.slice(-2).map(l => `<li>${E(l.t)}</li>`).join('')}</ul>
      <div class="dock"><p id="st" class="${my || meP?.risk ? 'my' : ''}"><span>${st}</span><b id="clk"></b></p>
      ${m.wait ? '' : `<div class="hd"><h2>Bài của bạn <small>${m.hand.length} lá</small></h2><div class="seg sm" role="group" aria-label="Xếp bài"><span>Xếp</span>${SORT.map(([v, l]) => `<button data-a="sort" data-v="${v}" aria-pressed="${set.sort === v}">${l}</button>`).join('')}</div></div>
      <div class="hand${my ? ' my' : ''}" id="hand">${sortHand(m.hand).map(c => `<button class="cd${c.ok ? ' ok' : ''}${c.i === m.drew ? ' new' : ''}" data-a="card" data-v="${c.i}" aria-label="${cname(c)}${c.ok ? ', đánh được' : ''}">${ART.card(c)}</button>`).join('')}</div>`}
      ${ft(f.join(''))}</div>`;
  },

  end() {
    const r = S.res, i = r.win === S.me.id, w = i ? 'Bạn' : E(r.name);
    return `<div class="win"><h2>${r.short ? 'Ván dừng giữa chừng' : `${w} thắng ván ${S.round}!`}</h2><p>${r.short ? 'Không đủ người để chơi tiếp nên ván này không tính điểm.' : r.stale ? `Cả bàn kẹt bài, không ai đánh được nữa. ${w} có ít điểm trên tay nhất nên thắng, được ${r.pts} điểm.` : `${w} hết bài trước, được ${r.pts} điểm từ bài còn lại của mọi người.`}</p></div>
      <div class="hd"><h2>Bài còn lại</h2><span class="note">lá số tính đúng số, lá chức năng 10, Đổi mùa 15, Bão và Tráo bài 20</span></div>
      <ul class="left">${r.rows.map(x => `<li><div><b>${E(x.name)}</b><small>${x.hand.length ? `${x.hand.length} lá, ${x.val} điểm` : 'hết bài'}</small></div><div class="minis">${sortHand(x.hand).map(c => pic(c, 'xs')).join('')}</div></li>`).join('')}</ul>
      ${scores()}
      ${ft(S.me.host ? btn('start', 'Chơi ván nữa', 'go') + btn('lobby', 'Về phòng chờ') : '<p class="note">Chờ chủ phòng mở ván mới.</p>')}`;
  },
};

/* ---------- Vẽ ---------- */
let html = '', pop = false, evN = 0, wasMine = false, seenMsg = 0, msgN = -1, pk = null;
/** Bài trên tay xếp chồng mép lên nhau vừa đủ để nằm gọn một hàng; nhiều quá thì xuống hàng. */
const fit = () => { const h = $('#hand'); if (!h || !h.children.length) return; const n = h.children.length, cw = h.firstElementChild.offsetWidth, w = h.clientWidth - 2; let step = cw + 6; if (n > 1 && (n - 1) * step + cw > w) step = Math.max(30, (w - cw) / (n - 1)); h.style.setProperty('--ov', (step - cw).toFixed(1) + 'px'); };
const tick = () => { const c = $('#clk'); if (!c || !S) return; if (S.ph !== 'play' || S.left == null) { c.textContent = ''; return; } const s = Math.max(0, Math.ceil((S.left - (Date.now() - gotAt)) / 1000)); c.textContent = s + ' giây'; c.classList.toggle('hot', s <= 5); };
setInterval(tick, 250); addEventListener('resize', fit);
const chatOpen = () => $('#chat').classList.contains('open');
const draw = () => {
  if (!S) return; $('#hero').hidden = true; $('#room').hidden = false;
  const h = VIEW[S.ph](); if (h !== html) { html = h; $('#box').innerHTML = h; fit(); }
  $('#pt').innerHTML = `Bốn Mùa <small>Phòng ${S.code}${S.round ? ` · Ván ${S.round}` : ''}</small>`;
  const top = S.msgs.length ? S.msgs[S.msgs.length - 1].id : 0;
  if (top !== msgN) { msgN = top; const m = $('#msgs'); m.innerHTML = S.msgs.map(x => `<p${x.by === S.me.id ? ' class="me"' : ''}><b>${E(x.name)}</b>${E(x.t)}</p>`).join('') || '<p class="note">Chưa có tin nhắn nào.</p>'; m.scrollTop = m.scrollHeight; }
  if (chatOpen()) seenMsg = top;
  const un = S.msgs.filter(x => x.id > seenMsg && x.by !== S.me.id).length; $('#cb').textContent = un ? `Chat (${un})` : 'Chat';
  tick();
};
const apply = o => {
  const first = !S, ev = o.ev && o.ev.n !== evN ? o.ev : null, mine = o.ph === 'play' && o.turn === o.me.id;
  if (first || !S || S.ph !== o.ph) window.scrollTo(0, 0);
  S = o;
  if (first) { evN = o.ev?.n || 0; seenMsg = o.msgs.length ? o.msgs[o.msgs.length - 1].id : 0; } // vừa vào: không kêu, không tính tin cũ là tin mới
  else if (ev) {
    evN = ev.n; pop = ev.a === 'play'; SFX[ev.a]?.();
    if (ev.to === o.me.id && ev.by !== o.me.id) { const n = o.ps.find(p => p.id === ev.by)?.name || 'Có người'; toast(ev.a === 'catch' ? `${n} bắt bạn quên báo: bạn rút 2 lá.` : o.top?.k === 'swap' ? `${n} tráo bài với bạn.` : `${n} tặng bạn một lá.`); } // việc xảy ra với chính mình thì báo to hơn dòng nhật ký
  }
  if (!first && mine && !wasMine) { SFX.turn(); try { navigator.vibrate?.(80); } catch { /* không rung được */ } }
  wasMine = mine;
  if (pk && (!mine || !o.me.hand.some(c => c.i === pk.c.i && c.ok))) { pk = null; $('#dlg').close(); } // hết lượt trong lúc đang chọn (hết giờ chẳng hạn)
  draw(); pop = false;
};

/* ---------- Trang vào phòng ---------- */
const home = (msg, code) => {
  $('#hero').hidden = false; $('#room').hidden = true; html = ''; msgN = -1; $('#chat').classList.remove('open'); $('#dlg').open && $('#dlg').close(); toast('');
  $('#fan').innerHTML = [{ s: 0, k: 'n', n: 7 }, { s: 1, k: 'rev' }, { s: -1, k: 'wild' }, { s: 2, k: 'two' }, { s: 3, k: 'n', n: 3 }].map((c, i) => `<span class="cd" style="--i:${i - 2}">${ART.card(c)}</span>`).join('');
  $('#je').textContent = msg || ''; $('#je').hidden = !msg; $('#back').hidden = !last; if (last) $('#back').textContent = `Vào lại phòng ${last.code} (${last.name})`; $('#name').value ||= mem(localStorage, 'bonmua.name') || '';
  const c = code || (location.hash.match(/^#(\d{5})$/) || [])[1]; if (c) $('#code').value = c; ($('#name').value ? $('#code') : $('#name')).focus({ preventScroll: true });
};
const go = async (a, q) => { try { const name = $('#name').value.normalize('NFC').replace(/\s+/g, ' ').trim(), len = [...name].length; if (!name) { $('#name').focus(); throw new Error('Bạn chưa nhập tên.'); } if (len > 20) { $('#name').focus(); throw new Error(`Tên dài tối đa 20 ký tự, tên này đang có ${len}.`); } enter(await post(a, { ...q, name }), name); } catch (e) { $('#je').textContent = e.message; $('#je').hidden = false; } };

/** own: hộp thoại tự có nút riêng, ẩn nút Đóng chung đi. */
const modal = (t, h, own) => { $('#dt').textContent = t; $('#dl').innerHTML = h; $('#dlg > .ft').hidden = !!own; const d = $('#dlg'); if (!d.open) d.showModal(); d.scrollTop = 0; };
$('#dlg').addEventListener('close', () => { pk = null; });
const save = () => mem(localStorage, 'bonmua.set', set);

/* ---------- Chọn mùa, chọn người, chọn lá tặng ---------- */
const rivals = () => S.ps.filter(p => !p.wait && p.id !== S.me.id);
const pickDone = () => (!pk.need.season || pk.season !== null) && (!pk.need.target || pk.target !== null) && (!pk.need.give || pk.give !== null);
const pickGo = () => {
  if (!pickDone()) return drawPick();
  const q = { card: pk.c.i }; if (pk.need.season) q.season = pk.season; if (pk.need.target) q.target = pk.target; if (pk.need.give) q.give = pk.give;
  pk = null; if ($('#dlg').open) $('#dlg').close(); send('play', q);
};
const drawPick = () => {
  const c = pk.c, rest = S.me.hand.filter(x => x.i !== c.i), cnt = SEASON.map((_, s) => rest.filter(x => x.s === s && x.i !== pk.give).length);
  let h = `<div class="pkc">${pic(c)}<p>${KIND[c.k].d}</p></div>`;
  if (pk.need.give) h += `<h3>Tặng lá nào?</h3><div class="pkh">${sortHand(rest).map(x => `<button class="cd${pk.give === x.i ? ' sel' : ''}" data-a="pkGive" data-v="${x.i}" aria-pressed="${pk.give === x.i}" aria-label="${cname(x)}">${ART.card(x)}</button>`).join('')}</div>`;
  if (pk.need.target) h += `<h3>${c.k === 'gift' ? 'Tặng cho ai?' : 'Tráo bài với ai?'}</h3><div class="pkp">${rivals().map(p => `<button class="b" data-a="pkTarget" data-v="${p.id}" aria-pressed="${pk.target === p.id}">${E(p.name)}<small>${p.n} lá</small></button>`).join('')}</div>`;
  if (pk.need.season) h += `<h3>Chọn mùa tiếp theo</h3><div class="pks">${SEASON.map((s, i) => `<button class="b" style="--sc:${s.c}" data-a="pkSeason" data-v="${i}" aria-pressed="${pk.season === i}">${ART.seasonIcon(i, '#fff')}${s.n}${c.k === 'swap' ? '' : `<small>${cnt[i]} lá trên tay</small>`}</button>`).join('')}</div>`;
  modal(`Đánh lá ${cname(c)}`, h + ft(btn('shut', 'Thôi, chọn lá khác')), true);
};

/* ---------- Bấm nút ---------- */
const A = {
  create: () => go('create'),
  back() { if (!last) return; me = last; mem(sessionStorage, 'bonmua', me); history.replaceState(null, '', '#' + me.code); S = null; wake(); listen(); },
  start: () => send('start'), bot: () => send('bot'), lobby: () => send('lobby'),
  opt: (v, b) => send('opt', { k: b.dataset.k, v: JSON.parse(v) }),
  who(id) { const p = S.ps.find(x => x.id === +id); if (!p) return; modal(p.name, `<div class="menu">${p.bot ? '' : btn('host', 'Trao quyền chủ phòng', '', false, p.id)}${btn('kick', p.bot ? 'Bỏ người máy này' : 'Mời ra khỏi phòng', '', false, p.id)}</div>`); },
  host(id) { $('#dlg').close(); send('host', { id: +id }); }, kick(id) { $('#dlg').close(); send('kick', { id: +id }); },
  draw: () => send('draw'), pass: () => send('pass'), call: () => send('call'), catch: id => send('catch', { id: +id }),
  card(i) {
    const m = S.me, c = m.hand.find(x => x.i === +i); if (!c || S.ph !== 'play') return;
    if (S.turn !== m.id) return toast('Chưa đến lượt bạn.');
    if (!c.ok) return toast(m.drew !== null ? 'Sau khi rút, bạn chỉ được đánh đúng lá vừa rút.' : S.pend ? `Bạn phải đỡ bằng một lá ${outs()}, hoặc rút ${S.pend} lá.` : `Lá này không hợp. Cần lá mùa ${SEASON[S.season].n}${S.top.k === 'n' ? `, lá số ${S.top.n}` : S.top.s >= 0 ? `, lá ${KIND[S.top.k].n}` : ''} hoặc lá không mùa.`);
    const rest = m.hand.filter(x => x.i !== c.i), need = rest.length ? { season: c.s < 0, target: c.k === 'swap' || c.k === 'gift', give: c.k === 'gift' } : {}; // lá cuối cùng thì không cần chọn gì
    if (!need.season && !need.target) return send('play', { card: c.i });
    const r = rivals(); pk = { c, need, season: null, target: r.length === 1 ? r[0].id : null, give: need.give && rest.length === 1 ? rest[0].i : null }; pickGo();
  },
  pkGive(v) { pk.give = +v; pickGo(); }, pkTarget(v) { pk.target = +v; pickGo(); }, pkSeason(v) { pk.season = +v; pickGo(); },
  sort(v) { set.sort = v; save(); draw(); },
  chat() { const c = $('#chat'); c.classList.toggle('open'); if (chatOpen()) { draw(); const m = $('#msgs'); m.scrollTop = m.scrollHeight; if (matchMedia('(hover:hover)').matches) $('#ci').focus(); } },
  menu() { modal('Menu', `<div class="menu">${btn('rules', 'Luật chơi')}${S.ph !== 'lobby' ? btn('invite', 'Mời thêm bạn') : ''}${S.ph === 'play' ? btn('logs', 'Nhật ký ván này') : ''}${btn('sound', `Âm thanh: ${set.sound ? 'đang bật' : 'đang tắt'}`)}${S.me.host && S.ph === 'play' ? btn('stop', 'Dừng ván, về phòng chờ') : ''}${btn('quit', 'Rời phòng')}</div>`); },
  sound() { set.sound = !set.sound; save(); ctx(); A.menu(); if (set.sound) SFX.turn(); },
  invite: () => modal('Mời thêm bạn', invite() + '<p class="note">Người vào giữa ván sẽ ngồi xem và được chia bài từ ván sau.</p>'),
  logs: () => modal('Nhật ký ván này', `<ul class="log all">${S.log.map(l => `<li>${E(l.t)}</li>`).join('')}</ul>`),
  rules() {
    const ex = k => ({ s: ['wild', 'storm', 'swap'].includes(k) ? -1 : ORDER.indexOf(k) % 4, k });
    modal('Luật chơi', `<p>Mỗi người được chia ${S.opt.hand} lá. Đến lượt, bạn đánh một lá <b>trùng mùa</b> với mùa đang đánh, hoặc <b>trùng số</b> (trùng loại, với lá chức năng) với lá trên bàn. Lá không mùa đánh lúc nào cũng được.</p>
      <p>Không có lá hợp thì rút bài${S.opt.until ? ' cho đến khi rút được lá đánh được' : ''}. Lá vừa rút mà hợp thì bạn được đánh ngay hoặc giữ lại. ${S.opt.time ? `Mỗi lượt có ${S.opt.time} giây, hết giờ máy tự rút giúp bạn.` : ''}</p>
      ${S.opt.call ? '<p>Khi chỉ còn <b>một lá</b>, bạn phải bấm <b>Báo</b>. Quên báo mà bị người khác bấm <b>Bắt</b> trước khi người kế tiếp đánh thì bạn rút 2 lá. Báo trước khi đánh lá áp chót cũng được.</p>' : ''}
      <p>Ai <b>hết bài trước</b> thì thắng ván và nhận điểm bằng tổng bài còn lại của mọi người: lá số tính đúng số, lá chức năng 10 điểm, Đổi mùa 15, Bão và Tráo bài 20.</p>
      <h3>Bốn mùa</h3><div class="ssns">${SEASON.map((s, i) => `<span style="--sc:${s.c}">${ART.seasonIcon(i, '#fff')}${s.n}</span>`).join('')}</div>
      <p class="note">Bộ bài có 100 lá. Mỗi mùa 23 lá: số 1 đến 8 (mỗi số hai lá), hai lá Nghỉ, hai lá Quay, hai lá Rút 2 và một lá Tặng. Thêm 8 lá không mùa: bốn Đổi mùa, hai Bão, hai Tráo bài.</p>
      <h3>Lá chức năng</h3>${Object.keys(KIND).map(k => `<div class="rule">${pic(ex(k))}<div><b>${KIND[k].n}</b><p>${KIND[k].d}</p></div></div>`).join('')}`);
  },
  stop: () => modal('Dừng ván?', `<p>Ván đang chơi sẽ bị huỷ, không ai được điểm. Cả phòng về phòng chờ.</p>${ft(btn('stop2', 'Dừng ván', 'go') + btn('shut', 'Chơi tiếp'))}`, true),
  stop2() { $('#dlg').close(); send('lobby'); },
  quit: () => modal('Rời phòng?', `<p>${S && S.ph === 'play' && !S.me.wait ? 'Ván đang chơi: bài của bạn sẽ trả về chồng rút.' : 'Bạn có thể vào lại bằng mã phòng.'}</p>${ft(btn('quit2', 'Rời phòng', 'go') + btn('shut', 'Ở lại'))}`, true),
  async quit2() { await send('leave'); history.replaceState(null, '', location.pathname); leave(''); $('#code').value = ''; },
  copy: async () => { try { await navigator.clipboard.writeText(link()); toast('Đã sao chép link mời.'); } catch { toast('Không sao chép được. Link mời: ' + link(), true); } },
  share: () => { navigator.share({ title: 'Bốn Mùa', text: `Vào phòng ${S.code} chơi Bốn Mùa nhé`, url: link() }).catch(() => {}); },
  shut: () => $('#dlg').close(),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); ctx(); if (b && !b.disabled) A[b.dataset.a](b.dataset.v, b); });
$('#join').addEventListener('submit', e => { e.preventDefault(); ctx(); const code = $('#code').value.replace(/\D/g, ''); if (code.length !== 5) { $('#je').textContent = 'Mã phòng gồm 5 chữ số.'; $('#je').hidden = false; $('#code').focus(); return; } go('join', { code }); });
$('#cf').addEventListener('submit', e => { e.preventDefault(); const t = $('#ci').value.trim(); if (!t) return; $('#ci').value = ''; send('chat', { text: t }); });
window.addEventListener('hashchange', () => { const c = (location.hash.match(/^#(\d{5})$/) || [])[1]; if (c && !me) $('#code').value = c; });

/* Mở bằng localhost thì link mời phải là địa chỉ wifi của máy này. */
if (/^(localhost|127\.|\[::1\])/.test(location.hostname)) fetch('/api/lan').then(r => r.json()).then(o => { if (o.lan) { base = `http://${o.lan}:${o.port}`; html = ''; draw(); } }).catch(() => {});
const hash = (location.hash.match(/^#(\d{5})$/) || [])[1];
if (last && hash && last.code !== hash) last = null;
if (me && (!hash || hash === me.code)) listen(); else { me = null; home(); }
}
