'use strict';
/*
 * Luật và máy trạng thái của một phòng Ma Sói.
 * Mọi vai và mọi lựa chọn bí mật chỉ nằm ở đây (phía máy chủ).
 * Mỗi người chơi chỉ nhận được phần mình được phép biết, qua hàm view().
 */
const crypto = require('crypto');

const SPEED = Number(process.env.MASOI_SPEED) || 1; // dùng khi chạy thử: 100 = nhanh gấp 100 lần
const TIME = { deal: 45, night: 50, witch: 30, news: 10, hunt: 30, vote: 45, tally: 8, plea: 40 }; // giây
const MIN = 5, MAX = 20;
const VER = 4; // tăng cùng lúc với VER trong public/app.js mỗi khi dữ liệu gửi cho trình duyệt đổi dạng, hoặc khi sửa lỗi ở trang mà các trang đang mở cần tự tải lại
const BASE = ['seer', 'guard', 'witch', 'hunter', 'cupid', 'half', 'elder', 'prince', 'sick', 'fool', 'cub', 'alpha'];
const EXTRA = ['girl', 'fox', 'bear', 'knight', 'raven', 'goat', 'wild', 'minion', 'piper', 'sleuth', 'priest', 'medium', 'mayor', 'hush', 'twin', 'roam', 'grudge', 'hex']; // bản mở rộng: chủ phòng tự bật, bộ vai gợi ý không dùng tới
const SPECIAL = [...BASE, ...EXTRA];
const PACK = ['wolf', 'cub', 'alpha', 'hex']; // thuộc bầy Sói ngay từ đầu ván
const NAME = {
  wolf: 'Ma sói', cub: 'Sói con', alpha: 'Sói đầu đàn', seer: 'Tiên tri', guard: 'Bảo vệ', witch: 'Phù thủy', hunter: 'Thợ săn',
  cupid: 'Cupid', half: 'Bán sói', elder: 'Già làng', prince: 'Hoàng tử', sick: 'Người bệnh', fool: 'Chú hề', vil: 'Dân làng',
  girl: 'Cô bé ti hí', fox: 'Cáo', bear: 'Người dắt gấu', knight: 'Hiệp sĩ', raven: 'Con quạ', goat: 'Kẻ thế thân', wild: 'Đứa trẻ hoang', minion: 'Tay sai', piper: 'Kẻ thổi sáo',
  sleuth: 'Thám tử', priest: 'Thầy tu', medium: 'Bà đồng', mayor: 'Thị trưởng', hush: 'Thầy bùa', twin: 'Chị em sinh đôi', roam: 'Kẻ lang thang', grudge: 'Kẻ thù dai', hex: 'Sói nguyền',
};
const BOTS = ['Tí', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

const rnd = n => crypto.randomInt(n);
const pickOne = a => a[rnd(a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' và ' + a[a.length - 1];
const now = () => Date.now();
const clean = (s, n) => String(s ?? '').normalize('NFC').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, n); // chữ người chơi gõ vào

/** Bộ vai gợi ý theo số người. Số dân làng là phần còn lại. */
function preset(n) {
  const from = { seer: 5, guard: 5, witch: 7, hunter: 8, half: 9, cupid: 10, fool: 11, elder: 12, cub: 13, prince: 15, alpha: 16, sick: 17 };
  const r = { wolf: n < 7 ? 1 : n < 11 ? 2 : n < 15 ? 3 : n < 19 ? 4 : 5 };
  for (const k of SPECIAL) r[k] = n >= from[k] ? 1 : 0;
  r.wolf -= r.cub + r.alpha; // Sói con và Sói đầu đàn thế chỗ Ma sói thường
  return r;
}

class Oops extends Error {} // lỗi báo thẳng cho người chơi

class Room {
  constructor(code) {
    Object.assign(this, {
      code, ps: [], nextId: 1, v: 1, waiters: new Set(), chat: [], chatId: 1, touched: now(),
      opt: { talk: 4, vote: 'open', reveal: true, calm: false, whisper: 'night' }, auto: true, roles: preset(MIN),
      info: { name: '', note: '', max: MAX, lock: false }, // thông tin phòng do chủ phòng đặt
      ph: 'lobby', d: {}, until: 0, timer: null, say: '', sid: 0, bots: [], round: 0,
    });
    this.reset();
  }
  reset() { Object.assign(this, { day: 0, night: false, love: null, lastGuard: null, heal: true, poison: true, rage: false, ill: 0, paired: false, curse: null, growl: false, rust: null, mute: null, lastHush: null, hexed: false, n: null, hunters: [], log: [], deck: [] }); }

  /* ---------- Người chơi ---------- */
  get(id) { return this.ps.find(p => p.id === id); }
  byToken(t) { return this.ps.find(p => p.token && p.token === t); }
  nm(id) { return this.get(id).name; }
  /** Thuộc bầy Sói: Sói từ đầu ván, hoặc người đã hoá Sói (Bán sói bị cắn, Đứa trẻ hoang mất hình mẫu, nạn nhân của Sói nguyền). */
  isWolf(p) { return PACK.includes(p.role) || !!p.turned; }
  /** Thắng cùng phe Sói: bầy Sói và Tay sai. Tay sai không đi cắn và không tính là Sói khi đếm quân số. */
  evil(p) { return this.isWolf(p) || p.role === 'minion'; }
  /** Hai nhà sát bên p: người còn sống đứng ngay trước và ngay sau p trong hàng nhà; nhà đầu và nhà cuối cũng sát nhau. */
  near(p) { const a = this.alive(), i = a.indexOf(p), n = a.length; return i < 0 || n < 2 ? [] : [...new Set([a[(i + n - 1) % n], a[(i + 1) % n]])]; }
  /** Con Sói còn sống đứng gần p nhất về phía sau trong hàng nhà. */
  nextWolf(p) { const a = this.alive(), i = a.indexOf(p); for (let k = 1; k < a.length; k++) { const x = a[(i + k) % a.length]; if (this.isWolf(x)) return x; } return null; }
  roll(n) { return rnd(n); } // tách riêng để bài kiểm tra điều khiển được vận may
  online(p) { return p.bot || (!p.left && (p.polls > 0 || now() - p.seen < 12000)); }
  alive() { return this.ps.filter(p => p.alive); }
  seated() { return this.ps.filter(p => !p.left); }
  get playing() { return this.ph !== 'lobby' && this.ph !== 'end'; }
  get host() { return this.ps.find(p => p.host); }

  add(name, bot) {
    name = clean(name, 20);
    if (!name) throw new Oops('Bạn chưa nhập tên.');
    const same = this.ps.find(p => !p.left && p.name.toLowerCase() === name.toLowerCase());
    if (same) { // rớt mạng, đổi máy: vào lại bằng đúng tên cũ
      if (bot || same.bot || this.online(same)) throw new Oops(`Trong phòng đã có người tên ${same.name}. Bạn thử tên khác nhé.`);
      same.token = crypto.randomBytes(16).toString('hex'); same.seen = now(); this.changed(); return same;
    }
    if (this.info.lock && !bot && this.host) throw new Oops('Chủ phòng đang khoá phòng, chưa nhận thêm người.');
    if (this.seated().length >= this.info.max) throw new Oops(`Phòng đã đủ ${this.info.max} người.`);
    const p = { id: this.nextId++, name, bot: !!bot, token: bot ? null : crypto.randomBytes(16).toString('hex'), seen: now(), polls: 0, host: !this.host, alive: false, role: null, notes: [], hist: [], spec: this.playing, wins: 0, games: 0 };
    this.ps.push(p); this.fit(); this.changed(); return p;
  }
  addBot() { const used = this.ps.map(p => p.name.toLowerCase()); const n = BOTS.find(b => !used.includes(b.toLowerCase())); if (!n) throw new Oops('Đã đủ máy rồi.'); return this.add(n, true); }
  remove(p) {
    if (this.playing && !p.spec) p.left = true; // đang chơi: rời làng ở lần xét chết kế tiếp
    else this.ps = this.ps.filter(x => x !== p);
    p.token = null;
    if (p.host) { p.host = false; const h = this.seated().find(x => !x.bot && this.online(x)) || this.seated().find(x => !x.bot); if (h) h.host = true; }
    this.fit(); this.check(); this.changed();
  }
  fit() { if (this.auto && !this.playing) this.roles = preset(Math.max(MIN, this.seated().length)); }

  /* ---------- Đồng bộ ---------- */
  changed() { this.v++; this.touched = now(); for (const w of [...this.waiters]) w(); }
  tellAll(t) { this.say = t; this.sid++; }
  note(t) { const h = (this.night ? 'Đêm ' : 'Ngày ') + this.day; let l = this.log.at(-1); if (!l || l.h !== h) this.log.push(l = { h, l: [] }); l.l.push(t); }
  /** Ghi một việc vào lịch sử riêng của người chơi p. Chỉ chính người đó xem được (xem view()). */
  mark(p, t) { if (p.bot) return; const h = (this.night ? 'Đêm ' : 'Ngày ') + this.day; let l = p.hist.at(-1); if (!l || l.h !== h) p.hist.push(l = { h, l: [] }); l.l.push(t); }

  to(ph, secs, d = {}) {
    clearTimeout(this.timer); this.bots.forEach(clearTimeout); this.bots = [];
    this.ph = ph; this.d = d; this.until = 0;
    if (secs) this.setTime(secs);
    this.changed(); this.runBots();
  }
  setTime(secs) { clearTimeout(this.timer); this.until = now() + secs * 1000 / SPEED; this.timer = setTimeout(() => this.timeout(), secs * 1000 / SPEED); }
  timeout() {
    const f = {
      deal: () => this.startNight(), night: () => this.endNight(), witch: () => this.dawn(), news: () => this.d.fool ? this.end('fool') : this.after(this.d.next),
      hunt: () => this.shoot(null), talk: () => this.startVote(this.alive().map(p => p.id)), vote: () => this.count(), tally: () => this.afterTally(), plea: () => this.judge(),
    }[this.ph];
    if (f) f();
  }

  /* ---------- Bắt đầu ván ---------- */
  start() {
    this.ps = this.ps.filter(p => !p.left);
    const n = this.ps.length, sum = Object.values(this.roles).reduce((a, b) => a + b, 0), w = PACK.reduce((a, k) => a + (this.roles[k] || 0), 0);
    if (n < MIN) throw new Oops(`Cần ít nhất ${MIN} người. Thêm máy nếu còn thiếu.`);
    if (sum > n) throw new Oops(`Thừa ${sum - n} vai so với số người.`);
    if (!w || w * 2 >= n) throw new Oops('Số Sói phải ít hơn một nửa số người.');
    const deck = []; for (const [k, c] of Object.entries(this.roles)) for (let i = 0; i < c; i++) deck.push(k);
    while (deck.length < n) deck.push('vil');
    this.reset(); this.round++; this.deck = [...new Set(deck)]; const dk = shuffle(deck);
    this.ps.forEach((p, i) => Object.assign(p, { role: dk[i], alive: true, turned: false, hit: false, shown: false, spec: false, ready: false, notes: [], hist: [], charm: false, model: null, dull: false, spent: 0 }));
    this.tellAll('Mỗi người lật thẻ xem vai của mình. Đừng để ai nhìn thấy.');
    this.to('deal', TIME.deal);
  }

  /* ---------- Đêm ---------- */
  startNight() {
    this.day++; this.night = true; this.n = { guard: null, bites: [], heal: [], poison: null, raven: null, charm: [], hush: null, holy: null, roam: null, hex: null, acts: {} };
    this.curse = this.mute = null; this.growl = false; // phiếu của quạ, bùa câm và tiếng gấu chỉ có hiệu lực trong ngày vừa qua
    this.tellAll(`Đêm thứ ${this.day}. Cả làng chìm vào giấc ngủ.`);
    this.to('night', TIME.night);
  }
  /** Việc của một người trong pha đêm hiện tại. 'cover' là việc giả để không ai lộ vai khi ngồi cạnh nhau. */
  job(p) {
    if (!p.alive) return null;
    if (this.ph === 'witch') return p.role === 'witch' && !p.turned ? 'witch' : 'cover';
    if (this.isWolf(p)) return this.rest() ? 'cover' : 'wolf';
    if (['guard', 'seer', 'girl', 'raven', 'piper', 'sleuth', 'hush', 'roam'].includes(p.role)) return p.role;
    if (p.role === 'priest' && (!p.spent || p.spent === this.day)) return 'priest'; // nước thánh chỉ dùng một lần cả ván
    if (p.role === 'fox' && (!p.dull || p.dull === this.day)) return 'fox'; // mất khứu giác thì từ đêm sau mới hết việc
    if ((p.role === 'cupid' || p.role === 'wild') && this.day === 1) return p.role;
    return 'cover';
  }
  /** Lý do đêm nay bầy Sói không cắn: luật đêm đầu yên bình, hoặc vừa cắn phải Người bệnh. */
  rest() { return this.opt.calm && this.day === 1 ? 'calm' : this.ill === this.day ? 'sick' : null; }
  act(p, { pick, heal, done, peek, hex }) {
    if (this.ph !== 'night' && this.ph !== 'witch') return;
    const job = this.job(p); if (!job) return;
    const key = this.ph + p.id, a = this.n.acts[key] ||= { pick: [], done: false }; if (a.done) return;
    const max = ['cupid', 'piper', 'sleuth'].includes(job) ? 2 : job === 'wolf' && this.rage ? 2 : 1;
    pick = [...new Set((Array.isArray(pick) ? pick : []).map(Number))].filter(i => {
      const t = this.get(i); if (!t || !t.alive) return false;
      if (job === 'wolf') return !this.isWolf(t);
      if (job === 'guard') return i !== this.lastGuard;
      if (job === 'piper') return i !== p.id && !t.charm;
      if (job === 'hush') return i !== p.id && i !== this.lastHush;
      if (job === 'girl') return false; // Cô bé không chọn nhà nào, chỉ chọn nhìn hay không
      return job === 'cupid' || job === 'fox' || i !== p.id;
    }).slice(-max);
    a.pick = pick;
    if (!done) { if (job === 'wolf') this.changed(); return; } // cả bầy thấy lựa chọn của nhau
    if (job === 'cupid' && pick.length !== 2) throw new Oops('Cupid cần chọn đúng hai người.');
    const idle = (job === 'piper' && !this.alive().some(t => t !== p && !t.charm)) || (job === 'sleuth' && this.alive().length < 3); // hết người để chọn thì được bỏ lượt
    if (job === 'sleuth' && pick.length !== 2 && !idle) throw new Oops('Thám tử cần chọn đúng hai người.');
    if (!pick.length && !idle && !['wolf', 'witch', 'cover', 'girl', 'raven', 'priest', 'hush', 'roam'].includes(job)) throw new Oops('Bạn chưa chọn ai.');
    a.done = true;
    if (job === 'wolf' && p.role === 'hex' && !this.hexed) this.n.hex = hex === true ? p.id : null;
    if (job === 'sleuth' && pick.length === 2) {
      const [x, y] = pick.map(i => this.get(i)), same = this.isWolf(x) === this.isWolf(y), res = same ? 'cùng phía' : 'khác phía'; a.res = { duo: pick, same };
      p.notes.push(`Đêm ${this.day}: ${x.name} và ${y.name} ${res}`); this.mark(p, `Bạn điều tra ${x.name} và ${y.name}: ${res}`); this.note(`Thám tử điều tra ${x.name} và ${y.name}: ${res}.`);
    }
    if (job === 'priest') { if (pick.length) { p.spent = this.day; this.n.holy = { by: p.id, to: pick[0] }; this.note(`Thầy tu vẩy nước thánh vào ${this.nm(pick[0])}.`); this.mark(p, `Bạn vẩy nước thánh vào ${this.nm(pick[0])}`); } else this.mark(p, 'Bạn giữ lại nước thánh'); }
    if (job === 'hush') { this.n.hush = pick[0] ?? null; if (pick.length) this.note(`Thầy bùa yểm bùa câm ${this.nm(pick[0])}.`); this.mark(p, pick.length ? `Bạn yểm bùa câm ${this.nm(pick[0])}` : 'Bạn không yểm bùa ai'); }
    if (job === 'roam') { this.n.roam = pick.length ? { id: p.id, at: pick[0] } : null; if (pick.length) this.note(`Kẻ lang thang ${p.name} sang ngủ nhờ nhà ${this.nm(pick[0])}.`); this.mark(p, pick.length ? `Bạn sang ngủ nhờ nhà ${this.nm(pick[0])}` : 'Bạn ngủ ở nhà mình'); }
    if (job === 'girl') this.peek(p, a, peek === true);
    if (job === 'raven') { this.n.raven = pick[0] ?? null; if (pick.length) this.note(`Quạ đậu lên nhà ${this.nm(pick[0])}.`); this.mark(p, pick.length ? `Bạn đậu lên nhà ${this.nm(pick[0])}` : 'Bạn không đậu nhà ai'); }
    if (job === 'piper') { const who = list(pick.map(i => this.nm(i))); this.n.charm = pick; if (pick.length) this.note(`Kẻ thổi sáo mê hoặc ${who}.`); this.mark(p, pick.length ? `Bạn mê hoặc ${who}` : 'Không còn ai để mê hoặc'); }
    if (job === 'wild') { p.model = pick[0]; this.note(`Đứa trẻ hoang chọn ${this.nm(pick[0])} làm hình mẫu.`); this.mark(p, `Bạn chọn ${this.nm(pick[0])} làm hình mẫu`); }
    if (job === 'fox') {
      const t = this.get(pick[0]), g = [t, ...this.near(t)], w = g.some(x => this.isWolf(x)), who = list(g.map(x => x.name)), res = w ? 'có Sói' : 'không có Sói'; a.res = { ids: g.map(x => x.id), wolf: w };
      p.notes.push(`Đêm ${this.day}: trong nhóm ${who} ${res}`); this.mark(p, `Bạn đánh hơi nhà ${t.name} và hai bên: trong nhóm ${who} ${res}`); this.note(`Cáo đánh hơi nhóm ${who}: ${res}.`);
      if (!w) { p.dull = this.day; p.notes.push('Bạn đã mất khứu giác vì đánh hơi vào chỗ không có Sói'); }
    }
    if (job === 'cover' && pick.length) this.mark(p, this.ph === 'witch' ? `Bạn tin ${this.nm(pick[0])} nhất` : this.isWolf(p) ? `Đêm nay bầy không cắn, bạn chạm nhà ${this.nm(pick[0])} để che vai` : `Bạn ngờ ${this.nm(pick[0])} là Sói`);
    if (job === 'guard') { this.n.guard = pick[0]; this.note(`Bảo vệ che ${this.nm(pick[0])}.`); this.mark(p, pick[0] === p.id ? 'Bạn tự che nhà mình' : `Bạn che ${this.nm(pick[0])}`); }
    if (job === 'cupid') { this.love = pick; this.note(`Cupid ghép đôi ${this.nm(pick[0])} và ${this.nm(pick[1])}.`); this.mark(p, `Bạn ghép đôi ${this.nm(pick[0])} và ${this.nm(pick[1])}`); }
    if (job === 'seer') {
      const t = this.get(pick[0]), w = this.isWolf(t) && t.role !== 'alpha'; a.res = { id: t.id, wolf: w };
      p.notes.push(`Đêm ${this.day}: ${t.name} ${w ? 'là Ma sói' : 'không phải Ma sói'}`); this.mark(p, `Bạn soi ${t.name}: ${w ? 'là Ma sói' : 'không phải Ma sói'}`); this.note(`Tiên tri soi ${t.name}: ${w ? 'là Sói' : 'không phải Sói'}${t.role === 'alpha' ? ' (Sói đầu đàn qua mắt được Tiên tri)' : ''}.`);
    }
    if (job === 'witch') {
      const before = this.heal + this.poison; // số bình còn lại trước lượt này
      if (this.heal && this.n.bites.includes(Number(heal))) { this.n.heal = [Number(heal)]; this.heal = false; this.note(`Phù thủy cứu ${this.nm(Number(heal))}.`); this.mark(p, `Bạn dùng bình cứu cho ${Number(heal) === p.id ? 'chính mình' : this.nm(Number(heal))}`); }
      if (this.poison && pick.length) { this.n.poison = pick[0]; this.poison = false; this.note(`Phù thủy đầu độc ${this.nm(pick[0])}.`); this.mark(p, `Bạn dùng bình độc với ${this.nm(pick[0])}`); }
      if (before === this.heal + this.poison) this.mark(p, 'Bạn không dùng bình nào');
      if (now() < this.minWitch) this.setTime((this.minWitch - now()) * SPEED / 1000); // không kết thúc quá nhanh kẻo lộ
      else return this.dawn();
    }
    this.changed(); this.check();
  }
  /** Cô bé ti hí hé mắt: biết hai cái tên mà đúng một người là Sói. Có bị bầy bắt gặp hay không thì đến cuối đêm mới rõ (xem endNight). */
  peek(p, a, yes) {
    a.peek = yes; if (!yes) return this.mark(p, 'Bạn nhắm mắt ngủ, không nhìn trộm');
    const ws = this.alive().filter(x => this.isWolf(x)), os = this.alive().filter(x => x !== p && !this.isWolf(x));
    if (this.rest() || !ws.length || !os.length) { a.res = { none: true }; return this.mark(p, 'Bạn hé mắt nhìn trộm nhưng đêm nay bầy Sói không rời hang'); }
    const pair = shuffle([pickOne(ws), pickOne(os)]), who = `${pair[0].name} hoặc ${pair[1].name}`; a.res = { pair: pair.map(x => x.id) };
    p.notes.push(`Đêm ${this.day}: ${who}, đúng một người là Sói`); this.mark(p, `Bạn hé mắt nhìn trộm: ${who}, đúng một người là Sói`); this.note(`Cô bé ti hí nhìn trộm, thấy bóng Sói giữa ${pair[0].name} và ${pair[1].name}.`);
  }
  endNight() {
    const mx = this.rage ? 2 : 1, c = new Map(), wolves = this.alive().filter(p => this.isWolf(p));
    const rest = this.rest();
    if (rest === 'sick') this.note('Bầy Sói còn mệt vì cắn phải Người bệnh, đêm nay không cắn ai.');
    if (!rest) {
      for (const w of wolves) for (const t of this.n.acts['night' + w.id]?.pick || []) c.set(t, (c.get(t) || 0) + 1);
      this.n.bites = shuffle([...c.keys()]).sort((a, b) => c.get(b) - c.get(a)).slice(0, mx); // hoà thì ngẫu nhiên
      // Cô bé ti hí nhìn trộm: cứ bốn lần thì khoảng một lần bị bắt gặp, khi đó bầy cắn cô bé thay cho nạn nhân (cuối cùng) đã chọn
      const girl = wolves.length ? this.alive().find(p => p.role === 'girl' && this.n.acts['night' + p.id]?.peek && !this.n.bites.includes(p.id)) : null, caught = girl && this.roll(4) === 0;
      if (caught) {
        const spared = this.n.bites.slice(mx - 1); this.n.bites = [...this.n.bites.slice(0, mx - 1), girl.id];
        this.note(`Bầy Sói bắt gặp ${girl.name} nhìn trộm` + (spared.length ? `, bỏ qua ${list(spared.map(i => this.nm(i)))} để cắn cô bé.` : ' và cắn cô bé.'));
        girl.notes.push(`Đêm ${this.day}: bầy Sói đã bắt gặp bạn nhìn trộm`); wolves.forEach(w => w.notes.push(`Đêm ${this.day}: cả bầy bắt gặp ${girl.name} nhìn trộm`));
      }
      // Kẻ lang thang đi ngủ nhờ: Sói đến nhà thì vồ hụt; nhà ngủ nhờ là nhà Sói hoặc bị cắn thì bị cắn theo
      const ro = this.n.roam, rp = ro && this.get(ro.id), more = [];
      if (rp?.alive && wolves.length) {
        if (this.n.bites.includes(rp.id)) { this.n.bites = this.n.bites.filter(b => b !== rp.id); more.push(`nhà ${rp.name} bỏ trống`); rp.notes.push(`Đêm ${this.day}: Sói tìm đến nhà bạn nhưng bạn đi vắng`); this.note(`Sói đến nhà ${rp.name} nhưng ${rp.name} đi ngủ nhờ nên thoát.`); }
        if (this.isWolf(this.get(ro.at)) || this.n.bites.includes(ro.at)) { this.n.bites.push(rp.id); more.push(`${rp.name} ngủ nhờ nhà ${this.nm(ro.at)} nên bị cắn theo`); this.note(`${rp.name} ngủ nhờ nhà ${this.nm(ro.at)} nên bị Sói cắn theo.`); }
      }
      this.note(this.n.bites.length ? `Sói cắn ${list(this.n.bites.map(i => this.nm(i)))}.` : 'Sói không cắn ai.');
      const pack = [(this.n.bites.length ? `cả bầy cắn ${list(this.n.bites.map(i => this.nm(i)))}` : 'cả bầy không cắn ai') + (caught ? ` vì bắt gặp ${girl.name} nhìn trộm` : ''), ...more].join('; ');
      for (const w of wolves) { const mine = this.n.acts['night' + w.id]?.pick || []; this.mark(w, (mine.length ? `Bạn chọn cắn ${list(mine.map(i => this.nm(i)))}` : 'Bạn không chọn ai để cắn') + '; ' + pack + (this.n.hex === w.id ? '; bạn dùng lời nguyền' : '')); }
      if (this.n.hex) this.note('Sói nguyền dùng lời nguyền thay cho vết cắn.');
      this.rage = false;
    }
    if (this.day === 1 && this.love) { this.paired = true; this.love.forEach((i, k) => this.get(i).notes.push(`Bạn và ${this.nm(this.love[1 - k])} là một cặp đôi, hai bạn có kênh chat riêng`)); }
    for (const i of this.n.charm) { const t = this.get(i); if (t.alive && !t.charm) { t.charm = true; t.notes.push('Bạn đã bị tiếng sáo mê hoặc. Kẻ thổi sáo thắng một mình nếu mọi người còn sống đều bị mê hoặc'); } }
    const holder = this.alive().find(p => p.role === 'witch' && !p.turned);
    if (!this.deck.includes('witch') || (!holder && this.opt.reveal)) return this.dawn();
    // Phù thủy đã chết, hết thuốc hoặc mất mạng: vẫn chờ một lúc ngẫu nhiên để không ai đoán được
    const real = holder && this.online(holder) && !holder.left && (this.heal || this.poison);
    const least = 8 + rnd(12); this.minWitch = now() + least * 1000 / SPEED;
    this.tellAll('Đêm về khuya. Phù thủy mở tủ thuốc.');
    this.to('witch', real ? TIME.witch : least);
  }
  dawn() {
    const die = [], holy = this.n.holy, hit = holy && this.isWolf(this.get(holy.to)); let rust = null; // nước thánh xét theo lúc vẩy, trước khi có ai hoá Sói trong đêm
    for (const b of this.n.bites) {
      const p = this.get(b), house = this.n.roam?.id === b ? this.n.roam.at : b; // Kẻ lang thang đang ngủ nhờ thì tính theo nhà đang ở
      if (this.n.heal.includes(b)) continue;
      if (this.n.guard === house) { this.note(`Bảo vệ đã che được ${p.name}.`); continue; }
      if (this.n.hex && !this.hexed && !this.isWolf(p)) { // lời nguyền: nạn nhân đầu tiên không được cứu sẽ hoá Sói thay vì chết
        this.hexed = true; this.alive().filter(w => this.isWolf(w)).forEach(w => w.notes.push(`Đêm ${this.day}: lời nguyền biến ${p.name} thành Sói`));
        p.turned = true; p.turnedAt = this.chatId; p.notes.push('Bạn đã bị Sói nguyền cắn và hoá Sói. Từ đêm sau, bạn đi săn cùng bầy và mất phép cũ'); this.note(`${p.name} trúng lời nguyền và hoá Sói.`); continue;
      }
      if (p.role === 'half' && !p.turned) { p.turned = true; p.turnedAt = this.chatId; p.notes.push('Bạn đã bị cắn và hoá Sói. Từ đêm sau, bạn đi săn cùng bầy'); this.note(`${p.name} bị cắn và hoá Sói.`); } else if (p.role === 'elder' && !p.hit) { p.hit = true; p.notes.push('Bạn vừa sống sót qua một vết cắn. Lần sau sẽ không còn may mắn'); this.note(`${p.name} là Già làng nên sống sót qua vết cắn đầu.`); } else {
        die.push([b, 'wolf']); if (p.role === 'sick') this.ill = this.day + 1;
        if (p.role === 'knight') { const w = this.nextWolf(p); if (w) { rust = { id: w.id, day: this.day + 1 }; this.note(`Hiệp sĩ ${p.name} kịp chém ${w.name} bằng thanh kiếm rỉ: sáng hôm sau ${w.name} sẽ chết.`); } }
      }
    }
    if (this.n.hex && !this.hexed) this.get(this.n.hex).notes.push(`Đêm ${this.day}: lời nguyền không thành, bạn vẫn giữ được nó`);
    if (this.n.poison != null) die.push([this.n.poison, 'poison']);
    if (holy) { // Thầy tu vẩy nước thánh: trúng Sói thì Sói chết, trượt thì chính mình chết
      const t = this.get(holy.to), pr = this.get(holy.by); die.push(hit ? [t.id, 'holy'] : [pr.id, 'vain']);
      this.note(hit ? `Nước thánh của Thầy tu ${pr.name} thiêu chết Sói ${t.name}.` : `${t.name} không phải Sói, Thầy tu ${pr.name} phải trả giá.`);
    }
    if (this.rust?.day === this.day) { die.push([this.rust.id, 'rust']); if (this.get(this.rust.id).alive) this.note(`${this.nm(this.rust.id)} chết vì vết kiếm rỉ của Hiệp sĩ.`); }
    this.rust = rust || (this.rust?.day > this.day ? this.rust : null);
    for (const p of this.alive()) if (p.left) die.push([p.id, 'left']);
    this.lastGuard = this.n.guard;
    const dead = this.killAll(die);
    this.note(dead.length ? `${list(dead.map(o => this.nm(o.id)))} không qua khỏi đêm.` : 'Không ai chết.');
    // Điềm báo buổi sáng: quạ đậu nhà ai, ai bị yểm bùa câm (người đó còn sống mới tính), gấu có gầm không
    this.curse = this.n.raven != null && this.get(this.n.raven).alive ? this.n.raven : null;
    this.mute = this.n.hush != null && this.get(this.n.hush).alive ? this.n.hush : null; this.lastHush = this.n.hush;
    if (this.mute) this.note(`${this.nm(this.mute)} bị yểm bùa câm trong ngày.`);
    const bear = this.alive().find(p => p.role === 'bear'); this.growl = !!bear && this.near(bear).some(x => this.isWolf(x));
    if (this.growl) this.note('Gấu gầm: có Sói sát nhà Người dắt gấu.');
    this.night = false;
    this.news(dead, (dead.length ? `Trời sáng. Đêm qua, làng mất ${this.tell(dead)}.` : 'Trời sáng. Đêm qua bình yên, không ai chết.') + this.omens(), 'talk');
  }
  /** Những điều cả làng được biết trong ngày: tiếng gấu, phiếu của quạ và bùa câm. */
  omens() {
    const on = i => i && this.get(i).alive;
    return (this.growl ? ' Gấu gầm: có Sói ở sát nhà Người dắt gấu.' : '') + (on(this.curse) ? ` Quạ đậu trên mái nhà ${this.nm(this.curse)}: hôm nay ${this.nm(this.curse)} mang sẵn 2 phiếu xử.` : '')
      + (on(this.mute) ? ` ${this.nm(this.mute)} bị yểm bùa câm: hôm nay không nhắn được ở kênh cả làng.` : '');
  }

  /* ---------- Chết, thắng thua ---------- */
  killAll(xs) {
    const out = [], kill = (id, why) => {
      const p = this.get(id); if (!p.alive) return; p.alive = false; out.push({ id, why });
      if (p.role === 'cub') this.rage = true;
      if (p.role === 'hunter' && !p.left) this.hunters.push(id);
      for (const c of this.alive()) if (c.role === 'wild' && c.model === id && !c.turned) { // mất hình mẫu: Đứa trẻ hoang về với bầy Sói
        c.turned = true; c.turnedAt = this.chatId; c.notes.push(`Hình mẫu ${p.name} đã chết. Bạn hoá Sói: từ đêm sau, bạn đi săn cùng bầy`); this.note(`${c.name} mất hình mẫu ${p.name} nên hoá Sói.`);
      }
      if (this.love?.includes(id)) kill(this.love.find(x => x !== id), 'love');
    };
    xs.forEach(x => kill(...x)); return out;
  }
  tell(dead) { return list(dead.map(o => this.nm(o.id) + (this.opt.reveal ? ` (${NAME[this.get(o.id).role]})` : ''))); }
  news(dead, text, next, fool) { this.tellAll(text); this.to('news', TIME.news, { dead, next, fool }); }
  winner() {
    const a = this.alive(), w = a.filter(p => this.isWolf(p)).length, piper = a.find(p => p.role === 'piper' && !p.turned);
    if (!a.length) return 'none';
    if (this.love && a.length === 2 && a.every(p => this.love.includes(p.id)) && this.isWolf(a[0]) !== this.isWolf(a[1])) return 'love';
    if (piper && a.every(p => p === piper || p.charm)) return 'piper';
    return !w ? 'vil' : w >= a.length - w ? 'wolf' : null;
  }
  after(next) {
    if (this.hunters.length) {
      const id = this.hunters.shift(); this.tellAll(`${this.nm(id)} là Thợ săn, được bắn một người trước khi rời làng.`);
      return this.to('hunt', TIME.hunt, { id, next });
    }
    const w = this.winner(); if (w) return this.end(w);
    if (next === 'night') return this.startNight();
    const humans = this.alive().some(p => !p.bot);
    this.tellAll(`Cả làng còn ${this.alive().length} người. Có ${this.opt.talk} phút để thảo luận.` + (this.day === 1 && this.deck.includes('cupid') ? ' Ván này có Cupid: mở Vai của tôi để xem bạn có được ghép đôi không.' : '') + this.omens());
    this.alive().forEach(p => p.ready = false);
    this.to('talk', humans ? this.opt.talk * 60 : 12);
  }
  shoot(target) {
    const { id, next } = this.d, t = target != null && this.get(target);
    this.mark(this.get(id), t && t.alive ? `Bạn bắn ${t.name}` : 'Bạn hạ súng, không bắn ai');
    if (!t || !t.alive) { this.note(`Thợ săn ${this.nm(id)} không bắn ai.`); return this.news([], `Thợ săn ${this.nm(id)} hạ súng, không bắn ai.`, next); }
    this.note(`Thợ săn ${this.nm(id)} bắn ${t.name}.`);
    const dead = this.killAll([[t.id, 'shot']]); this.news(dead, `Thợ săn ${this.nm(id)} đã bắn ${this.tell(dead)}.`, next);
  }
  end(win) {
    this.night = false; this.tellAll({
      vil: 'Con Sói cuối cùng đã bị loại. Phe làng thắng!', wolf: 'Sói đã áp đảo cả làng. Phe Sói thắng!', love: 'Chỉ còn lại cặp đôi. Tình yêu thắng!',
      fool: 'Làng đã xử nhầm Chú hề. Chú hề thắng một mình!', piper: 'Mọi người còn sống đều đã bị tiếng sáo mê hoặc. Kẻ thổi sáo thắng một mình!', none: 'Không còn ai sống sót. Ván này hoà.',
    }[win]);
    const solo = p => p.role === 'fool' || p.role === 'piper'; // không thuộc phe làng lẫn phe Sói
    for (const p of this.ps) p.won = !p.spec && (win === 'love' ? this.love.includes(p.id) : win === 'wolf' ? this.evil(p) : win === 'fool' || win === 'piper' ? p.role === win : win === 'vil' && !this.evil(p) && !solo(p));
    for (const p of this.ps) if (p.role && !p.spec) { p.games++; if (p.won) p.wins++; } // bảng điểm của phòng
    this.to('end', 0, { win });
  }

  /* ---------- Ban ngày ---------- */
  startVote(cand, re) {
    this.tellAll(re ? `Bỏ phiếu lại giữa ${list(cand.map(i => this.nm(i)))}.` : 'Đến giờ bỏ phiếu. Ai là Sói?');
    this.to('vote', TIME.vote, { cand, re, v: {} });
  }
  vote(p, id) {
    if (this.ph !== 'vote' || !p.alive) return;
    id = Number(id) || 0; if (id && (id === p.id || !this.d.cand.includes(id))) return;
    this.d.v[p.id] = id; // 0 = không xử ai
    this.changed(); this.check();
  }
  count() {
    const { cand, re, v } = this.d, by = {}; for (const [w, t] of Object.entries(v)) (by[t] ||= []).push(Number(w));
    // x: hai phiếu có sẵn của người bị quạ đậu; m: phiếu thêm của Thị trưởng; n: tổng số phiếu
    const boss = this.alive().find(p => p.role === 'mayor' && p.id in v);
    const row = [...cand, 0].map(i => { const b = by[i] || [], x = i && i === this.curse ? 2 : 0, m = boss && v[boss.id] === i ? 1 : 0; return { id: i, by: b, x, m, n: b.length + x + m }; }).filter(r => r.n).sort((a, b) => b.n - a.n);
    const mx = row[0]?.n || 0, top = row.filter(r => r.n === mx).map(r => r.id);
    const who = i => i ? this.nm(i) : 'Không xử ai';
    for (const p of this.alive()) this.mark(p, (re ? 'Bỏ phiếu lại: bạn ' : 'Bạn ') + (!(p.id in v) ? 'không bỏ phiếu' : v[p.id] ? `bỏ phiếu xử ${this.nm(v[p.id])}` : 'bỏ phiếu không xử ai'));
    if (row.length) this.note('Phiếu: ' + row.map(r => `${who(r.id)} ${r.n}` + (r.x ? ' (gồm 2 phiếu của quạ)' : '') + (r.m ? ' (gồm 1 phiếu thêm của Thị trưởng)' : '') + (this.opt.vote === 'open' && r.by.length ? ` (${r.by.map(i => this.nm(i)).join(', ')})` : '')).join('; ') + '.');
    let next = 'night', say, goat;
    if (!mx) say = 'Không ai bỏ phiếu. Hôm nay làng không xử ai.';
    else if (top.includes(0)) say = 'Làng quyết định hôm nay không xử ai.';
    else if (top.length > 1) { // hoà: bỏ phiếu lại một lần; vẫn hoà thì Kẻ thế thân (nếu còn sống) bị xử thay
      goat = re ? this.alive().find(p => p.role === 'goat' && !p.left) : null; next = !re ? 're' : goat ? 'goat' : 'night';
      say = `${list(top.map(i => this.nm(i)))} hoà nhau, mỗi người ${mx} phiếu.` + (!re ? '' : goat ? ` Phiếu vẫn hoà nên ${goat.name}, Kẻ thế thân, bị xử thay.` : ' Hôm nay làng không xử ai.');
    } else { say = `${this.nm(top[0])} nhiều phiếu nhất, ${mx} phiếu.`; next = 'plea'; }
    this.tellAll(say); this.to('tally', TIME.tally, { row, top, next, goat: goat?.id });
  }
  afterTally() {
    const { next, top } = this.d;
    if (next === 're') return this.startVote(top, true);
    if (next === 'goat') { const g = this.get(this.d.goat), dead = this.killAll([[g.id, 'goat']]); if (dead.length) { this.note(`Phiếu vẫn hoà, ${g.name} là Kẻ thế thân nên bị xử thay.`); return this.news(dead, `Phiếu vẫn hoà. Làng xử thay ${this.tell(dead)}.`, 'night'); } }
    if (next === 'plea') { this.tellAll(`${this.nm(top[0])} biện hộ. Những người còn lại quyết định xử hay tha.`); return this.to('plea', TIME.plea, { id: top[0], v: {} }); }
    this.note('Làng không xử ai.'); this.sweepLeft('night');
  }
  judge() {
    const { id, v } = this.d, p = this.get(id), sum = f => Object.keys(v).filter(i => !!v[i] === f).reduce((a, i) => a + (this.get(Number(i)).role === 'mayor' ? 2 : 1), 0), yes = sum(true), no = sum(false); // phiếu của Thị trưởng tính 2
    for (const x of this.alive()) this.mark(x, x === p ? `Bạn bị đưa ra xét xử: ${yes} phiếu xử, ${no} phiếu tha` : !(x.id in v) ? `Bạn không quyết định xử hay tha ${p.name}` : v[x.id] ? `Bạn chọn xử ${p.name}` : `Bạn chọn tha ${p.name}`);
    if (yes <= no) { this.note(`Làng tha ${p.name} (xử ${yes}, tha ${no}).`); return this.news([], `Xử ${yes}, tha ${no}. Làng tha cho ${p.name}.`, 'night'); }
    if (p.role === 'prince' && !p.shown) { p.shown = true; this.note(`Làng định xử ${p.name} (xử ${yes}, tha ${no}) nhưng đó là Hoàng tử nên được tha.`); return this.news([], `Xử ${yes}, tha ${no}. ${p.name} lật thẻ: là Hoàng tử, lần này được tha.`, 'night'); }
    this.note(`Làng xử ${p.name} (xử ${yes}, tha ${no}).`);
    const dead = this.killAll([[id, 'vote']]); let text = `Xử ${yes}, tha ${no}. Làng đã xử ${this.tell(dead)}.`;
    if (p.role === 'grudge') { // Kẻ thù dai kéo theo một người đã chọn xử mình
      const ys = Object.keys(v).filter(i => v[i]).map(i => this.get(Number(i))).filter(x => x.alive), t = ys.length && ys[this.roll(ys.length)], more = t ? this.killAll([[t.id, 'grudge']]) : [];
      if (more.length) { dead.push(...more); text += ` ${p.name} kéo theo ${this.tell(more)}.`; this.note(`${p.name} là Kẻ thù dai, kéo theo ${t.name} là người đã chọn xử.`); }
    }
    this.news(dead, text, 'night', p.role === 'fool' && !p.turned);
  }
  sweepLeft(next) { // người bỏ ván giữa chừng
    const dead = this.killAll(this.alive().filter(p => p.left).map(p => [p.id, 'left']));
    dead.length ? this.news(dead, `${this.tell(dead)} đã rời làng.`, next) : this.after(next);
  }

  /** Mọi người đang có mặt làm xong thì đi tiếp ngay, không chờ hết giờ. */
  check() {
    const here = this.alive().filter(p => this.online(p) && !p.left), all = f => here.length && here.every(f);
    if (this.ph === 'deal' && all(p => p.ready)) this.startNight();
    else if (this.ph === 'night' && all(p => this.n.acts['night' + p.id]?.done)) this.endNight();
    else if (this.ph === 'talk') { const h = here.filter(p => !p.bot); if (h.length && h.filter(p => p.ready).length * 2 > h.length) this.startVote(this.alive().map(p => p.id)); } else if (this.ph === 'vote' && all(p => p.id in this.d.v)) { if (this.until - now() > 3000 / SPEED) { this.setTime(3); this.changed(); } } // 3 giây để đổi ý
    else if (this.ph === 'plea' && here.filter(p => p.id !== this.d.id).every(p => p.id in this.d.v)) { if (this.until - now() > 3000 / SPEED) { this.setTime(3); this.changed(); } }
  }

  /* ---------- Lệnh từ người chơi ---------- */
  command(p, a, q) {
    const host = () => { if (!p.host) throw new Oops('Chỉ chủ phòng làm được việc này.'); }, idle = () => { if (this.playing) throw new Oops('Đang trong ván, không đổi được.'); };
    p.seen = now();
    switch (a) {
      case 'start': host(); idle(); this.start(); break;
      case 'bot': host(); idle(); this.addBot(); break;
      case 'kick': { host(); const t = this.get(Number(q.id)); if (t && t !== p) this.remove(t); break; }
      case 'leave': this.remove(p); break;
      case 'host': { host(); const t = this.get(Number(q.id)); if (!t || t === p || t.bot || t.left) throw new Oops('Không trao quyền chủ phòng cho người này được.'); p.host = false; t.host = true; this.changed(); break; }
      case 'auto': host(); idle(); this.auto = true; this.fit(); this.changed(); break;
      case 'info': { // tên phòng, lời nhắn, số người tối đa, khoá phòng
        host(); const i = this.info, n = this.seated().length;
        if ('max' in q) { const m = Number(q.max); if (!Number.isInteger(m) || m < MIN || m > MAX) throw new Oops(`Số người tối đa phải từ ${MIN} đến ${MAX}.`); if (m < n) throw new Oops(`Phòng đang có ${n} người, không giảm xuống ${m} được.`); i.max = m; }
        if ('name' in q) i.name = clean(q.name, 24); if ('note' in q) i.note = clean(q.note, 140); if ('lock' in q) i.lock = q.lock === true;
        this.changed(); break;
      }
      case 'role': {
        host(); idle(); this.auto = false; const r = this.roles;
        if (q.role === 'wolf') r.wolf = Math.min(6, Math.max(PACK.some(k => k !== 'wolf' && r[k]) ? 0 : 1, r.wolf + (q.by > 0 ? 1 : -1)));
        else if (SPECIAL.includes(q.role)) { r[q.role] = r[q.role] ? 0 : q.role === 'twin' ? 2 : 1; if (!PACK.some(k => r[k])) r.wolf = 1; } // Chị em sinh đôi luôn đi hai người
        this.changed(); break;
      }
      case 'opt': {
        host(); idle(); const ok = { talk: [1, 2, 3, 4, 5, 7, 10], vote: ['open', 'secret'], reveal: [true, false], calm: [true, false], whisper: ['night', 'always'] };
        if (Object.hasOwn(ok, q.key) && ok[q.key].includes(q.value)) this.opt[q.key] = q.value; this.changed(); break;
      }
      case 'ready': if (p.alive && (this.ph === 'deal' || this.ph === 'talk')) { p.ready = this.ph === 'deal' || !p.ready; this.changed(); this.check(); } break;
      case 'act': this.act(p, q); break;
      case 'shoot': if (this.ph === 'hunt' && this.d.id === p.id) this.shoot(q.id == null ? null : Number(q.id)); break;
      case 'vote': this.vote(p, q.id); break;
      case 'judge': if (this.ph === 'plea' && p.alive && p.id !== this.d.id) { this.d.v[p.id] = !!q.yes; this.changed(); this.check(); } break;
      case 'skip': host(); if (this.playing) this.timeout(); break;
      case 'more': host(); if (this.ph === 'talk') { this.setTime(Math.max(0, this.until - now()) * SPEED / 1000 + 60); this.changed(); } break;
      case 'again': host(); if (this.ph === 'end') { this.ps = this.ps.filter(x => !x.left); this.ps.forEach(x => Object.assign(x, { alive: false, role: null, spec: false, notes: [], hist: [], won: false, turned: false, shown: false, charm: false, model: null, dull: false, spent: 0 })); this.reset(); this.say = ''; this.fit(); this.to('lobby'); } break;
      case 'chat': this.talk(p, q.text, q.ch); break;
      default: throw new Oops('Lệnh không hợp lệ.');
    }
  }
  /** Các kênh chat một người được nhắn vào lúc này, kênh mặc định đứng đầu; rỗng nếu đang không được nói.
   *  Kênh kín của nhóm (bầy Sói, cặp đôi, chị em sinh đôi) mở vào ban đêm, hoặc cả ngày nếu chủ phòng chọn vậy.
   *  Người bị yểm bùa câm mất kênh cả làng trong ngày đó. */
  channels(p) {
    if (!this.playing) return ['day'];
    if (p.spec || !p.alive) return ['dead'];
    const sis = p.role === 'twin' && this.alive().some(x => x !== p && x.role === 'twin');
    const group = this.night || this.opt.whisper === 'always' ? [this.isWolf(p) && 'wolf', this.paired && this.love.includes(p.id) && 'love', sis && 'twin'].filter(Boolean) : [];
    return this.night ? group : [...(p.id === this.mute ? [] : ['day']), ...group];
  }
  talk(p, text, ch) {
    const chs = this.channels(p); ch = chs.includes(ch) ? ch : chs[0]; text = String(text || '').trim().slice(0, 240); if (!ch || !text) return;
    if (now() - (p.lastChat || 0) < 400) return; p.lastChat = now();
    this.chat.push({ i: this.chatId++, id: p.id, name: p.name, ch, text, g: this.round }); if (this.chat.length > 200) this.chat.shift();
    this.changed();
  }
  hears(p, m) {
    if (m.ch === 'day' || !this.playing) return true;
    if (m.g !== this.round) return true; // chuyện của ván trước
    if (m.ch === 'wolf') return this.isWolf(p) && m.i >= (p.turnedAt || 0);
    if (m.ch === 'love') return !!this.love?.includes(p.id);
    if (m.ch === 'twin') return p.role === 'twin';
    return p.spec || !p.alive || p.role === 'medium'; // kênh của người đã chết: Bà đồng còn sống vẫn nghe được
  }

  /* ---------- Phần mỗi người được thấy ---------- */
  view(me) {
    const end = this.ph === 'end', d = this.d, inGame = this.playing || end, A = this.n?.acts || {};
    const pack = !me.spec && (this.isWolf(me) || me.role === 'minion'), spell = !me.spec && (me.charm || me.role === 'piper'); // Sói và Tay sai biết bầy Sói (Sói không biết Tay sai); người bị mê hoặc và Kẻ thổi sáo biết ai đã bị mê hoặc
    const sis = !me.spec && me.role === 'twin'; // chị em sinh đôi biết nhau
    const ps = this.ps.filter(p => !(p.spec && p.left)).map(p => {
      const o = { id: p.id, name: p.name, alive: p.alive, bot: p.bot, on: this.online(p), host: p.host, spec: p.spec, wins: p.wins, games: p.games };
      if (inGame && p.role && (end || p.id === me.id || p.shown || (!p.alive && this.opt.reveal) || (pack && this.isWolf(p)) || (sis && p.role === 'twin'))) { o.role = p.role; o.turned = p.turned || undefined; o.shown = p.shown || undefined; }
      if (inGame && p.charm && (end || spell)) o.charm = true;
      if (end) o.won = p.won;
      if (this.ph === 'deal' || this.ph === 'talk') o.ready = p.ready;
      if (this.ph === 'vote' || this.ph === 'plea') o.ready = p.id in d.v;
      return o;
    });
    const s = {
      ver: VER, v: this.v, code: this.code, info: this.info, ph: this.ph, day: this.day, night: this.night, say: this.say, sid: this.sid, round: this.round,
      left: this.until ? Math.max(0, this.until - now()) : null, opt: this.opt, auto: this.auto, roles: this.roles, deck: this.deck, ps,
      me: { id: me.id, name: me.name, host: me.host, alive: me.alive, spec: me.spec, role: me.role, turned: me.turned, charm: me.charm || undefined, model: me.model || undefined, spent: me.spent ? true : undefined, hexed: me.role === 'hex' ? this.hexed : undefined, notes: me.notes, hist: me.hist, chs: this.channels(me) },
      chat: this.chat.filter(m => this.hears(me, m)).slice(-80).map(({ i, id, name, ch, text }) => ({ i, id, name, ch, text })),
    };
    if (this.playing && !this.night && this.curse) s.curse = this.curse; // ai đang mang hai phiếu của quạ: cả làng đều biết
    if (this.playing && !this.night && this.mute) s.mute = this.mute; // ai đang bị yểm bùa câm: cả làng đều biết
    if (this.ph === 'night' || this.ph === 'witch') {
      const job = this.job(me), here = this.alive();
      if (this.ph === 'witch' && !(job === 'witch' && (this.heal || this.poison))) s.left = null; // đồng hồ sẽ làm lộ phù thủy còn sống hay không
      s.wait = this.ph === 'night' ? [here.filter(p => A['night' + p.id]?.done).length, here.length] : null;
      if (job) {
        const a = A[this.ph + me.id] || {}; s.act = { job, done: !!a.done, pick: a.pick || [], res: a.res };
        if (job === 'wolf') { s.act.max = this.rage ? 2 : 1; s.act.marks = {}; for (const w of here) if (this.isWolf(w) && w.id !== me.id) for (const t of A['night' + w.id]?.pick || []) (s.act.marks[t] ||= []).push(w.name); if (me.role === 'hex' && !this.hexed) s.act.hex = this.n.hex === me.id; }
        if (job === 'cover' && this.ph === 'night' && this.isWolf(me)) s.act.why = this.rest(); // Sói cần biết vì sao đêm nay không cắn
        if (['cupid', 'piper', 'sleuth'].includes(job)) s.act.max = 2;
        if (job === 'guard') s.act.last = this.lastGuard;
        if (job === 'hush') s.act.last = this.lastHush;
        if (job === 'witch') Object.assign(s.act, { bites: this.heal || this.n.heal.length ? this.n.bites : [], heal: this.heal, poison: this.poison, healed: this.n.heal[0], poisoned: this.n.poison });
      }
    }
    if (this.ph === 'news') s.dead = d.dead;
    if (this.ph === 'hunt') s.hunter = d.id;
    if (this.ph === 'vote') Object.assign(s, { cand: d.cand, mine: d.v[me.id] });
    if (this.ph === 'tally') Object.assign(s, { row: d.row.map(r => ({ id: r.id, n: r.n, x: r.x || undefined, m: r.m || undefined, by: this.opt.vote === 'open' ? r.by : undefined })), top: d.top });
    if (this.ph === 'plea') Object.assign(s, { accused: d.id, mine: d.v[me.id] });
    if (end) Object.assign(s, { win: d.win, log: this.log });
    return s;
  }

  /* ---------- Máy chơi thay ---------- */
  runBots() {
    if (!this.playing) return;
    const later = (f, lo = 1500, hi = 7000) => this.bots.push(setTimeout(() => { try { f(); } catch (e) { if (!(e instanceof Oops)) console.error('Lỗi khi máy chơi:', e); /* máy chọn sai thì bỏ lượt */ } }, (lo + rnd(hi - lo)) / SPEED));
    const bots = this.ps.filter(p => p.bot && p.alive && !p.left), ph = this.ph;
    if (ph === 'hunt' && this.get(this.d.id).bot) later(() => this.shoot(pickOne(this.alive()).id));
    for (const b of bots) {
      const foes = () => this.alive().filter(p => p.id !== b.id && !(this.evil(b) && this.isWolf(p)));
      if (ph === 'deal') later(() => { b.ready = true; this.changed(); this.check(); }, 300, 1500);
      if (ph === 'night' || ph === 'witch') later(() => {
        const job = this.job(b), hex = job === 'wolf' && b.role === 'hex' && !this.hexed && !rnd(3); let pick = [pickOne(foes()).id], heal, peek;
        if (job === 'sleuth') pick = shuffle(this.alive().filter(p => p !== b)).slice(0, 2).map(p => p.id);
        if (job === 'hush') pick = shuffle(this.alive().filter(p => p !== b && p.id !== this.lastHush)).slice(0, 1).map(p => p.id);
        if ((job === 'priest' && rnd(4)) || (job === 'roam' && rnd(2))) pick = [];
        if (job === 'girl') { pick = []; peek = rnd(2) === 0; }
        if (job === 'piper') pick = shuffle(this.alive().filter(p => p !== b && !p.charm)).slice(0, 2).map(p => p.id);
        if (job === 'raven' && !rnd(3)) pick = [];
        if (job === 'wolf') { const mates = this.alive().filter(p => this.isWolf(p) && p !== b).flatMap(p => this.n.acts['night' + p.id]?.pick || []); if (mates.length) pick = [mates[0]]; }
        if (job === 'cupid') pick = shuffle(this.alive()).slice(0, 2).map(p => p.id);
        if (job === 'guard') pick = [pickOne(this.alive().filter(p => p.id !== this.lastGuard)).id];
        if (job === 'witch') { heal = rnd(2) ? this.n.bites[0] : undefined; if (rnd(3)) pick = []; }
        this.act(b, { pick, heal, peek, hex, done: true });
      }, ...(ph === 'night' && this.isWolf(b) ? [7000, 14000] : [2000, 9000]));
      if (ph === 'vote') later(() => {
        const ok = this.d.cand.filter(i => foes().some(p => p.id === i)); if (!ok.length) return this.vote(b, 0);
        const known = b.role === 'seer' && ok.find(i => b.notes.some(n => n.endsWith(`: ${this.nm(i)} là Ma sói`)));
        const said = Object.values(this.d.v).filter(i => ok.includes(i)); this.vote(b, known || (said.length && rnd(3) ? pickOne(said) : pickOne(ok)));
      }, 3000, 12000);
      if (ph === 'plea' && b.id !== this.d.id) later(() => this.command(b, 'judge', { yes: this.isWolf(this.get(this.d.id)) && this.evil(b) ? false : rnd(10) < 6 }), 4000, 12000);
    }
  }
  close() { clearTimeout(this.timer); this.bots.forEach(clearTimeout); }
}

module.exports = { Room, Oops, preset, SPEED, VER, NAME, PACK, EXTRA };
