'use strict';
/* Kiểm tra luật Bốn Mùa: các tình huống cụ thể, rồi cho máy tự chơi nhiều ván và soi từng nước. Chạy: node test.js */
const assert = require('assert'), fs = require('fs'), path = require('path');
const { Room, Oops, VER, DECK, KIND, OPT, MIN, MAX, worth, label } = require('./game');

let bugs = 0; const err = console.error; console.error = (...a) => { bugs++; err(...a); }; // lỗi lạ trong ván được in ra: đếm lại để không lọt

/* ---------- Dụng cụ ---------- */
const find = (s, k, n, skip = 0) => DECK.filter(c => c.s === s && c.k === k && (k !== 'n' || c.n === n))[skip].i;
const N = (s, n, skip) => find(s, 'n', n, skip), K = (k, s = -1, skip) => find(s, k, undefined, skip);
const oops = (f, re) => assert.throws(f, e => e instanceof Oops && (!re || re.test(e.message)), 'phải báo lỗi cho người chơi');
/** Bàn n người (không hẹn giờ), chia bài theo ý: hands[i] là bài của người i, top là lá trên bàn; lá còn lại nằm ở chồng rút. */
function table(n, hands, top, opt = {}) {
  const r = new Room('00000', { timers: false }); for (let i = 0; i < n; i++) r.add('P' + (i + 1));
  Object.assign(r.opt, opt); r.start();
  const used = new Set([...hands.flat(), top]); assert.strictEqual(used.size, hands.flat().length + 1, 'bài chia trùng nhau');
  r.ps.forEach((p, i) => { p.hand = [...hands[i]]; }); r.pile = [top]; r.season = DECK[top].s; r.deck = DECK.map(c => c.i).filter(i => !used.has(i));
  r.turn = r.ps[0].id; r.dir = 1; r.pend = 0; r.drew = null;
  return r;
}
/** Đưa lá i lên đầu chồng rút. */
const lift = (r, i) => { r.deck.splice(r.deck.indexOf(i), 1); r.deck.push(i); };
/** Bộ bài luôn đủ 100 lá, không lá nào ở hai nơi. */
function whole(r) {
  const all = [...r.deck, ...r.pile, ...r.ps.flatMap(p => p.hand)];
  assert.strictEqual(all.length, DECK.length, 'thiếu hoặc thừa bài'); assert.strictEqual(new Set(all).size, DECK.length, 'có lá bị nhân đôi');
}
/** Không ai thấy bài của người khác khi ván còn chơi. */
function secret(r) {
  for (const p of r.ps) {
    const v = r.view(p), s = JSON.stringify(v);
    assert.deepStrictEqual(v.me.hand.map(c => c.i), p.hand, 'bài của mình phải đúng');
    assert.ok(v.ps.every(o => !('hand' in o)), 'danh sách người chơi không được kèm bài');
    if (r.ph === 'play') { assert.strictEqual(v.res, null); assert.ok(!s.includes('"deck":['), 'không được gửi chồng rút'); if (r.turn !== p.id) assert.ok(v.me.hand.every(c => !c.ok) && v.me.drew === null, 'chưa đến lượt thì không lá nào đánh được'); }
    for (const o of v.ps) assert.strictEqual(o.n, r.ps.find(x => x.id === o.id).hand.length);
  }
}

/* ---------- Bộ bài ---------- */
assert.strictEqual(DECK.length, 100);
for (let s = 0; s < 4; s++) { const c = DECK.filter(x => x.s === s); assert.strictEqual(c.length, 23); assert.strictEqual(c.filter(x => x.k === 'n').length, 16); assert.strictEqual(c.filter(x => x.k === 'gift').length, 1); }
assert.deepStrictEqual(['wild', 'storm', 'swap'].map(k => DECK.filter(c => c.k === k && c.s === -1).length), [4, 2, 2]);
assert.ok(DECK.every((c, i) => c.i === i && worth(c) > 0 && label(c)));
assert.strictEqual(label(DECK[N(0, 5)]), '5 Xuân'); assert.strictEqual(label(DECK[K('skip', 3)]), 'Nghỉ Đông'); assert.strictEqual(label(DECK[K('swap')]), 'Tráo bài');

/* ---------- Trùng mùa, trùng số, trùng loại ---------- */
{
  const r = table(3, [[N(0, 5), N(1, 3), N(2, 7), K('skip', 1), K('wild')], [N(1, 1), N(1, 2)], [N(2, 1), N(2, 2)]], N(0, 3));
  const [a, b] = r.ps;
  oops(() => r.play(b, { card: N(1, 1) }), /Chưa đến lượt/);
  oops(() => r.play(a, { card: N(2, 7) }), /không hợp/);            // khác mùa, khác số
  oops(() => r.play(a, { card: K('skip', 1) }), /không hợp/);       // lá chức năng khác mùa
  oops(() => r.play(a, { card: N(3, 3) }), /không có lá/);          // lá không ở trên tay
  oops(() => r.play(a, { card: 'abc' }), /không có lá/);
  assert.deepStrictEqual(r.view(a).me.hand.map(c => c.ok), [true, true, false, false, true]);
  r.play(a, { card: N(1, 3) });                                      // trùng số, khác mùa
  assert.strictEqual(r.season, 1); assert.strictEqual(r.cur, b); whole(r); secret(r);
  r.play(b, { card: N(1, 1) }); assert.strictEqual(r.cur, r.ps[2]);
}
{ // lá chức năng đè lên lá cùng loại khác mùa
  const r = table(3, [[K('skip', 2), N(3, 1)], [N(1, 1), N(1, 2)], [N(2, 1), N(2, 2)]], K('skip', 0));
  r.play(r.ps[0], { card: K('skip', 2) }); assert.strictEqual(r.season, 2); assert.strictEqual(r.cur, r.ps[2]); // người kế mất lượt
}

/* ---------- Nghỉ, Quay ---------- */
{
  const r = table(4, [[K('rev', 0), N(0, 1), N(0, 2)], [N(1, 1), N(1, 2)], [N(2, 1), N(2, 2)], [N(0, 4), K('rev', 3), N(3, 2)]], N(0, 3));
  r.play(r.ps[0], { card: K('rev', 0) }); assert.strictEqual(r.dir, -1); assert.strictEqual(r.cur, r.ps[3]); // đảo chiều: người ngồi trước đi tiếp
  r.play(r.ps[3], { card: K('rev', 3) }); assert.strictEqual(r.dir, 1); assert.strictEqual(r.cur, r.ps[0]);
}
{ // hai người: Quay và Nghỉ đều cho mình đi tiếp
  const r = table(2, [[K('rev', 0), K('skip', 0), N(0, 1), N(0, 2)], [N(1, 1), N(1, 2)]], N(0, 3));
  r.play(r.ps[0], { card: K('rev', 0) }); assert.strictEqual(r.cur, r.ps[0]);
  r.play(r.ps[0], { card: K('skip', 0) }); assert.strictEqual(r.cur, r.ps[0]);
  r.play(r.ps[0], { card: N(0, 1) }); assert.strictEqual(r.cur, r.ps[1]);
}

/* ---------- Rút 2: cộng dồn và không cộng dồn ---------- */
{
  const r = table(3, [[K('two', 0), N(0, 1), N(0, 2)], [K('two', 1), N(1, 1), N(0, 5)], [N(2, 1), N(2, 2), K('wild')]], N(0, 3));
  const [a, b, c] = r.ps;
  r.play(a, { card: K('two', 0) }); assert.strictEqual(r.pend, 2); assert.strictEqual(r.cur, b);
  oops(() => r.play(b, { card: N(0, 5) }), /Rút 2 hoặc Quay, hoặc rút 2 lá/);  // đang bị phạt: lá thường không đỡ được
  r.play(b, { card: K('two', 1) }); assert.strictEqual(r.pend, 4); assert.strictEqual(r.cur, c);
  oops(() => r.play(c, { card: K('wild'), season: 0 }), /Rút 2 hoặc Quay, hoặc rút 4 lá/); // lá không mùa cũng không đỡ được
  assert.ok(r.view(c).me.hand.every(x => !x.ok));
  r.draw(c); assert.strictEqual(c.hand.length, 7); assert.strictEqual(r.pend, 0); assert.strictEqual(r.cur, a); whole(r); // rút 4 và mất lượt
}
{
  const r = table(3, [[K('two', 0), N(0, 1), N(0, 2)], [K('two', 1), N(1, 1)], [N(2, 1), N(2, 2)]], N(0, 3), { stack: false, bounce: false });
  r.play(r.ps[0], { card: K('two', 0) }); assert.strictEqual(r.pend, 0); assert.strictEqual(r.ps[1].hand.length, 4); assert.strictEqual(r.cur, r.ps[2]); whole(r);
}

/* ---------- Quay đỡ Rút 2: phạt dội ngược về người vừa đánh ---------- */
{
  const r = table(3, [[K('two', 0), K('two', 2), N(0, 1), N(0, 2)], [K('rev', 3), N(1, 1), N(1, 2)], [N(2, 1), N(2, 2)]], N(0, 3));
  const [a, b, c] = r.ps;
  r.play(a, { card: K('two', 0) });
  assert.deepStrictEqual(r.view(b).me.hand.map(x => x.ok), [true, false, false], 'Quay khác mùa vẫn đỡ được');
  r.play(b, { card: K('rev', 3) }); assert.strictEqual(r.dir, -1); assert.strictEqual(r.pend, 2); assert.strictEqual(r.cur, a, 'phạt quay về người vừa đánh Rút 2'); assert.strictEqual(r.season, 3);
  assert.match(r.log[r.log.length - 1].t, /dội ngược 2 lá phạt về P1/);
  r.play(a, { card: K('two', 2) }); assert.strictEqual(r.pend, 4); assert.strictEqual(r.cur, c, 'chiều đã đảo: sau a là c'); // a cộng dồn tiếp, phạt đi theo chiều mới
  r.draw(c); assert.strictEqual(c.hand.length, 6); assert.strictEqual(r.pend, 0); assert.strictEqual(r.cur, b); whole(r); secret(r);
}
{ // hai người: Quay dội phạt về đối thủ chứ không cho mình đi tiếp
  const r = table(2, [[K('two', 0), N(0, 1), N(0, 2)], [K('rev', 1), N(1, 1), N(1, 2)]], N(0, 3));
  const [a, b] = r.ps;
  r.play(a, { card: K('two', 0) }); r.play(b, { card: K('rev', 1) }); assert.strictEqual(r.cur, a); assert.strictEqual(r.pend, 2);
  r.draw(a); assert.strictEqual(a.hand.length, 4); assert.strictEqual(r.cur, b); whole(r);
}
{ // không cộng dồn nhưng cho Quay đỡ: Rút 2 khác không đỡ được, Quay thì được
  const r = table(3, [[K('two', 0), N(0, 1), N(0, 2)], [K('two', 1), K('rev', 1), N(1, 1)], [N(2, 1), N(2, 2)]], N(0, 3), { stack: false });
  const [a, b] = r.ps;
  r.play(a, { card: K('two', 0) }); assert.strictEqual(r.pend, 2);
  oops(() => r.play(b, { card: K('two', 1) }), /đỡ bằng một lá Quay, hoặc rút 2 lá/);
  r.play(b, { card: K('rev', 1) }); assert.strictEqual(r.cur, a); r.draw(a); assert.strictEqual(a.hand.length, 4); assert.strictEqual(r.pend, 0);
}
{ // tắt Quay đỡ: chỉ Rút 2 mới đỡ được
  const r = table(3, [[K('two', 0), N(0, 1), N(0, 2)], [K('rev', 0), N(1, 1), N(1, 2)], [N(2, 1), N(2, 2)]], N(0, 3), { bounce: false });
  r.play(r.ps[0], { card: K('two', 0) }); oops(() => r.play(r.ps[1], { card: K('rev', 0) }), /đỡ bằng một lá Rút 2, hoặc rút 2 lá/);
}

/* ---------- Lá không mùa: Đổi mùa, Bão, Tráo bài ---------- */
{
  const r = table(3, [[K('wild'), K('storm'), K('swap'), N(0, 1), N(0, 2)], [N(1, 1), N(1, 2)], [N(2, 1), N(2, 2), N(2, 3)]], N(3, 3));
  const [a, b, c] = r.ps;
  oops(() => r.play(a, { card: K('wild') }), /chưa chọn mùa/); oops(() => r.play(a, { card: K('wild'), season: 4 }), /chưa chọn mùa/); oops(() => r.play(a, { card: K('wild'), season: '1' }), /chưa chọn mùa/);
  r.play(a, { card: K('wild'), season: 1 }); assert.strictEqual(r.season, 1); assert.strictEqual(r.cur, b);
  r.play(b, { card: N(1, 1), season: 2 }); assert.strictEqual(r.season, 1, 'lá có mùa: lựa chọn mùa bị bỏ qua');
  oops(() => r.play(c, { card: N(2, 2) }), /không hợp/);
}
{
  const r = table(3, [[K('storm'), N(0, 1), N(0, 2)], [N(1, 1)], [N(2, 1), N(2, 2)]], N(3, 3));
  const [a, b, c] = r.ps; b.said = true;
  r.play(a, { card: K('storm'), season: 2 }); assert.deepStrictEqual([a, b, c].map(p => p.hand.length), [2, 2, 3]); assert.strictEqual(b.said, false); assert.strictEqual(r.cur, b); whole(r); // lên lại hai lá thì lời báo cũ hết hiệu lực
}
{
  const r = table(3, [[K('swap'), N(0, 1), N(0, 2), N(0, 4)], [N(1, 1), N(1, 2)], [N(2, 1)]], N(3, 3));
  const [a, b, c] = r.ps; c.said = true;
  oops(() => r.play(a, { card: K('swap'), season: 0 }), /chưa chọn người/); oops(() => r.play(a, { card: K('swap'), season: 0, target: a.id }), /chưa chọn người/); oops(() => r.play(a, { card: K('swap'), season: 0, target: 99 }), /chưa chọn người/);
  assert.strictEqual(a.hand.length, 4, 'chọn sai thì ván không được đổi gì');
  r.play(a, { card: K('swap'), season: 0, target: c.id });
  assert.deepStrictEqual(a.hand, [N(2, 1)]); assert.deepStrictEqual(c.hand, [N(0, 1), N(0, 2), N(0, 4)]);
  assert.ok(a.said && !a.risk, 'nhận về một lá do tráo thì không bị bắt lỗi quên báo'); assert.strictEqual(r.cur, b); whole(r);
}

/* ---------- Tặng ---------- */
{
  const r = table(3, [[K('gift', 0), N(1, 8), N(0, 2)], [N(1, 1), N(1, 2)], [N(2, 1), N(2, 2)]], N(0, 3));
  const [a, b, c] = r.ps;
  oops(() => r.play(a, { card: K('gift', 0) }), /chưa chọn người/); oops(() => r.play(a, { card: K('gift', 0), target: c.id }), /chưa chọn lá/); oops(() => r.play(a, { card: K('gift', 0), target: c.id, give: K('gift', 0) }), /chưa chọn lá/);
  r.play(a, { card: K('gift', 0), target: c.id, give: N(1, 8) });
  assert.deepStrictEqual(a.hand, [N(0, 2)]); assert.ok(c.hand.includes(N(1, 8))); assert.ok(a.risk, 'còn một lá mà chưa báo'); assert.strictEqual(r.cur, b); whole(r);
}
{ // đánh Tặng rồi tặng luôn lá cuối: hết bài, thắng
  const r = table(2, [[K('gift', 0), N(1, 8)], [N(1, 1), N(1, 2)]], N(0, 3));
  r.play(r.ps[0], { card: K('gift', 0), target: r.ps[1].id, give: N(1, 8) });
  assert.strictEqual(r.ph, 'end'); assert.strictEqual(r.res.win, r.ps[0].id); assert.strictEqual(r.res.pts, 1 + 2 + 8); whole(r);
}

/* ---------- Rút bài ---------- */
{
  const r = table(2, [[N(1, 1), N(1, 2)], [N(2, 1), N(2, 2)]], N(0, 3));
  const [a, b] = r.ps;
  oops(() => r.pass(a), /đánh hoặc rút/);
  lift(r, N(3, 8)); // đưa một lá không đánh được lên đầu chồng rút
  r.draw(a); assert.strictEqual(a.hand.length, 3); assert.strictEqual(r.cur, b, 'rút phải lá không đánh được thì mất lượt');
  lift(r, N(0, 7)); // lần này lá trên cùng đánh được
  r.draw(b); assert.strictEqual(r.cur, b); assert.strictEqual(r.drew, N(0, 7)); assert.strictEqual(r.view(b).me.drew, N(0, 7)); assert.strictEqual(r.view(a).me.drew, null);
  oops(() => r.draw(b), /đã rút rồi/);
  assert.deepStrictEqual(r.view(b).me.hand.filter(c => c.ok).map(c => c.i), [N(0, 7)]);
  oops(() => r.play(b, { card: N(2, 1) }), /đúng lá vừa rút/);
  r.pass(b); assert.strictEqual(r.cur, a); assert.strictEqual(r.drew, null); whole(r);
}
{ // rút đến khi có lá đánh được
  const r = table(2, [[N(1, 1), N(1, 2)], [N(2, 1), N(2, 2)]], N(0, 3), { until: true });
  const bad = [N(3, 5), N(3, 6), N(3, 7)], good = N(0, 6);
  r.deck = r.deck.filter(i => !bad.includes(i) && i !== good); r.deck.push(good, ...bad);
  r.draw(r.ps[0]); assert.strictEqual(r.ps[0].hand.length, 6); assert.strictEqual(r.drew, good); assert.strictEqual(r.cur, r.ps[0]);
  r.play(r.ps[0], { card: good }); assert.strictEqual(r.cur, r.ps[1]); whole(r);
}
{ // hết chồng rút: xáo các lá đã đánh, giữ lại lá trên cùng
  const r = table(2, [[N(1, 1), N(1, 2)], [N(2, 1), N(2, 2)]], N(0, 3));
  r.pile = [...r.deck, N(0, 3)]; r.deck = [];
  r.draw(r.ps[0]); assert.strictEqual(r.top.i, N(0, 3)); assert.strictEqual(r.pile.length, 1); assert.strictEqual(r.deck.length, 94); whole(r);
}
{ // không còn bài để rút, cả bàn kẹt: người ít điểm trên tay nhất thắng
  const r = table(3, [[N(1, 1)], [N(2, 8), N(2, 2)], [N(3, 1), N(3, 2)]], N(0, 3));
  r.deck = []; // dựng tình huống: chồng rút cạn, chồng đã đánh chỉ còn lá trên cùng
  r.draw(r.ps[0]); assert.strictEqual(r.cur, r.ps[1]); r.draw(r.ps[1]); assert.strictEqual(r.ph, 'play'); r.draw(r.ps[2]);
  assert.strictEqual(r.ph, 'end'); assert.ok(r.res.stale); assert.strictEqual(r.res.win, r.ps[0].id); assert.strictEqual(r.res.pts, 10 + 3);
}

/* ---------- Báo còn một lá, bắt quên báo ---------- */
{
  const r = table(3, [[N(0, 1), N(0, 2)], [N(0, 4), N(1, 2), N(1, 3)], [N(0, 5), N(2, 2), N(2, 3)]], N(0, 3));
  const [a, b, c] = r.ps;
  oops(() => r.call(b), /sắp còn một lá/);
  r.play(a, { card: N(0, 1) }); assert.ok(a.risk && !a.said);
  assert.ok(r.view(b).ps[0].risk, 'người khác thấy được là a quên báo');
  oops(() => r.catch(a, { id: a.id }), /Không bắt được/);
  r.catch(c, { id: a.id }); assert.strictEqual(a.hand.length, 3); assert.ok(!a.risk); whole(r);
  oops(() => r.catch(b, { id: a.id }), /Chậm mất rồi/);
}
{ // báo kịp thì không ai bắt được; người kế đã đánh thì hết cơ hội bắt
  const r = table(3, [[N(0, 1), N(0, 2)], [N(0, 4), N(0, 6), N(1, 3)], [N(0, 5), N(2, 2), N(2, 3)]], N(0, 3));
  const [a, b, c] = r.ps;
  r.play(a, { card: N(0, 1) }); r.call(a); assert.ok(a.said && !a.risk); oops(() => r.call(a), /đã báo rồi/); oops(() => r.catch(c, { id: a.id }), /Chậm mất rồi/);
  r.play(b, { card: N(0, 4) }); r.play(c, { card: N(0, 5) }); r.play(a, { card: N(0, 2) }); assert.strictEqual(r.ph, 'end'); assert.strictEqual(r.res.win, a.id);
}
{
  const r = table(3, [[N(0, 1), N(0, 2)], [N(0, 4), N(0, 6), N(1, 3)], [N(0, 5), N(2, 2), N(2, 3)]], N(0, 3));
  const [a, b, c] = r.ps;
  r.play(a, { card: N(0, 1) }); r.play(b, { card: N(0, 4) }); assert.ok(!a.risk); oops(() => r.catch(c, { id: a.id }), /Chậm mất rồi/); // b đã đánh: a thoát
}
{ // báo trước khi đánh (đang đến lượt, còn hai lá), hoặc gửi kèm lúc đánh
  const r = table(2, [[N(0, 1), N(0, 2)], [N(0, 4), N(0, 6), N(0, 7)]], N(0, 3));
  const [a, b] = r.ps;
  r.call(a); assert.ok(r.view(a).me.pre); r.play(a, { card: N(0, 1) }); assert.ok(a.said && !a.risk && !a.pre);
  r.play(b, { card: N(0, 4) }); r.play(a, { card: N(0, 2) }); assert.strictEqual(r.ph, 'end');
  const s = table(2, [[N(0, 1), N(0, 2)], [N(0, 4), N(0, 6)]], N(0, 3));
  s.play(s.ps[0], { card: N(0, 1), call: true }); assert.ok(s.ps[0].said);
  const t = table(2, [[N(0, 1), N(0, 2)], [N(0, 4), N(0, 6)]], N(0, 3), { call: false }); // tắt luật báo
  t.play(t.ps[0], { card: N(0, 1) }); assert.ok(!t.ps[0].risk); oops(() => t.call(t.ps[0]), /chưa cần báo/);
}

/* ---------- Hết ván, tính điểm, ván mới ---------- */
{
  const r = table(3, [[K('wild')], [N(1, 7), K('skip', 1), K('storm')], [N(2, 1), K('gift', 2)]], N(0, 3));
  const [a, b, c] = r.ps;
  r.play(a, { card: K('wild') }); // lá cuối là lá không mùa: không cần chọn mùa
  assert.strictEqual(r.ph, 'end'); assert.strictEqual(r.res.pts, 7 + 10 + 20 + 1 + 10); assert.strictEqual(a.pts, 48); assert.strictEqual(a.wins, 1);
  const v = r.view(b); assert.deepStrictEqual(v.res.rows.map(x => x.hand.length), [0, 3, 2]); assert.strictEqual(v.res.rows[1].val, 37);
  oops(() => r.play(b, { card: N(1, 7) }), /chưa bắt đầu/); oops(() => r.command(b, 'start', {}), /chủ phòng/);
  r.command(a, 'start', {}); assert.strictEqual(r.round, 2); assert.strictEqual(r.ph, 'play'); assert.strictEqual(r.cur, b, 'ván sau người kế tiếp đi trước');
  assert.ok(r.ps.every(p => p.hand.length === 7)); assert.strictEqual(r.top.k, 'n'); assert.strictEqual(a.pts, 48); whole(r); secret(r);
}

/* ---------- Phòng: vào, ra, chủ phòng, tuỳ chọn ---------- */
{
  const r = new Room('11111', { timers: false }); const a = r.add('  Thiên   Lâm ');
  assert.strictEqual(a.name, 'Thiên Lâm'); assert.ok(a.host);
  oops(() => r.add(''), /chưa nhập tên/); a.polls = 1; oops(() => r.add('thiên lâm'), /đã có người tên/);
  oops(() => r.command(a, 'start', {}), /ít nhất 2/);
  r.command(a, 'bot', {}); r.command(a, 'bot', {}); assert.strictEqual(r.ps.length, 3); assert.ok(r.ps[1].bot && !r.ps[1].host);
  const b = r.add('Bình'); oops(() => r.command(b, 'bot', {}), /chủ phòng/); oops(() => r.command(b, 'opt', { k: 'hand', v: 5 }), /chủ phòng/);
  oops(() => r.command(a, 'opt', { k: 'hand', v: 6 }), /không hợp lệ/); oops(() => r.command(a, 'opt', { k: '__proto__', v: 1 }), /không hợp lệ/); oops(() => r.command(a, 'nope', {}), /không hợp lệ/);
  r.command(a, 'opt', { k: 'hand', v: 5 }); r.command(a, 'opt', { k: 'time', v: 0 }); assert.strictEqual(r.opt.hand, 5);
  r.command(b, 'chat', { text: '  chào  cả nhà ' }); assert.strictEqual(r.msgs[0].t, 'chào cả nhà'); r.command(a, 'chat', { text: '   ' }); assert.strictEqual(r.msgs.length, 1);
  r.command(a, 'start', {}); assert.ok(r.ps.every(p => p.hand.length === 5)); assert.strictEqual(r.view(a).left, null, 'không giới hạn giờ');
  oops(() => r.command(a, 'bot', {}), /đang chơi/); oops(() => r.command(a, 'opt', { k: 'hand', v: 7 }), /đang chơi/);
  const c = r.add('Chi'); assert.ok(c.wait && !c.hand.length, 'vào giữa ván thì ngồi xem'); assert.ok(!r.seats().includes(c)); oops(() => r.catch(c, { id: a.id })); secret(r);
  // người đang đến lượt rời ván: bài về chồng rút, lượt sang người kế
  r.turn = b.id; const nx = r.after(b, 1); r.command(b, 'leave', {}); assert.ok(!r.ps.includes(b)); assert.strictEqual(r.cur, nx); assert.strictEqual(r.byToken(b.token), undefined); whole(r);
  r.command(a, 'host', { id: c.id }); assert.ok(c.host && !a.host); oops(() => r.command(a, 'kick', { id: c.id }), /chủ phòng/);
  r.command(c, 'kick', { id: r.ps[1].id }); r.command(c, 'kick', { id: r.ps[1].id }); // mời hai máy ra: còn một người trong ván
  assert.strictEqual(r.ph, 'end'); assert.ok(r.res.short); assert.strictEqual(a.wins, 0, 'ván dừng vì thiếu người thì không tính điểm');
  r.command(c, 'lobby', {}); assert.strictEqual(r.ph, 'lobby'); assert.ok(!c.wait);
  r.command(c, 'leave', {}); assert.ok(a.host, 'chủ phòng rời thì người khác lên thay');
  r.command(a, 'bot', {}); r.command(a, 'start', {}); r.command(a, 'leave', {}); assert.strictEqual(r.ph, 'lobby', 'không còn người thật thì ván dừng');
}
{ // vào lại bằng tên cũ sau khi rớt mạng
  const r = new Room('22222', { timers: false }); const a = r.add('An'), old = a.token; a.seen = 0;
  const again = r.add('an'); assert.strictEqual(again, a); assert.notStrictEqual(a.token, old); assert.strictEqual(r.byToken(old), undefined);
  for (let i = 0; i < MAX - 1; i++) r.addBot(); oops(() => r.add('Thừa'), /đã đủ 8 người/); oops(() => r.addBot());
}
{ // hết giờ: tự rút rồi bỏ lượt
  const r = table(2, [[N(1, 1), N(1, 2)], [N(2, 1), N(2, 2)]], N(0, 3));
  lift(r, N(0, 7));
  r.idle(r.ps[0]); assert.strictEqual(r.ps[0].hand.length, 3); assert.strictEqual(r.cur, r.ps[1]); r.idle(r.ps[0]); assert.strictEqual(r.cur, r.ps[1]);
}

/* ---------- Máy tự chơi ---------- */
const tally = {}; let games = 0, moves = 0;
function selfPlay(n, opt, quit) {
  const r = new Room('33333', { timers: false }); r.add('Người'); for (let i = 1; i < n; i++) r.addBot();
  Object.assign(r.opt, opt); r.start(); whole(r); secret(r);
  let k = 0;
  while (r.ph === 'play') {
    assert.ok(++k < 4000, 'ván không kết thúc'); const p = r.cur; assert.ok(p && r.seats().includes(p), 'lượt phải thuộc về người đang chơi');
    for (const x of r.seats()) if (x.risk && Math.random() < .5) r.catch(r.seats().find(y => y !== x), { id: x.id }); // thỉnh thoảng bắt người quên báo
    if (quit && k === quit && r.seats().length > 2) r.remove(r.ps.find(x => x.bot)); else r.auto(p);
    whole(r); secret(r); moves++;
    assert.ok(r.pend % 2 === 0 && (r.opt.stack || r.opt.bounce || !r.pend)); assert.ok(r.ps.every(x => !x.risk || (x.hand.length === 1 && r.opt.call)), 'chỉ người còn một lá mới có thể bị bắt');
    if (r.ph === 'play') { assert.ok(r.seats().every(x => x.hand.length > 0), 'đang chơi thì ai cũng còn bài'); assert.ok(r.top.s < 0 || r.top.s === r.season, 'mùa đang đánh phải khớp lá trên bàn'); }
  }
  const w = r.ps.find(p => p.id === r.res.win); assert.ok(r.res.stale || !w.hand.length); assert.strictEqual(r.res.pts, r.seats().reduce((a, p) => a + (p === w ? 0 : p.hand.reduce((s, i) => s + worth(DECK[i]), 0)), 0));
  games++; tally[r.res.stale ? 'kẹt bài' : 'hết bài'] = (tally[r.res.stale ? 'kẹt bài' : 'hết bài'] || 0) + 1;
  r.command(r.ps[0], 'start', {}); whole(r); // ván kế tiếp chia lại đủ bài
}
for (let g = 0; g < 600; g++) selfPlay(MIN + g % (MAX - MIN + 1), { hand: OPT.hand[g % 3], stack: g % 2 === 0, bounce: g % 3 !== 0, until: g % 5 === 0, call: g % 7 !== 0 }, g % 4 === 0 ? 5 + g % 9 : 0);

/* ---------- Trang và máy chủ khớp nhau ---------- */
const app = fs.readFileSync(path.join(__dirname, 'public', 'app.js'), 'utf8'), art = fs.readFileSync(path.join(__dirname, 'public', 'art.js'), 'utf8');
assert.strictEqual(Number((app.match(/const VER = (\d+)/) || [])[1]), VER, 'VER ở app.js phải bằng VER ở game.js');
for (const k of Object.keys(KIND)) { assert.ok(new RegExp(`\\b${k}: \\{ n: '${KIND[k]}'`).test(app), `app.js thiếu lời mô tả lá ${k}`); assert.ok(new RegExp(`\\b${k}:`).test(art), `art.js thiếu hình lá ${k}`); }
for (const k of Object.keys(OPT)) assert.ok(new RegExp(`\\['${k}',`).test(app), `app.js thiếu tuỳ chọn ${k}`);

/* ---------- Máy chủ: tạo phòng, vào phòng, hỏi trạng thái ---------- */
(async () => {
  const { server, rooms } = require('./server');
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port;
  const post = async q => (await fetch(base + '/api', { method: 'POST', body: JSON.stringify(q) })).json(), poll = async (m, v = 0) => (await fetch(`${base}/api/poll?code=${m.code}&token=${m.token}&v=${v}`)).json();
  try {
    const a = await post({ a: 'create', name: 'Chủ phòng' }); assert.match(a.code, /^\d{5}$/); assert.ok(a.token);
    const b = await post({ a: 'join', code: a.code, name: 'Bạn' }); assert.strictEqual(b.code, a.code);
    assert.match((await post({ a: 'join', code: '00000', name: 'X' })).err, /Không tìm thấy phòng/);
    assert.match((await post({ a: 'start', ...b })).err, /chủ phòng/);
    assert.deepStrictEqual(await post({ a: 'start', ...a }), { ok: true });
    const va = await poll(a), vb = await poll(b);
    assert.strictEqual(va.ph, 'play'); assert.strictEqual(va.ver, VER); assert.strictEqual(va.me.hand.length, 7); assert.strictEqual(vb.me.hand.length, 7);
    assert.ok(!JSON.stringify(va).includes(b.token) && !JSON.stringify(vb).includes(a.token), 'không được lộ mã phiên của người khác');
    assert.ok(va.me.hand.every(c => !vb.me.hand.some(d => d.i === c.i)));
    assert.strictEqual((await poll({ code: a.code, token: 'sai' })).gone, true);
    for (const u of ['/', '/app.js', '/art.js', '/style.css', '/fonts.css', '/qrcode.js', '/icon.svg']) assert.strictEqual((await fetch(base + u)).status, 200, 'thiếu trang ' + u);
    assert.strictEqual((await fetch(base + '/game.js')).status, 404, 'không được gửi mã luật chơi ra ngoài');
  } finally { for (const r of rooms.values()) r.close(); rooms.clear(); server.close(); server.closeAllConnections?.(); }
  assert.strictEqual(bugs, 0, 'có lỗi lạ bị in ra trong lúc chơi');
  console.log(`Các tình huống cụ thể: đạt\nXong ${games} ván máy tự chơi, ${moves} nước:`, tally);
})().catch(e => { err(e); process.exit(1); });
