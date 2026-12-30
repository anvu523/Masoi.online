'use strict';
/* Chơi thử hàng trăm ván toàn người máy ở tốc độ nhanh, kiểm tra luật và việc giữ bí mật vai. Chạy: npm test */
process.env.MASOI_SPEED = '4000';
const assert = require('assert'), fs = require('fs'), path = require('path'), { Room, preset, VER, NAME, PACK, EXTRA } = require('./game');
const kinds = {}; let games = 0, bugs = 0;
const cerr = console.error; console.error = (...a) => { bugs++; cerr(...a); }; // lỗi lạ trong lượt của máy được in ra chứ không làm dừng ván: đếm lại để bài kiểm tra không bỏ sót
const isW = p => ['wolf', 'cub', 'alpha', 'hex'].includes(p.role) || !!p.turned;

/** Người chơi p không được nhận vai của ai khác ngoài phần luật cho phép. */
function secret(r) {
  for (const p of r.ps) {
    const v = r.view(p); if (r.ph === 'end' || r.ph === 'lobby') continue;
    for (const o of v.ps) if (o.role && o.id !== p.id) {
      const t = r.get(o.id); assert((!t.alive && r.opt.reveal) || ((isW(p) || p.role === 'minion') && isW(t)) || (p.role === 'twin' && t.role === 'twin') || t.shown, `${p.role} thấy vai của ${t.role}`);
    }
    if (v.act?.why) assert(isW(p), 'chỉ Sói được biết vì sao đêm nay bầy không cắn');
    for (const o of v.ps) if (o.charm) assert(p.charm || p.role === 'piper', 'chỉ người bị mê hoặc và Kẻ thổi sáo biết ai đã bị mê hoặc');
    if (v.act?.res) assert(['seer', 'girl', 'fox', 'sleuth'].includes(v.act.job), 'kết quả soi chỉ dành cho người vừa soi'); if (r.night) assert(!('curse' in v) && !('mute' in v), 'phiếu của quạ và bùa câm chỉ có ban ngày');
    if (v.act && 'hex' in v.act) assert(p.role === 'hex', 'chỉ Sói nguyền thấy nút lời nguyền'); if (p.id === r.mute && !r.night) assert(!v.me.chs.includes('day'), 'người bị yểm bùa câm không nhắn được cho cả làng');
    if (v.act && v.act.job !== 'witch') assert(!('bites' in v.act)); if (v.act && v.act.job !== 'wolf') assert(!('marks' in v.act));
    assert(!v.log); for (const m of v.chat) { if (m.ch === 'wolf') assert(isW(p)); if (m.ch === 'love') assert(r.love.includes(p.id)); if (m.ch === 'twin') assert(p.role === 'twin'); if (m.ch === 'dead') assert(!p.alive || p.spec || p.role === 'medium'); }
    for (const o of v.ps) assert(!('hist' in o) && !('notes' in o), 'lịch sử riêng chỉ nằm trong phần me');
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
  if (win === 'vil') assert.strictEqual(w, 0); if (win === 'wolf') assert(w >= a - w); if (win === 'love') assert.strictEqual(a, 2); if (win === 'piper') assert(r.alive().every(p => p.role === 'piper' || p.charm));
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
  { // thông tin phòng: chỉ chủ phòng sửa; khoá phòng chặn người mới nhưng người cũ vẫn vào lại được; giới hạn số người
    const r = new Room('00000'), a = r.add('An'), b = r.add('Bình'); a.polls = b.polls = 1;
    assert.throws(() => r.command(b, 'info', { name: 'x' }), /chủ phòng/); r.command(a, 'info', { name: '  Nhà   Thi\u0302n  ', note: 'a'.repeat(200), max: 6, lock: true });
    assert.deepStrictEqual(r.view(b).info, { name: 'Nhà Th\u00een', note: 'a'.repeat(140), max: 6, lock: true });
    assert.throws(() => r.add('Chi'), /khoá phòng/); b.polls = 0; b.seen = 0; assert.strictEqual(r.add('bình'), b, 'người cũ vào lại được dù phòng khoá'); b.polls = 1; r.addBot(); r.addBot(); r.addBot(); r.addBot(); assert.throws(() => r.addBot(), /đủ 6 người/);
    assert.throws(() => r.command(a, 'info', { max: 5 }), /đang có 6 người/); assert.throws(() => r.command(a, 'info', { max: 21 }), /từ 5 đến 20/); assert.throws(() => r.command(a, 'info', { max: 'abc' }), /từ 5 đến 20/);
    r.command(a, 'info', { lock: false, max: 8 }); assert.strictEqual(r.add('Chi').name, 'Chi'); assert.strictEqual(r.add('Nguyễn Hoàng Thiên Lâm Vũ').name, 'Nguyễn Hoàng Thiên L', 'tên dài tối đa 20 ký tự');
  }
  { // lịch sử hành động của bản thân: ghi đúng việc mình làm, chỉ mình xem được
    const [r, q, act] = table(['wolf', 'seer', 'guard', 'witch', 'hunter', 'vil', 'vil']); const H = p => r.view(p).me.hist.map(g => g.h + ': ' + g.l.join(' | '));
    act(q.A, [q.F]); act(q.B, [q.A]); act(q.C, [q.C]); act(q.F, [q.G]); r.timeout(); assert.strictEqual(r.ph, 'witch'); act(q.D, [q.G], { heal: q.F.id }); r.timeout(); assert(q.F.alive && !q.G.alive);
    assert.deepStrictEqual(H(q.A), ['Đêm 1: Bạn chọn cắn F; cả bầy cắn F']); assert.deepStrictEqual(H(q.B), ['Đêm 1: Bạn soi A: là Ma sói']); assert.deepStrictEqual(H(q.C), ['Đêm 1: Bạn tự che nhà mình']);
    assert.deepStrictEqual(H(q.D), ['Đêm 1: Bạn dùng bình cứu cho F | Bạn dùng bình độc với G']); assert.deepStrictEqual(H(q.F), ['Đêm 1: Bạn ngờ G là Sói']); assert.deepStrictEqual(H(q.E), []);
    r.timeout(); r.timeout(); r.vote(q.A, q.E.id); r.vote(q.B, q.E.id); r.vote(q.C, 0); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'plea'); r.command(q.A, 'judge', { yes: true }); r.command(q.B, 'judge', { yes: true }); r.command(q.C, 'judge', { yes: false }); r.timeout();
    assert.strictEqual(r.ph, 'news'); r.timeout(); assert.strictEqual(r.ph, 'hunt'); r.command(q.E, 'shoot', { id: q.A.id });
    assert.strictEqual(H(q.A)[1], 'Ngày 1: Bạn bỏ phiếu xử E | Bạn chọn xử E'); assert.strictEqual(H(q.C)[1], 'Ngày 1: Bạn bỏ phiếu không xử ai | Bạn chọn tha E'); assert.strictEqual(H(q.D)[1], 'Ngày 1: Bạn không bỏ phiếu | Bạn không quyết định xử hay tha E');
    assert.strictEqual(H(q.E)[0], 'Ngày 1: Bạn không bỏ phiếu | Bạn bị đưa ra xét xử: 2 phiếu xử, 1 phiếu tha | Bạn bắn A');
  }
  { // kênh chat kín: bầy Sói và cặp đôi, người ngoài không đọc được; ban ngày chỉ mở khi chủ phòng cho phép
    const [r, q, act] = table(['wolf', 'cupid', 'vil', 'vil', 'vil', 'vil', 'wolf']); const say = (p, text, ch) => { p.lastChat = 0; r.talk(p, text, ch); }, sees = p => r.view(p).chat.map(m => m.ch + ':' + m.text).join(',');
    assert.deepStrictEqual(r.channels(q.A), ['wolf']); assert.deepStrictEqual(r.channels(q.C), []); act(q.B, [q.A, q.C]); assert.deepStrictEqual(r.channels(q.C), [], 'chưa sáng thì cặp đôi chưa biết nhau');
    say(q.A, 'cắn D nhé'); say(q.C, 'không ai nghe'); say(q.A, 'lén', 'day'); assert.strictEqual(sees(q.G), 'wolf:cắn D nhé,wolf:lén'); assert.strictEqual(sees(q.C), ''); act(q.A, [q.D]); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'talk');
    assert.deepStrictEqual(r.channels(q.A), ['day']); say(q.A, 'thử', 'love'); assert(sees(q.E).endsWith('day:thử'), 'kênh kín đóng ban ngày thì tin rơi về kênh chung');
    r.opt.whisper = 'always'; assert.deepStrictEqual(r.channels(q.A), ['day', 'wolf', 'love']); assert.deepStrictEqual(r.channels(q.C), ['day', 'love']); assert.deepStrictEqual(r.channels(q.G), ['day', 'wolf']); assert.deepStrictEqual(r.channels(q.D), ['dead']);
    say(q.A, 'anh là sói', 'love'); say(q.C, 'em biết rồi', 'love'); say(q.G, 'bầy ơi', 'wolf'); assert(sees(q.C).endsWith('love:anh là sói,love:em biết rồi')); assert(sees(q.A).endsWith('love:anh là sói,love:em biết rồi,wolf:bầy ơi'));
    assert(sees(q.G).endsWith('day:thử,wolf:bầy ơi')); assert.strictEqual(sees(q.E), 'day:thử'); assert.strictEqual(sees(q.B), 'day:thử', 'Cupid không ở trong cặp đôi thì không đọc được'); assert.strictEqual(sees(q.D), 'day:thử');
    r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); assert.deepStrictEqual(r.channels(q.C), ['love']); assert.deepStrictEqual(r.channels(q.A), ['wolf', 'love']);
  }
  /* ----- Bản mở rộng ----- */
  { // cô bé ti hí: nhìn trộm thì biết hai cái tên, đúng một người là Sói; bị bắt gặp thì Sói cắn cô bé thay cho nạn nhân
    const [r, q, act] = table(['wolf', 'girl', 'vil', 'vil', 'vil', 'vil']); r.roll = () => 1; act(q.B, [q.A], { peek: true });
    const pair = r.view(q.B).act.res.pair; assert(pair.length === 2 && pair.includes(q.A.id) && !pair.includes(q.B.id)); assert(q.B.notes[0].endsWith('đúng một người là Sói')); assert(!r.view(q.C).act.res);
    act(q.A, [q.C]); r.timeout(); assert(!q.C.alive && q.B.alive, 'không bị bắt gặp thì Sói cắn người đã chọn');
    r.timeout(); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); r.roll = () => 0; act(q.B, [], { peek: true }); act(q.A, [q.D]); r.timeout();
    assert(q.D.alive && !q.B.alive, 'bị bắt gặp thì bị cắn thay'); assert(q.A.notes.some(n => n.endsWith('cả bầy bắt gặp B nhìn trộm')));
    const [r2, q2, act2] = table(['wolf', 'girl', 'guard', 'vil', 'vil', 'vil']); r2.roll = () => 0; act2(q2.B, [], { peek: false }); assert(!r2.view(q2.B).act.res); act2(q2.A, [q2.D]); r2.timeout(); assert(!q2.D.alive && q2.B.alive, 'không nhìn thì không thể bị bắt gặp');
    r2.timeout(); r2.timeout(); r2.timeout(); r2.timeout(); act2(q2.B, [], { peek: true }); act2(q2.C, [q2.B]); act2(q2.A, [q2.E]); r2.timeout(); assert(q2.B.alive && q2.E.alive, 'Bảo vệ vẫn che được Cô bé bị bắt gặp'); assert(q2.B.notes.some(n => n.endsWith('bầy Sói đã bắt gặp bạn nhìn trộm')));
    const [r3, q3, act3] = table(['wolf', 'girl', 'vil', 'vil', 'vil'], { calm: true }); r3.roll = () => 0; act3(q3.B, [], { peek: true }); assert.deepStrictEqual(r3.view(q3.B).act.res, { none: true }); r3.timeout(); assert(q3.B.alive, 'đêm Sói không đi săn thì nhìn trộm không thấy gì và không bị bắt gặp');
  }
  { // kẻ thổi sáo: mỗi đêm mê hoặc tối đa hai người; người bị mê hoặc biết nhau, người ngoài không biết; thắng một mình khi mọi người còn sống đều bị mê hoặc
    const [r, q, act] = table(['wolf', 'piper', 'vil', 'vil', 'vil', 'vil']); const charmed = p => r.view(p).ps.filter(o => o.charm).map(o => o.name).join('');
    assert.strictEqual(r.view(q.B).act.max, 2); act(q.B, [q.B, q.C, q.D]); act(q.A, [q.F]); r.timeout(); assert(q.C.charm && q.D.charm && !q.B.charm && !q.F.alive);
    assert.deepStrictEqual([q.B, q.C, q.D, q.E, q.A].map(charmed), ['CD', 'CD', 'CD', '', '']); assert(r.view(q.C).me.charm && !r.view(q.E).me.charm);
    r.timeout(); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); assert.throws(() => act(q.B, [q.C]), /chưa chọn/, 'không mê hoặc lại người đã bị mê hoặc');
    act(q.B, [q.A, q.E]); act(q.A, [q.C]); r.timeout(); r.timeout(); assert.strictEqual(r.d.win, 'piper'); assert(q.B.won && !q.A.won && !q.D.won);
  }
  { // con quạ: người bị đậu mang sẵn 2 phiếu trong ngày hôm sau, cả làng đều biết; sang đêm thì hết
    const [r, q, act] = table(['wolf', 'raven', 'vil', 'vil', 'vil', 'vil']); act(q.B, [q.D]); act(q.A, [q.F]); r.timeout(); assert.strictEqual(r.curse, q.D.id); assert(r.say.includes('Quạ đậu trên mái nhà D')); assert.strictEqual(r.view(q.E).curse, q.D.id);
    r.timeout(); assert(r.say.includes('mang sẵn 2 phiếu')); r.timeout(); assert.strictEqual(r.ph, 'vote'); r.vote(q.A, q.C.id); r.vote(q.C, q.A.id); r.timeout(); assert.strictEqual(r.d.next, 'plea'); assert.deepStrictEqual(r.d.top, [q.D.id]);
    const row = r.view(q.E).row.find(x => x.id === q.D.id); assert.deepStrictEqual([row.n, row.x, row.by], [2, 2, []]); r.timeout(); assert.strictEqual(r.ph, 'plea'); assert.strictEqual(r.d.id, q.D.id);
    r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); assert.strictEqual(r.curse, null); assert(!('curse' in r.view(q.E))); act(q.B, []); assert.strictEqual(r.n.raven, null, 'quạ được phép không đậu nhà ai');
  }
  { // kẻ thế thân: bỏ phiếu lại mà vẫn hoà thì bị xử thay
    const [r, q] = table(['wolf', 'goat', 'vil', 'vil', 'vil', 'vil']); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'vote'); const tie = () => { r.vote(q.C, q.D.id); r.vote(q.D, q.C.id); r.timeout(); };
    tie(); assert.strictEqual(r.d.next, 're'); r.timeout(); tie(); assert.strictEqual(r.d.next, 'goat'); assert(r.say.includes('B, Kẻ thế thân, bị xử thay')); r.timeout(); assert(!q.B.alive && q.C.alive && q.D.alive); assert.strictEqual(r.d.dead[0].why, 'goat');
  }
  { // đứa trẻ hoang: hình mẫu chết thì hoá Sói, bầy nhận ra nhau, từ đêm sau đi săn cùng bầy
    const [r, q, act] = table(['wolf', 'wild', 'vil', 'vil', 'vil', 'vil', 'vil']); assert.strictEqual(r.job(q.B), 'wild'); act(q.B, [q.C]); assert.strictEqual(r.view(q.B).me.model, q.C.id); act(q.A, [q.C]); r.timeout();
    assert(!q.C.alive && q.B.turned && r.isWolf(q.B)); assert.strictEqual(r.view(q.A).ps[1].role, 'wild'); assert.strictEqual(r.view(q.B).ps[0].role, 'wolf'); assert(!r.view(q.D).ps[1].role);
    r.timeout(); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); assert.strictEqual(r.job(q.B), 'wolf'); assert.deepStrictEqual(r.channels(q.B), ['wolf']);
  }
  { // hiệp sĩ bị cắn chết: sáng hôm sau con Sói đứng gần nhất phía sau cũng chết
    const [r, q, act] = table(['vil', 'knight', 'vil', 'wolf', 'vil', 'wolf', 'vil', 'vil', 'vil']); act(q.D, [q.B]); act(q.F, [q.B]); r.timeout(); assert(!q.B.alive && q.D.alive); assert.deepStrictEqual(r.rust, { id: q.D.id, day: 2 });
    r.timeout(); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); act(q.F, [q.A]); r.timeout(); assert(!q.D.alive && !q.A.alive); assert(r.d.dead.some(o => o.id === q.D.id && o.why === 'rust')); assert.strictEqual(r.rust, null);
  }
  { // người dắt gấu: sáng nào có Sói sát bên thì gấu gầm; nhà đã chết bị bỏ qua khi tính sát bên
    const [r, q, act] = table(['bear', 'vil', 'wolf', 'vil', 'vil', 'vil', 'vil']); act(q.C, [q.E]); r.timeout(); assert(!r.growl && !r.say.includes('Gấu gầm'));
    r.timeout(); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); act(q.C, [q.B]); r.timeout(); assert(r.growl && r.say.includes('Gấu gầm')); r.timeout(); assert(r.ph === 'talk' && r.say.includes('Gấu gầm'), 'lúc thảo luận vẫn nhắc tiếng gấu');
  }
  { // cáo: đánh hơi một nhà và hai nhà sát bên; lần nào không có Sói thì mất khứu giác
    const [r, q, act] = table(['fox', 'vil', 'wolf', 'vil', 'vil', 'vil', 'vil']); act(q.A, [q.B]); assert.deepStrictEqual(r.view(q.A).act.res, { ids: [q.B.id, q.A.id, q.C.id], wolf: true }); assert(!q.A.dull);
    act(q.C, [q.G]); r.timeout(); r.timeout(); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); act(q.A, [q.E]); assert.strictEqual(r.view(q.A).act.res.wolf, false); assert(q.A.dull); assert.strictEqual(r.view(q.A).act.job, 'fox');
    r.timeout(); r.timeout(); r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'night'); assert.strictEqual(r.job(q.A), 'cover');
  }
  { // tay sai: biết bầy Sói, Sói không biết Tay sai, Tiên tri soi thấy không phải Sói, không tính là Sói khi đếm quân số, thắng cùng phe Sói
    const [r, q, act] = table(['wolf', 'minion', 'seer', 'vil', 'vil']); assert.strictEqual(r.view(q.B).ps[0].role, 'wolf'); assert(!r.view(q.A).ps[1].role); act(q.C, [q.B]); assert.strictEqual(r.view(q.C).act.res.wolf, false);
    assert.strictEqual(r.job(q.B), 'cover'); assert.deepStrictEqual(r.channels(q.B), []); act(q.A, [q.C]); r.timeout(); q.D.alive = false; assert.strictEqual(r.winner(), null); q.E.alive = false; r.timeout(); assert.strictEqual(r.d.win, 'wolf'); assert(q.A.won && q.B.won && !q.E.won);
  }
  /* ----- Bản mở rộng, đợt hai ----- */
  const toVote = r => { r.timeout(); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'vote'); }, toNight = r => { for (let i = 0; i < 6 && r.ph !== 'night'; i++) r.timeout(); assert.strictEqual(r.ph, 'night'); };
  { // thám tử: chọn đúng hai người, biết cùng phía hay khác phía
    const [r, q, act] = table(['wolf', 'sleuth', 'vil', 'vil', 'vil', 'vil']); assert.strictEqual(r.view(q.B).act.max, 2); assert.throws(() => act(q.B, [q.A]), /đúng hai/);
    act(q.B, [q.A, q.C]); assert.deepStrictEqual(r.view(q.B).act.res, { duo: [q.A.id, q.C.id], same: false }); assert(q.B.notes[0].endsWith('A và C khác phía'));
    act(q.A, [q.F]); r.timeout(); toNight(r); act(q.B, [q.C, q.D]); assert.strictEqual(r.view(q.B).act.res.same, true);
  }
  { // thầy tu: vẩy trúng Sói thì Sói chết, vẩy trượt thì chính mình chết; chỉ dùng một lần
    const [r, q, act] = table(['wolf', 'priest', 'vil', 'wolf', 'vil', 'vil', 'vil', 'vil']); act(q.B, []); assert.strictEqual(r.n.holy, null); act(q.A, [q.C]); act(q.D, [q.C]); r.timeout(); toNight(r);
    assert.strictEqual(r.job(q.B), 'priest', 'chưa dùng thì đêm sau vẫn còn'); act(q.B, [q.A]); assert.strictEqual(r.job(q.B), 'priest'); assert(r.view(q.B).me.spent); act(q.D, [q.E]); r.timeout();
    assert(!q.A.alive && q.B.alive); assert(r.d.dead.some(o => o.id === q.A.id && o.why === 'holy')); toNight(r); assert.strictEqual(r.job(q.B), 'cover', 'đã dùng thì hết');
    const [r2, q2, act2] = table(['wolf', 'priest', 'vil', 'vil', 'vil', 'vil']); act2(q2.B, [q2.C]); act2(q2.A, [q2.D]); r2.timeout(); assert(!q2.B.alive && q2.C.alive && !q2.D.alive); assert(r2.d.dead.some(o => o.id === q2.B.id && o.why === 'vain'));
  }
  { // bà đồng: còn sống vẫn đọc được kênh của người đã chết, nhưng không nhắn vào đó
    const [r, q, act] = table(['wolf', 'medium', 'vil', 'vil', 'vil', 'vil']); act(q.A, [q.C]); r.timeout(); assert(!q.C.alive); r.talk(q.C, 'tôi là dân', 'dead');
    const sees = p => r.view(p).chat.some(m => m.ch === 'dead'); assert(sees(q.B) && sees(q.C) && !sees(q.D) && !sees(q.A)); assert(!r.channels(q.B).includes('dead'));
  }
  { // thị trưởng: lá phiếu tính 2, cả khi bỏ phiếu lẫn khi quyết định xử hay tha
    const [r, q] = table(['wolf', 'mayor', 'vil', 'vil', 'vil', 'vil', 'vil']); toVote(r); r.vote(q.B, q.A.id); r.vote(q.A, q.C.id); r.vote(q.D, q.C.id); r.timeout();
    assert.deepStrictEqual(r.d.top, [q.A.id, q.C.id], '1 phiếu của Thị trưởng ngang 2 phiếu thường'); const row = r.view(q.E).row.find(x => x.id === q.A.id); assert.deepStrictEqual([row.n, row.m, row.by], [2, 1, [q.B.id]]);
    r.timeout(); assert.strictEqual(r.ph, 'vote'); r.vote(q.B, q.A.id); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'plea');
    r.command(q.B, 'judge', { yes: true }); r.command(q.C, 'judge', { yes: false }); r.timeout(); assert(!q.A.alive, 'xử 2 (Thị trưởng), tha 1'); assert(r.say.startsWith('Xử 2, tha 1.'));
  }
  { // thầy bùa: người bị yểm mất kênh cả làng trong ngày hôm sau, cả làng đều biết; không yểm một người hai đêm liền
    const [r, q, act] = table(['wolf', 'hush', 'vil', 'vil', 'vil', 'vil', 'vil']); act(q.B, [q.C]); act(q.A, [q.G]); r.timeout(); assert.strictEqual(r.mute, q.C.id); assert(r.say.includes('C bị yểm bùa câm'));
    r.timeout(); assert.strictEqual(r.ph, 'talk'); assert.deepStrictEqual(r.channels(q.C), []); assert.deepStrictEqual(r.channels(q.D), ['day']); assert.strictEqual(r.view(q.D).mute, q.C.id);
    r.talk(q.C, 'ư ử'); assert.strictEqual(r.chat.length, 0); toNight(r); assert.strictEqual(r.mute, null); assert.strictEqual(r.view(q.B).act.last, q.C.id); act(q.B, [q.C]); assert.strictEqual(r.n.hush, null, 'chọn lại người đêm qua thì coi như không yểm ai');
  }
  { // chị em sinh đôi: luôn đi hai người, biết nhau, có kênh chat kín riêng
    const lobby = new Room('00000'); const h = lobby.add('Chủ'); lobby.command(h, 'role', { role: 'twin' }); assert.strictEqual(lobby.roles.twin, 2); lobby.command(h, 'role', { role: 'twin' }); assert.strictEqual(lobby.roles.twin, 0); lobby.close();
    const [r, q] = table(['wolf', 'twin', 'twin', 'vil', 'vil', 'vil']); assert.strictEqual(r.view(q.B).ps[2].role, 'twin'); assert(!r.view(q.D).ps[1].role && !r.view(q.A).ps[1].role);
    assert.deepStrictEqual(r.channels(q.B), ['twin']); r.talk(q.B, 'em ơi', 'twin'); const sees = p => r.view(p).chat.some(m => m.ch === 'twin'); assert(sees(q.C) && !sees(q.A) && !sees(q.D));
    q.C.alive = false; assert.deepStrictEqual(r.channels(q.B), [], 'chị em đã chết thì hết kênh');
  }
  { // kẻ lang thang: Sói đến nhà thì vồ hụt; ngủ nhờ nhà bị cắn hoặc nhà Sói thì bị cắn theo; Bảo vệ che nhà nào thì che luôn khách ngủ nhờ
    let [r, q, act] = table(['wolf', 'roam', 'vil', 'vil', 'vil', 'vil']); act(q.B, [q.C]); act(q.A, [q.B]); r.timeout(); assert(q.B.alive && q.C.alive && r.d.dead.length === 0); assert(q.B.notes.some(n => n.endsWith('bạn đi vắng')));
    [r, q, act] = table(['wolf', 'roam', 'vil', 'vil', 'vil', 'vil']); act(q.B, [q.C]); act(q.A, [q.C]); r.timeout(); assert(!q.B.alive && !q.C.alive, 'ngủ nhờ nhà bị cắn');
    [r, q, act] = table(['wolf', 'roam', 'vil', 'vil', 'vil', 'vil', 'vil']); act(q.B, [q.A]); act(q.A, [q.D]); r.timeout(); assert(!q.B.alive && !q.D.alive, 'ngủ nhờ nhà Sói');
    [r, q, act] = table(['wolf', 'roam', 'guard', 'vil', 'vil', 'vil']); act(q.B, [q.D]); act(q.C, [q.D]); act(q.A, [q.D]); r.timeout(); assert(q.B.alive && q.D.alive, 'Bảo vệ che cả chủ lẫn khách');
    [r, q, act] = table(['wolf', 'roam', 'guard', 'vil', 'vil', 'vil']); act(q.B, []); act(q.C, [q.B]); act(q.A, [q.B]); r.timeout(); assert(q.B.alive, 'ở nhà thì Bảo vệ che như thường');
    [r, q, act] = table(['wolf', 'roam', 'vil', 'vil', 'vil'], { calm: true }); act(q.B, [q.A]); r.timeout(); assert(q.B.alive, 'đêm Sói không đi săn thì ngủ nhờ nhà Sói cũng không sao');
  }
  { // kẻ thù dai: bị làng xử thì kéo theo một người đã chọn xử
    const [r, q] = table(['wolf', 'grudge', 'vil', 'vil', 'vil', 'vil', 'vil']); toVote(r); r.vote(q.C, q.B.id); r.timeout(); r.timeout(); assert.strictEqual(r.ph, 'plea');
    r.command(q.C, 'judge', { yes: true }); r.command(q.D, 'judge', { yes: false }); r.command(q.E, 'judge', { yes: true }); r.roll = () => 0; r.timeout();
    assert(!q.B.alive && !q.C.alive && q.D.alive && q.E.alive); assert.deepStrictEqual(r.d.dead.map(o => o.why), ['vote', 'grudge']); assert(r.say.includes('B kéo theo C'));
  }
  { // sói nguyền: một lần cả ván, nạn nhân hoá Sói thay vì chết; nạn nhân được cứu thì lời nguyền vẫn còn
    const [r, q, act] = table(['hex', 'wolf', 'seer', 'vil', 'vil', 'vil', 'vil', 'vil']); assert.strictEqual(r.view(q.A).act.hex, false); assert(!('hex' in r.view(q.B).act));
    act(q.C, [q.D]); act(q.A, [q.C], { hex: true }); act(q.B, [q.C]); r.timeout(); assert(q.C.alive && q.C.turned && r.isWolf(q.C) && r.hexed); assert.strictEqual(r.d.dead.length, 0);
    assert.strictEqual(r.view(q.A).ps[2].role, 'seer'); assert(r.view(q.A).ps[2].turned); assert(!r.view(q.D).ps[2].role); assert(q.B.notes.some(n => n.endsWith('lời nguyền biến C thành Sói')));
    toNight(r); assert.strictEqual(r.job(q.C), 'wolf'); assert(!('hex' in r.view(q.A).act), 'đã dùng thì hết'); assert.strictEqual(r.view(q.A).me.hexed, true);
    const [r2, q2, act2] = table(['hex', 'guard', 'vil', 'vil', 'vil', 'vil']); act2(q2.A, [q2.C], { hex: true }); act2(q2.B, [q2.C]); r2.timeout(); assert(q2.C.alive && !q2.C.turned && !r2.hexed); assert(q2.A.notes.some(n => n.endsWith('bạn vẫn giữ được nó')));
    toNight(r2); assert.strictEqual(r2.view(q2.A).act.hex, false); act2(q2.A, [q2.D]); act2(q2.B, [q2.E]); r2.timeout(); assert(!q2.D.alive && !r2.hexed, 'không bật lời nguyền thì cắn như thường');
  }
  const app = fs.readFileSync(path.join(__dirname, 'public', 'app.js'), 'utf8');
  assert.strictEqual(Number(/const VER = (\d+);/.exec(app)[1]), VER, 'VER trong public/app.js phải bằng VER trong game.js');
  assert(!/setTimeout\(\(\) => ctl\??\.abort\(\)/.test(app), 'hẹn giờ không được cắt "ctl hiện tại": nó sẽ cắt nhầm yêu cầu chờ của lượt sau và báo mất kết nối giả');
  // Trang và máy chủ phải nói về cùng một bộ vai, và vai nào cũng có mặt nạ (thiếu là trang trắng)
  const R = new Function(app.slice(app.indexOf('const R = {'), app.indexOf('\n};', app.indexOf('const R = {')) + 3) + ';return R;')();
  const { M } = new Function(fs.readFileSync(path.join(__dirname, 'public', 'art.js'), 'utf8') + ';return { M };')();
  assert.deepStrictEqual(Object.keys(R).sort(), Object.keys(NAME).sort(), 'danh sách vai ở public/app.js phải khớp game.js');
  for (const k of Object.keys(NAME)) { assert.strictEqual(typeof M[k], 'function', `thiếu mặt nạ cho vai ${k}`); assert(M[k]().length > 50); assert.strictEqual(R[k].n, NAME[k], `tên vai ${k} ở trang khác máy chủ`); assert.strictEqual(!!R[k].x, EXTRA.includes(k)); }
  const arr = n => JSON.parse(new RegExp(n + " = (\\[[^\\]]+\\])").exec(app)[1].replace(/'/g, '"'));
  assert.deepStrictEqual(arr('PACK'), PACK); assert.deepStrictEqual(arr('EXTRA'), EXTRA);
  for (let n = 5; n <= 20; n++) { const r = preset(n), w = r.wolf + r.cub + r.alpha, sum = Object.values(r).reduce((a, b) => a + b, 0); assert(r.wolf >= 1 && w * 2 < n && sum <= n, `bộ vai gợi ý cho ${n} người`); }
  console.log('Các tình huống cụ thể: đạt');
}
(async () => {
  cases();
  const jobs = [];
  for (let n = 5; n <= 20; n++) for (let k = 0; k < 12; k++) jobs.push(() => play(n, { reveal: k % 2 === 0, calm: k % 3 === 0, vote: k % 4 ? 'open' : 'secret' }));
  for (let k = 0; k < 40; k++) jobs.push(() => play(9, {}, { ...preset(8), cupid: 1, half: 1, fool: 1, cub: 1, wolf: 1, elder: 0 }));
  for (let k = 0; k < 40; k++) jobs.push(() => play(10, { reveal: k % 2 === 0 }, { ...preset(8), alpha: 1, prince: 1, sick: 1, cub: k % 2, wolf: 1 }));
  for (let k = 0; k < 40; k++) jobs.push(() => play(14 + k % 3, { reveal: k % 2 === 0 }, { ...preset(8), girl: 1, fox: 1, bear: 1, knight: 1, raven: 1, goat: 1, wild: 1, minion: 1 })); // bản mở rộng
  for (let k = 0; k < 40; k++) jobs.push(() => play(9 + k % 4, { calm: k % 2 === 0, vote: k % 3 ? 'open' : 'secret' }, { ...preset(7), piper: 1, girl: 1, raven: 1, wild: 1 }));
  for (let k = 0; k < 40; k++) jobs.push(() => play(16 + k % 4, { reveal: k % 2 === 0, whisper: k % 3 ? 'night' : 'always' }, { ...preset(8), sleuth: 1, priest: 1, medium: 1, mayor: 1, hush: 1, twin: 2, roam: 1, grudge: 1, hex: 1 })); // đợt hai
  for (let k = 0; k < 40; k++) jobs.push(() => play(10 + k % 5, { calm: k % 2 === 0 }, { wolf: 1, hex: 1, seer: 1, witch: k % 2, roam: 1, priest: 1, hush: 1, grudge: 1, girl: 1, knight: 1 }));
  for (let k = 0; k < 20; k++) jobs.push(() => play(20, { vote: k % 2 ? 'open' : 'secret' }, { wolf: 2, hex: 1, minion: 1, seer: 1, girl: 1, fox: 1, bear: 1, knight: 1, raven: 1, wild: 1, piper: 1, sleuth: 1, priest: 1, medium: 1, mayor: 1, hush: 1, twin: 2, roam: 1 })); // gần đủ cả bản mở rộng
  await Promise.all(Array.from({ length: 24 }, async () => { while (jobs.length) await jobs.pop()(); }));
  assert.strictEqual(bugs, 0, `có ${bugs} lỗi lạ trong lượt của máy`);
  console.log(`Xong ${games} ván:`, kinds); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
