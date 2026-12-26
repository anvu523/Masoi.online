'use strict';
/* Chơi thử hàng trăm ván toàn người máy ở tốc độ nhanh, kiểm tra luật và việc giữ bí mật vai. Chạy: npm test */
process.env.MASOI_SPEED = '4000';
const assert = require('assert'), { Room, preset } = require('./game');
const kinds = {}; let games = 0;
const isW = p => ['wolf', 'cub', 'alpha'].includes(p.role) || (p.role === 'half' && p.turned);

/** Người chơi p không được nhận vai của ai khác ngoài phần luật cho phép. */
function secret(r) {
  for (const p of r.ps) {
    const v = r.view(p); if (r.ph === 'end' || r.ph === 'lobby') continue;
    for (const o of v.ps) if (o.role && o.id !== p.id) {
      const t = r.get(o.id); assert((!t.alive && r.opt.reveal) || (isW(p) && isW(t)) || t.shown, `${p.role} thấy vai của ${t.role}`);
    }
    if (v.act?.why) assert(isW(p), 'chỉ Sói được biết vì sao đêm nay bầy không cắn');
    if (v.act && v.act.job !== 'witch') assert(!('bites' in v.act)); if (v.act && v.act.job !== 'wolf') assert(!('marks' in v.act));
    assert(!v.log); for (const m of v.chat) if (m.ch === 'wolf') assert(isW(p));
    if (r.ph === 'witch' && p.role !== 'witch') assert.strictEqual(v.left, null);
  }
}
async function play(n, opt, roles) {
  const r = new Room('00000'); r.add('Chủ', true); for (let i = 1; i < n; i++) r.add('Máy ' + i, true);
  Object.assign(r.opt, opt); if (roles) { r.auto = false; r.roles = roles; }
  const ch = r.changed.bind(r); let steps = 0; r.changed = () => { ch(); secret(r); steps++; };
  r.start(); assert.strictEqual(r.ps.filter(p => p.role).length, n);
  const t0 = Date.now(); while (r.ph !== 'end') { await new Promise(x => setTimeout(x, 2)); assert(Date.now() - t0 < 8000, `ván ${n} người kẹt ở ${r.ph} đêm ${r.day}`); }
  const w = r.alive().filter(isW).length, a = r.alive().length, win = r.d.win;
  if (win === 'vil') assert.strictEqual(w, 0); if (win === 'wolf') assert(w >= a - w); if (win === 'love') assert.strictEqual(a, 2);
  kinds[win] = (kinds[win] || 0) + 1; games++; r.close();
}
/* ---------- Tình huống cụ thể, tự bấm giờ bằng r.timeout() ---------- */
function table(roles, opt) {
  const r = new Room('00000'), names = 'ABCDEFGHIJ'; roles.forEach((_, i) => { r.add(names[i]).polls = 1; });
  const to = r.to.bind(r); r.to = (p, s, d) => to(p, 0, d); r.setTime = () => {}; r.auto = false; r.roles = { ...preset(5), seer: 0, guard: 0, wolf: 1 }; Object.assign(r.opt, opt);
  r.start(); r.deck = [...new Set(roles)]; roles.forEach((x, i) => { r.ps[i].role = x; }); r.timeout();
  const q = {}; r.ps.forEach(p => { q[p.name] = p; }); return [r, q, (p, pick, x) => r.act(p, { pick: pick.map(t => t.id), done: true, ...x })];
}
function cases() {
  { // bảo vệ che đúng người; đêm sau không được che lại
    const [r, q, act] = table(['wolf', 'guard', 'vil', 'vil', 'vil']); act(q.A, [q.C]); act(q.B, [q.C]); r.timeout(); assert.strictEqual(r.ph, 'news'); assert(q.C.alive);
    r.timeout(); assert.strictEqual(r.ph, 'talk'); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); assert.throws(() => act(q.B, [q.C]), /chưa chọn/);
  }
  { // phù thủy cứu và đầu độc cùng đêm; bình chỉ dùng một lần
    const [r, q, act] = table(['wolf', 'witch', 'vil', 'vil', 'vil', 'vil', 'wolf']); act(q.A, [q.C]); act(q.G, [q.C]); r.timeout(); assert.strictEqual(r.ph, 'witch'); assert.deepStrictEqual(r.view(q.B).act.bites, [q.C.id]); assert(!('bites' in r.view(q.D).act));
    act(q.B, [q.D], { heal: q.C.id }); r.timeout(); assert(q.C.alive && !q.D.alive && !r.heal && !r.poison);
  }
  { // bán sói bị cắn thì hoá Sói, già làng chịu được một vết
    const [r, q, act] = table(['wolf', 'half', 'elder', 'vil', 'vil', 'vil', 'vil']); act(q.A, [q.B]); r.timeout(); assert(q.B.alive && q.B.turned && !q.C.hit); assert(r.view(q.A).ps[1].role === 'half' && r.view(q.B).ps[0].role === 'wolf' && !r.view(q.C).ps[1].role);
    r.timeout(); r.timeout(); r.timeout(); r.timeout(); act(q.A, [q.C]); act(q.B, [q.C]); r.timeout(); assert(q.C.alive && q.C.hit);
  }
  { // cặp đôi khác phe thắng khi chỉ còn hai người; một người chết kéo theo người kia
    const [r, q, act] = table(['wolf', 'cupid', 'vil', 'vil', 'vil']); act(q.B, [q.A, q.C]); act(q.A, [q.D]); r.timeout(); q.B.alive = q.E.alive = false; r.timeout(); assert.strictEqual(r.d.win, 'love');
    const [r2, q2, act2] = table(['wolf', 'cupid', 'vil', 'vil', 'vil', 'vil']); act2(q2.B, [q2.D, q2.C]); act2(q2.A, [q2.D]); r2.timeout(); assert(!q2.C.alive && !q2.D.alive);
  }
  { // hoà phiếu thì bỏ lại một lần, vẫn hoà thì thôi; chú hề bị xử thì thắng
    const [r, q] = table(['wolf', 'fool', 'vil', 'vil', 'vil', 'vil']); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'vote'); r.vote(q.A, q.B.id); r.vote(q.B, q.A.id); r.timeout(); assert.strictEqual(r.d.next, 're'); r.timeout(); assert.deepStrictEqual([...r.d.cand].sort(), [q.A.id, q.B.id]);
    r.vote(q.A, q.C.id); assert(!(q.A.id in r.d.v)); r.vote(q.A, q.B.id); r.timeout(); assert.strictEqual(r.d.next, 'plea'); r.timeout(); r.command(q.B, 'judge', { yes: false }); assert(!(q.B.id in r.d.v)); r.command(q.A, 'judge', { yes: true }); r.timeout(); r.timeout(); assert.strictEqual(r.d.win, 'fool'); assert(q.B.won && !q.A.won);
  }
  { // sói con chết: đêm sau cắn hai người; thợ săn bắn
    const [r, q, act] = table(['wolf', 'cub', 'hunter', 'vil', 'vil', 'vil', 'vil', 'vil', 'vil']); act(q.A, [q.C]); act(q.B, [q.C]); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'hunt'); r.command(q.D, 'shoot', { id: q.A.id }); assert.strictEqual(r.ph, 'hunt'); r.command(q.C, 'shoot', { id: q.B.id }); assert(!q.B.alive); r.timeout(); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); act(q.A, [q.D, q.E]); r.timeout(); assert(!q.D.alive && !q.E.alive);
  }
  { // rời ván giữa chừng, chủ phòng được chuyển, vào lại bằng tên cũ, người đến muộn chỉ xem
    const [r, q] = table(['wolf', 'vil', 'vil', 'vil', 'vil', 'vil']); r.command(q.A, 'leave', {}); assert(q.B.host); r.timeout(); assert(!q.A.alive); r.timeout(); assert.strictEqual(r.d.win, 'vil');
    const [r2, q2] = table(['wolf', 'vil', 'vil', 'vil', 'vil', 'vil']); assert.throws(() => r2.add('b'), /đã có người/); q2.B.polls = 0; q2.B.seen = 0; const old = q2.B.token; assert.strictEqual(r2.add('b'), q2.B); assert.notStrictEqual(q2.B.token, old);
    const late = r2.add('Muộn'); const v = r2.view(late); assert(v.me.spec && !v.act && v.ps.every(p => !p.role)); assert.throws(() => r2.command(q2.B, 'skip', {}), /chủ phòng/);
  }
  { // sói đầu đàn qua mắt tiên tri nhưng vẫn cắn và vẫn tính là Sói
    const [r, q, act] = table(['alpha', 'seer', 'vil', 'vil', 'vil']); act(q.B, [q.A]); assert.strictEqual(r.view(q.B).act.res.wolf, false); assert(q.B.notes[0].endsWith('không phải Ma sói'));
    act(q.A, [q.C]); r.timeout(); assert(!q.C.alive && r.isWolf(q.A)); q.D.alive = q.E.alive = false; r.timeout(); assert.strictEqual(r.d.win, 'wolf'); assert(q.A.won && !q.B.won);
  }
  { // hoàng tử: lần đầu bị xử thì lật thẻ và được tha, lần sau thì chết
    const [r, q, act] = table(['wolf', 'prince', 'vil', 'vil', 'vil', 'vil', 'vil']);
    const lynch = () => { r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'vote'); r.vote(q.A, q.B.id); r.vote(q.E, q.B.id); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'plea'); r.command(q.A, 'judge', { yes: true }); r.command(q.E, 'judge', { yes: true }); r.timeout(); };
    act(q.A, [q.C]); r.timeout(); assert(!r.view(q.D).ps[1].role); lynch(); assert(q.B.alive && q.B.shown); assert.strictEqual(r.view(q.D).ps[1].role, 'prince'); assert.strictEqual(r.d.dead.length, 0);
    r.timeout(); assert.strictEqual(r.ph, 'night'); act(q.A, [q.D]); r.timeout(); lynch(); assert(!q.B.alive);
  }
  { // người bệnh bị cắn chết: đêm sau bầy không cắn được, đêm sau nữa cắn lại bình thường
    const [r, q, act] = table(['wolf', 'sick', 'vil', 'vil', 'vil', 'vil', 'vil']); const day = () => { r.timeout(); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); };
    act(q.A, [q.B]); r.timeout(); assert(!q.B.alive); day(); assert.strictEqual(r.job(q.A), 'cover'); assert.strictEqual(r.view(q.A).act.why, 'sick'); assert(!r.view(q.C).act.why);
    act(q.A, [q.C]); r.timeout(); assert(q.C.alive && !r.d.dead.length); day(); assert.strictEqual(r.job(q.A), 'wolf'); act(q.A, [q.C]); r.timeout(); assert(!q.C.alive);
    const [r2, q2, act2] = table(['wolf', 'sick', 'witch', 'vil', 'vil', 'vil', 'vil']); act2(q2.A, [q2.B]); r2.timeout(); act2(q2.C, [], { heal: q2.B.id }); r2.timeout(); assert(q2.B.alive && !r2.ill, 'được cứu thì Sói không mắc bệnh');
  }
  { // đêm đầu yên bình: Sói biết lý do không cắn, người khác thì không
    const [r, q] = table(['wolf', 'vil', 'vil', 'vil', 'vil'], { calm: true }); assert.strictEqual(r.view(q.A).act.why, 'calm'); assert(!('why' in r.view(q.B).act)); r.timeout(); assert(!r.d.dead.length);
  }
  { // bảng điểm của phòng, trao quyền chủ phòng
    const [r, q] = table(['wolf', 'vil', 'vil', 'vil', 'vil']); r.command(q.A, 'host', { id: q.B.id }); assert(q.B.host && !q.A.host); assert.throws(() => r.command(q.A, 'skip', {}), /chủ phòng/); assert.throws(() => r.command(q.B, 'host', { id: q.B.id }), /Không trao/);
    q.A.alive = false; r.timeout(); r.timeout(); assert.strictEqual(r.d.win, 'vil'); assert.deepStrictEqual([q.A.wins, q.A.games, q.B.wins, q.B.games], [0, 1, 1, 1]); assert.strictEqual(r.view(q.C).ps[1].wins, 1);
    r.command(q.B, 'again', {}); assert.strictEqual(r.ph, 'lobby'); assert.strictEqual(q.B.games, 1); const late = r.add('Mới'); assert.strictEqual(late.games, 0);
  }
  { // tên: gõ kiểu dấu rời (bộ gõ Windows) hay dấu liền đều là một tên; người tên "tí" không chặn việc thêm người máy
    const r = new Room('00000'); const p = r.add('Ti\u0301'); assert.strictEqual(p.name, 'T\u00ed'); assert.throws(() => r.add('T\u00cd'), /đã có người/); assert.strictEqual(r.addBot().name, 'Sửu');
    assert.doesNotThrow(() => { r.command(p, 'opt', { key: 'constructor', value: 1 }); r.command(p, 'role', { role: '__proto__' }); }, 'tham số lạ không được làm máy chủ lỗi');
    for (const k of ['alpha', 'cub']) r.command(p, 'role', { role: k }); r.command(p, 'role', { role: 'wolf', by: -1 }); assert.strictEqual(r.roles.wolf, 0); r.command(p, 'role', { role: 'alpha' }); r.command(p, 'role', { role: 'cub' }); assert.strictEqual(r.roles.wolf, 1, 'luôn còn ít nhất một Sói');
  }
  for (let n = 5; n <= 20; n++) { const r = preset(n), w = r.wolf + r.cub + r.alpha, sum = Object.values(r).reduce((a, b) => a + b, 0); assert(r.wolf >= 1 && w * 2 < n && sum <= n, `bộ vai gợi ý cho ${n} người`); }
  console.log('Các tình huống cụ thể: đạt');
}
(async () => {
  cases();
  const jobs = [];
  for (let n = 5; n <= 20; n++) for (let k = 0; k < 12; k++) jobs.push(() => play(n, { reveal: k % 2 === 0, calm: k % 3 === 0, vote: k % 4 ? 'open' : 'secret' }));
  for (let k = 0; k < 40; k++) jobs.push(() => play(9, {}, { ...preset(8), cupid: 1, half: 1, fool: 1, cub: 1, wolf: 1, elder: 0 }));
  for (let k = 0; k < 40; k++) jobs.push(() => play(10, { reveal: k % 2 === 0 }, { ...preset(8), alpha: 1, prince: 1, sick: 1, cub: k % 2, wolf: 1 }));
  await Promise.all(Array.from({ length: 24 }, async () => { while (jobs.length) await jobs.pop()(); }));
  console.log(`Xong ${games} ván:`, kinds); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
