'use strict';
/*
 * Luật chơi Bốn Mùa: đánh lá trùng mùa hoặc trùng số với lá trên bàn, ai hết bài trước thì thắng.
 * Máy chủ giữ toàn bộ bộ bài. view(me) chỉ gửi cho mỗi người bài của chính họ, nên không ai xem trộm được.
 */
const crypto = require('crypto');

const VER = 2; // phải bằng VER trong public/app.js
const SPEED = Math.max(1, Number(process.env.BONMUA_SPEED) || 1); // chỉ để thử nhanh: mọi đồng hồ chạy nhanh gấp bấy nhiêu lần
const MIN = 2, MAX = 8;
const SEASONS = ['Xuân', 'Hạ', 'Thu', 'Đông'];
const KIND = { skip: 'Nghỉ', rev: 'Quay', two: 'Rút 2', gift: 'Tặng', wild: 'Đổi mùa', storm: 'Bão', swap: 'Tráo bài' };
const WORTH = { skip: 10, rev: 10, two: 10, gift: 10, wild: 15, storm: 20, swap: 20 }; // điểm của lá còn trên tay khi hết ván; lá số tính đúng số
const BOTS = ['Mận', 'Đào', 'Sen', 'Cúc', 'Mai', 'Lan', 'Trúc', 'Quế'];
/** Các lựa chọn của chủ phòng; giá trị đầu tiên là mặc định. */
const OPT = { hand: [7, 5, 9], stack: [true, false], bounce: [true, false], until: [false, true], call: [true, false], time: [30, 15, 45, 60, 0] };

/* Bộ bài 100 lá. Mỗi mùa 23 lá: số 1 đến 8 hai lá mỗi số, 2 Nghỉ, 2 Quay, 2 Rút 2, 1 Tặng. Thêm 8 lá không mùa. */
const DECK = [];
for (let s = 0; s < 4; s++) {
  for (let n = 1; n <= 8; n++) DECK.push({ s, k: 'n', n }, { s, k: 'n', n });
  for (const k of ['skip', 'skip', 'rev', 'rev', 'two', 'two', 'gift']) DECK.push({ s, k });
}
for (const [k, c] of [['wild', 4], ['storm', 2], ['swap', 2]]) for (let j = 0; j < c; j++) DECK.push({ s: -1, k });
DECK.forEach((c, i) => { c.i = i; Object.freeze(c); });

class Oops extends Error {} // lỗi do người chơi (đánh sai lượt, sai lá): báo lại cho họ, không phải lỗi máy chủ

const rnd = n => crypto.randomInt(n);
const pickOne = a => a[rnd(a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const now = () => Date.now();
const clean = (s, n) => String(s ?? '').normalize('NFC').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, n); // chữ người chơi gõ vào
const worth = c => c.k === 'n' ? c.n : WORTH[c.k];
const label = c => c.k === 'n' ? `${c.n} ${SEASONS[c.s]}` : c.s < 0 ? KIND[c.k] : `${KIND[c.k]} ${SEASONS[c.s]}`;
const isSeason = v => Number.isInteger(v) && v >= 0 && v < 4;

class Room {
  /** timers: false thì phòng không tự hẹn giờ (dùng cho bài kiểm tra, tự gọi auto() từng lượt). */
  constructor(code, { timers = true } = {}) {
    this.code = code; this.ps = []; this.v = 1; this.waiters = new Set(); this.touched = now(); this.nextId = 1; this.timers = timers;
    this.opt = Object.fromEntries(Object.entries(OPT).map(([k, v]) => [k, v[0]]));
    this.msgs = []; this.mid = 0; this.round = 0; this.ph = 'lobby'; this.jobs = new Set(); this.eid = 0; this.lid = 0;
    this.clear();
  }

  /* ---------- Người trong phòng ---------- */
  get host() { return this.ps.find(p => p.host); }
  get cur() { return this.ps.find(p => p.id === this.turn); }
  get top() { return DECK[this.pile[this.pile.length - 1]]; }
  /** Người đang có mặt trong ván. Ai vào giữa ván thì ngồi xem (wait) đến ván sau. */
  seats() { return this.ps.filter(p => !p.wait); }
  byToken(t) { return this.ps.find(p => p.token && p.token === t); }
  online(p) { return p.bot || p.polls > 0 || now() - p.seen < 12000; }

  add(name, bot) {
    name = clean(name, 20);
    if (!name) throw new Oops('Bạn chưa nhập tên.');
    const same = this.ps.find(p => p.name.toLowerCase() === name.toLowerCase());
    if (same) { // rớt mạng, đổi máy: vào lại bằng đúng tên cũ
      if (bot || same.bot || this.online(same)) throw new Oops(`Trong phòng đã có người tên ${same.name}. Bạn thử tên khác nhé.`);
      same.token = crypto.randomBytes(16).toString('hex'); same.seen = now(); this.changed(); return same;
    }
    if (this.ps.length >= MAX) throw new Oops(`Phòng đã đủ ${MAX} người.`);
    const p = { id: this.nextId++, name, bot: !!bot, token: bot ? null : crypto.randomBytes(16).toString('hex'), seen: now(), polls: 0, host: !bot && !this.host, wait: this.ph === 'play', hand: [], said: false, risk: false, pre: false, pts: 0, wins: 0 };
    this.ps.push(p); this.changed(); return p;
  }
  addBot() { const used = this.ps.map(p => p.name.toLowerCase()), n = BOTS.find(b => !used.includes(b.toLowerCase())); if (!n) throw new Oops('Đã đủ máy rồi.'); return this.add(n, true); }

  remove(p) {
    if (!this.ps.includes(p)) return;
    const playing = this.ph === 'play' && !p.wait, next = playing && this.cur === p ? this.after(p, 1) : null;
    this.ps = this.ps.filter(x => x !== p); p.token = null;
    if (p.host) { p.host = false; const h = this.ps.find(x => !x.bot && this.online(x)) || this.ps.find(x => !x.bot); if (h) h.host = true; }
    if (playing) {
      this.deck.unshift(...p.hand); p.hand = []; this.note(`${p.name} rời ván, bài của ${p.name} về đáy chồng rút.`); // bài trả về chồng rút để bộ bài không hụt
      if (!this.ps.some(x => !x.bot)) { this.clear(); this.ph = 'lobby'; } // không còn người thật: dừng ván, không để máy tự chơi mãi
      else if (this.seats().length < MIN) this.finish(this.seats()[0], true);
      else if (next) { this.turn = next.id; this.drew = null; this.arm(); }
    }
    this.changed();
  }

  /* ---------- Đồng bộ ---------- */
  changed() { this.v++; this.touched = now(); for (const w of [...this.waiters]) w(); }
  note(t) { this.log.push({ n: ++this.lid, t }); if (this.log.length > 60) this.log.shift(); }
  /** Chạy một việc hẹn giờ; lỗi của người chơi thì bỏ qua, lỗi lạ thì in ra chứ không nuốt mất. */
  safe(f) { try { f(); } catch (e) { if (!(e instanceof Oops)) console.error('Lỗi trong ván:', e); } }
  later(ms, f) { if (!this.timers) return; const t = setTimeout(() => { this.jobs.delete(t); this.safe(f); }, ms / SPEED); this.jobs.add(t); }
  close() { clearTimeout(this.timer); this.jobs.forEach(clearTimeout); this.jobs.clear(); }
  clear() {
    this.close(); this.deck = []; this.pile = []; this.season = 0; this.dir = 1; this.turn = null; this.pend = 0; this.drew = null; this.stuck = 0; this.log = []; this.ev = null; this.res = null; this.due = 0;
    for (const p of this.ps) { p.hand = []; p.said = p.risk = p.pre = false; }
  }
  /** Máy chủ gọi khi có người vừa rớt mạng hay vừa vào lại: người rớt mạng không được giữ cả bàn chờ lâu. */
  check() { const p = this.cur; if (this.ph === 'play' && p && !p.bot && !this.online(p) && (!this.due || this.due - now() > 8000 / SPEED)) { this.arm(8000); this.changed(); } }

  /* ---------- Lượt chơi ---------- */
  /** Người đứng sau p n bước theo chiều đang đánh. */
  after(p, n) { const a = this.seats(), i = a.indexOf(p); return a[(((i + this.dir * n) % a.length) + a.length) % a.length]; }
  step(n = 1) { for (const p of this.ps) p.pre = false; this.turn = this.after(this.cur, n).id; this.drew = null; this.arm(); }
  /** Hẹn giờ cho lượt hiện tại: máy thì tự đánh sau một nhịp, người thì hết giờ sẽ tự rút. */
  arm(ms) {
    clearTimeout(this.timer); this.due = 0; if (this.ph !== 'play') return;
    const p = this.cur;
    if (p.bot) { // có người vừa quên báo thì máy đánh chậm lại một nhịp, để cả bàn còn kịp bắt
      if (this.timers) this.timer = setTimeout(() => this.safe(() => this.auto(p)), (this.ps.some(x => x.risk && x !== p) ? 2800 + rnd(600) : 900 + rnd(900)) / SPEED); return;
    }
    ms ??= this.online(p) ? this.opt.time * 1000 : 8000;
    if (!ms) return; // chủ phòng chọn không giới hạn giờ
    this.due = now() + ms / SPEED; if (this.timers) this.timer = setTimeout(() => this.safe(() => this.idle(p)), ms / SPEED);
  }
  /** Hết giờ: tự rút bài rồi bỏ lượt. */
  idle(p) {
    if (this.ph !== 'play' || this.cur !== p) return;
    if (!this.opt.time && this.online(p)) { this.due = 0; this.changed(); return; } // không giới hạn giờ và người này đã vào lại
    this.note(`${p.name} hết giờ.`);
    if (this.drew === null) this.draw(p);
    if (this.ph === 'play' && this.cur === p && this.drew !== null) this.pass(p);
  }
  /** Những lá đỡ được phạt Rút 2 theo lựa chọn của chủ phòng. */
  outs() { return [this.opt.stack && 'Rút 2', this.opt.bounce && 'Quay'].filter(Boolean).join(' hoặc '); }
  mine(p) { if (this.ph !== 'play') throw new Oops('Ván chưa bắt đầu.'); if (this.cur !== p) throw new Oops('Chưa đến lượt bạn.'); }
  /** Lá i có đánh được lúc này không (xét cho người đang đến lượt). */
  ok(i) {
    const c = DECK[i], t = this.top;
    if (this.drew !== null && i !== this.drew) return false; // đã rút thì chỉ được đánh đúng lá vừa rút
    if (this.pend) return (this.opt.stack && c.k === 'two') || (this.opt.bounce && c.k === 'rev'); // đang bị phạt: đỡ bằng Rút 2 (cộng dồn) hoặc Quay (dội ngược), mùa nào cũng được
    if (c.s < 0) return true;
    return c.s === this.season || (c.k === 'n' ? t.k === 'n' && t.n === c.n : t.k === c.k);
  }
  /** p rút n lá. Hết chồng rút thì xáo chồng đã đánh (trừ lá trên cùng) làm chồng rút mới. */
  take(p, n) {
    const got = [];
    while (got.length < n) {
      if (!this.deck.length) { if (this.pile.length < 2) break; const top = this.pile.pop(); this.deck = shuffle(this.pile); this.pile = [top]; this.note('Hết chồng rút: xáo các lá đã đánh làm chồng rút mới.'); }
      got.push(this.deck.pop());
    }
    p.hand.push(...got); return got;
  }
  /** Ai không còn đúng một lá thì lời báo cũ hết hiệu lực. */
  tidy() { for (const p of this.ps) if (p.hand.length !== 1) p.said = p.risk = false; }
  /** p vừa hành động: hết cơ hội bắt những người quên báo trước đó. */
  shut(p) { for (const x of this.ps) if (x !== p) x.risk = false; }

  start() {
    if (this.ps.length < MIN) throw new Oops(`Cần ít nhất ${MIN} người. Thiếu thì thêm người máy.`);
    this.clear(); this.round++; for (const p of this.ps) p.wait = false;
    let d, k; do { d = shuffle(DECK.map(c => c.i)); for (const p of this.ps) p.hand = d.splice(0, this.opt.hand); k = d.findIndex(i => DECK[i].k === 'n'); } while (k < 0); // lá mở đầu luôn là một lá số
    const first = d.splice(k, 1)[0]; this.pile = [first]; this.deck = d; this.season = DECK[first].s;
    this.turn = this.ps[(this.round - 1) % this.ps.length].id; this.ph = 'play';
    this.note(`Ván ${this.round} bắt đầu. ${this.cur.name} đi trước.`); this.ev = { n: ++this.eid, a: 'start' };
    this.arm(); this.changed();
  }

  play(p, q) {
    this.mine(p);
    const i = Number(q.card), c = DECK[i];
    if (!Number.isInteger(i) || !p.hand.includes(i)) throw new Oops('Bạn không có lá này.');
    if (!this.ok(i)) throw new Oops(this.drew !== null ? 'Sau khi rút, bạn chỉ được đánh đúng lá vừa rút.' : this.pend ? `Bạn phải đỡ bằng một lá ${this.outs()}, hoặc rút ${this.pend} lá.` : 'Lá này không hợp với lá trên bàn.');
    const rest = p.hand.filter(x => x !== i), last = !rest.length, called = q.call === true || p.pre;
    let season = c.s, tg = null, give = null; // kiểm tra hết các lựa chọn trước khi đụng vào ván
    if (c.s < 0) { season = last && !isSeason(q.season) ? this.season : q.season; if (!isSeason(season)) throw new Oops('Bạn chưa chọn mùa.'); }
    if ((c.k === 'swap' || c.k === 'gift') && !last) { tg = this.seats().find(x => x.id === Number(q.target) && x !== p); if (!tg) throw new Oops('Bạn chưa chọn người.'); }
    if (c.k === 'gift' && !last) { give = Number(q.give); if (!rest.includes(give)) throw new Oops('Bạn chưa chọn lá để tặng.'); }

    this.shut(p); p.hand = rest; this.pile.push(i); this.season = season; this.stuck = 0;
    const nx = this.after(p, 1); let jump = 1, t = `${p.name} đánh ${label(c)}`;
    if (c.s < 0 && !last) t += `, chọn mùa ${SEASONS[season]}`;
    if (last) { /* lá cuối cùng: thắng ngay, không cần hiệu ứng */ }
    else if (c.k === 'skip') { jump = 2; t += `: ${nx.name} mất lượt`; }
    else if (c.k === 'rev') {
      this.dir = -this.dir;
      if (this.pend) t += `: dội ngược ${this.pend} lá phạt về ${this.after(p, 1).name}`; // đỡ Rút 2: chiều đã đảo nên người kế tiếp chính là người vừa đánh Rút 2
      else { if (this.seats().length === 2) jump = 2; t += ': đảo chiều'; } // hai người thì Quay cũng là Nghỉ
    }
    else if (c.k === 'two') {
      if (this.opt.stack || this.opt.bounce) { this.pend += 2; t += this.pend > 2 ? `: cộng dồn thành ${this.pend} lá` : `: ${nx.name} phải rút 2 lá hoặc đỡ bằng ${this.outs()}`; } // phạt treo lại để người kế tiếp có cơ hội đỡ
      else { this.take(nx, 2); jump = 2; t += `: ${nx.name} rút 2 lá và mất lượt`; }
    }
    else if (c.k === 'gift') { p.hand = p.hand.filter(x => x !== give); tg.hand.push(give); t += `: tặng ${tg.name} một lá`; }
    else if (c.k === 'storm') { for (const x of this.seats()) if (x !== p) this.take(x, 1); t += ': những người khác rút 1 lá'; }
    else if (c.k === 'swap') { [p.hand, tg.hand] = [tg.hand, p.hand]; t += `: tráo bài với ${tg.name}`; }
    this.note(t + '.'); this.ev = { n: ++this.eid, a: 'play', by: p.id, c: i, to: tg?.id }; this.tidy();
    if (!p.hand.length) return this.finish(p);
    if (c.k === 'swap') { for (const x of [p, tg]) if (x.hand.length === 1) x.said = true; } // bài đổi chủ: không ai bị bắt lỗi quên báo
    else if (p.hand.length === 1 && this.opt.call) {
      if (called) { p.said = true; this.note(`${p.name} báo: còn một lá!`); }
      else { p.risk = true; this.watch(p); }
    }
    this.step(jump); this.changed();
  }

  draw(p) {
    this.mine(p);
    if (this.drew !== null) throw new Oops('Bạn đã rút rồi. Đánh lá vừa rút hoặc bỏ lượt.');
    this.shut(p); p.pre = false;
    if (this.pend) { // không đỡ: chịu phạt và mất lượt
      const got = this.take(p, this.pend); this.pend = 0; this.tidy(); if (got.length) this.stuck = 0;
      this.note(`${p.name} rút ${got.length} lá và mất lượt.`); this.ev = { n: ++this.eid, a: 'draw', by: p.id, k: got.length };
      this.step(1); return this.changed();
    }
    const got = [];
    do { const g = this.take(p, 1); if (!g.length) break; got.push(g[0]); } while (this.opt.until && !this.ok(got[got.length - 1]) && got.length < 30);
    this.tidy(); this.ev = { n: ++this.eid, a: 'draw', by: p.id, k: got.length };
    if (!got.length) {
      this.note(`${p.name} không còn bài để rút, bỏ lượt.`);
      if (++this.stuck >= this.seats().length) return this.finish(null); // cả bàn không ai đánh được, cũng không còn bài để rút
    } else { this.stuck = 0; this.note(`${p.name} rút ${got.length > 1 ? got.length + ' lá' : 'một lá'}.`); }
    const c = got[got.length - 1];
    if (got.length && this.ok(c)) { // lá vừa rút đánh được: người chơi chọn đánh hoặc giữ
      this.drew = c;
      if (p.bot) this.arm(); else if (this.due && this.due - now() < 6000 / SPEED) this.arm(6000);
    } else this.step(1);
    this.changed();
  }

  pass(p) {
    this.mine(p);
    if (this.drew === null) throw new Oops('Bạn phải đánh hoặc rút một lá trước.');
    this.note(`${p.name} giữ lá vừa rút.`); this.step(1); this.changed();
  }

  /** Báo còn một lá. Báo trước cũng được: khi đang đến lượt và trên tay còn hai lá. */
  call(p) {
    if (this.ph !== 'play' || !this.opt.call || p.wait) throw new Oops('Lúc này chưa cần báo.');
    if (p.hand.length === 1) { if (p.said) throw new Oops('Bạn đã báo rồi.'); p.said = true; p.risk = false; this.note(`${p.name} báo: còn một lá!`); }
    else if (p.hand.length === 2 && this.cur === p) p.pre = true;
    else throw new Oops('Chỉ báo khi bạn sắp còn một lá.');
    this.changed();
  }
  /** Bắt người còn một lá mà quên báo: người đó rút 2 lá. */
  catch(p, q) {
    const t = this.seats().find(x => x.id === Number(q.id));
    if (this.ph !== 'play' || !t || t === p || p.wait) throw new Oops('Không bắt được.');
    if (!t.risk) throw new Oops(`Chậm mất rồi, không bắt được ${t.name} nữa.`);
    const got = this.take(t, 2); this.tidy(); t.risk = false;
    this.note(`${p.name} bắt ${t.name} quên báo: ${t.name} rút ${got.length} lá.`); this.ev = { n: ++this.eid, a: 'catch', by: p.id, to: t.id }; this.changed();
  }
  /** p vừa còn một lá mà chưa báo. Máy quên thì lát sau tự nhớ ra; người quên thì có khi bị máy bắt. */
  watch(p) {
    const bots = this.seats().filter(x => x.bot && x !== p);
    if (p.bot) this.later(1800 + rnd(1800), () => { if (p.risk) this.call(p); });
    else if (bots.length && rnd(100) < 60) this.later(1300 + rnd(1300), () => { if (p.risk) this.catch(pickOne(bots), { id: p.id }); });
  }

  /** Hết ván. w = null: cả bàn kẹt bài, người ít điểm trên tay nhất thắng. short: ván dừng vì thiếu người, không tính điểm. */
  finish(w, short) {
    this.close(); this.due = 0; this.ph = 'end'; this.drew = null; this.pend = 0;
    const seats = this.seats(), val = p => p.hand.reduce((a, i) => a + worth(DECK[i]), 0), stale = !w;
    if (!w) w = [...seats].sort((a, b) => val(a) - val(b) || a.hand.length - b.hand.length)[0];
    const pts = seats.reduce((a, p) => a + (p === w ? 0 : val(p)), 0);
    if (!short) { w.wins++; w.pts += pts; }
    this.res = { win: w.id, name: w.name, pts, stale, short: !!short, rows: seats.map(p => ({ id: p.id, name: p.name, hand: [...p.hand], val: val(p) })) };
    this.note(short ? `Ván dừng vì không đủ người.` : stale ? `Cả bàn kẹt bài. ${w.name} ít điểm trên tay nhất nên thắng, được ${pts} điểm.` : `${w.name} hết bài và thắng ván ${this.round}, được ${pts} điểm.`);
    this.ev = { n: ++this.eid, a: 'end', by: w.id }; this.changed();
  }

  /** Đánh thay p một nước: dùng cho người máy (và cho bài kiểm tra). */
  auto(p) {
    if (this.ph !== 'play' || this.cur !== p) return;
    const can = p.hand.filter(i => this.ok(i));
    const others = this.seats().filter(x => x !== p), low = [...others].sort((a, b) => a.hand.length - b.hand.length)[0], nx = this.after(p, 1);
    const count = [0, 0, 0, 0]; for (const i of p.hand) if (DECK[i].s >= 0) count[DECK[i].s]++;
    const score = i => {
      const c = DECK[i]; let v = worth(c) + (c.s >= 0 ? count[c.s] * 2 : 0); // bỏ lá nặng điểm trước, giữ mùa mình đang nhiều bài
      if (c.s < 0) v = p.hand.length <= 3 ? 30 : 1; // lá không mùa để dành, trừ khi sắp hết bài
      if (['skip', 'two'].includes(c.k) && nx.hand.length <= 2) v += 25; // chặn người sắp hết bài
      if (c.k === 'storm' && low.hand.length <= 2) v += 20;
      if (c.k === 'swap') v = low.hand.length < p.hand.length - 1 ? 40 : -5; // chỉ tráo khi được bài ít hơn
      return v + rnd(3);
    };
    const best = can.map(i => [score(i), i]).sort((a, b) => b[0] - a[0])[0];
    if (!best || (best[0] < 0 && this.drew === null && !this.pend)) {
      if (this.drew !== null) return this.pass(p);
      this.draw(p); if (!this.timers && this.ph === 'play' && this.cur === p && this.drew !== null) this.auto(p); // có hẹn giờ thì arm() đã hẹn nước tiếp theo
      return;
    }
    const i = best[1], c = DECK[i], rest = p.hand.filter(x => x !== i), q = { card: i, call: rest.length === 1 && rnd(100) < 85 };
    if (c.s < 0) { const cn = [0, 0, 0, 0]; for (const x of rest) if (DECK[x].s >= 0) cn[DECK[x].s]++; const m = Math.max(...cn); q.season = pickOne([0, 1, 2, 3].filter(s => cn[s] === m)); }
    if (c.k === 'swap' || c.k === 'gift') q.target = low.id;
    if (c.k === 'gift' && rest.length) q.give = [...rest].sort((a, b) => (DECK[b].s < 0 ? -1 : worth(DECK[b])) - (DECK[a].s < 0 ? -1 : worth(DECK[a])))[0]; // tặng lá nặng điểm nhất, giữ lại lá không mùa
    this.play(p, q);
  }

  /* ---------- Lệnh từ người chơi ---------- */
  command(p, a, q) {
    const host = () => { if (!p.host) throw new Oops('Chỉ chủ phòng làm được việc này.'); };
    const idle = () => { host(); if (this.ph === 'play') throw new Oops('Ván đang chơi, chờ hết ván nhé.'); };
    switch (a) {
      case 'play': return this.play(p, q);
      case 'draw': return this.draw(p);
      case 'pass': return this.pass(p);
      case 'call': return this.call(p);
      case 'catch': return this.catch(p, q);
      case 'start': idle(); return this.start();
      case 'bot': idle(); this.addBot(); return;
      case 'opt': { idle(); if (!Object.hasOwn(OPT, q.k) || !OPT[q.k].includes(q.v)) throw new Oops('Lựa chọn không hợp lệ.'); this.opt[q.k] = q.v; return this.changed(); }
      case 'kick': { host(); const t = this.ps.find(x => x.id === Number(q.id)); if (!t || t === p) throw new Oops('Không tìm thấy người này.'); return this.remove(t); }
      case 'host': { host(); const t = this.ps.find(x => x.id === Number(q.id)); if (!t || t === p || t.bot) throw new Oops('Không trao quyền cho người này được.'); p.host = false; t.host = true; return this.changed(); }
      case 'lobby': { host(); this.clear(); this.ph = 'lobby'; for (const x of this.ps) x.wait = false; return this.changed(); } // dừng ván (nếu đang chơi) và về phòng chờ
      case 'chat': {
        const t = clean(q.text, 240); if (!t) return;
        if (now() - (p.spoke || 0) < 300) throw new Oops('Nhắn chậm lại một chút nhé.'); p.spoke = now();
        this.msgs.push({ id: ++this.mid, by: p.id, name: p.name, t }); if (this.msgs.length > 60) this.msgs.shift(); return this.changed();
      }
      case 'leave': return this.remove(p);
      default: throw new Oops('Lệnh không hợp lệ.');
    }
  }

  /** Những gì người chơi me được thấy. Bài của người khác chỉ lộ ra khi hết ván. */
  view(me) {
    const play = this.ph === 'play', my = play && this.turn === me.id;
    return {
      ver: VER, v: this.v, code: this.code, ph: this.ph, round: this.round, opt: this.opt, min: MIN, max: MAX,
      ps: this.ps.map(p => ({ id: p.id, name: p.name, bot: p.bot, host: p.host, on: this.online(p), wait: p.wait, n: p.hand.length, said: p.said, risk: p.risk, pts: p.pts, wins: p.wins })),
      me: { id: me.id, host: me.host, wait: me.wait, pre: me.pre, drew: my ? this.drew : null, hand: me.hand.map(i => ({ ...DECK[i], ok: my && this.ok(i) })) },
      top: this.pile.length ? this.top : null, season: this.season, dir: this.dir, turn: this.turn, pend: this.pend, deck: this.deck.length,
      left: this.due ? Math.max(0, this.due - now()) : null, log: this.log.slice(-30), ev: this.ev, msgs: this.msgs,
      res: this.ph === 'end' && this.res ? { ...this.res, rows: this.res.rows.map(r => ({ ...r, hand: r.hand.map(i => DECK[i]) })) } : null,
    };
  }
}

module.exports = { Room, Oops, SPEED, VER, DECK, SEASONS, KIND, OPT, MIN, MAX, worth, label };
