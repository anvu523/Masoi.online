'use strict';
/*
 * Máy chủ Ma Sói. Không cần cài thư viện nào: chỉ cần Node 18 trở lên, rồi chạy "node server.js".
 * Trình duyệt giữ một yêu cầu chờ (long polling) và nhận trạng thái mới ngay khi phòng thay đổi,
 * nên chạy được qua wifi, đường hầm Cloudflare và hầu hết nơi đặt web.
 */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { Room, Oops, SPEED } = require('./game');

const PORT = Number(process.env.PORT) || 3000, HOLD = 20000, MAX_ROOMS = 500;
const rooms = new Map();
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' }, TEXT = ['.html', '.js', '.css', '.svg'];
const PUB = path.join(__dirname, 'public');
const files = new Map(['', 'fonts/'].flatMap(d => fs.readdirSync(path.join(PUB, d)).filter(f => TYPES[path.extname(f)]).map(f => ['/' + d + f, path.join(PUB, d, f)]))); files.set('/', path.join(PUB, 'index.html'));
/* Giao diện được đọc một lần lúc khởi động. Nếu đọc lại từ đĩa ở mỗi yêu cầu thì khi sửa mã mà chưa khởi động lại,
   trình duyệt nhận giao diện mới trong khi luật chơi trong bộ nhớ vẫn là bản cũ, và hai bên không hiểu nhau. */
const cache = new Map([...files].map(([u, f]) => [u, fs.readFileSync(f)]));

const lan = () => Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address)
  .sort((a, b) => b.startsWith('192.168.') - a.startsWith('192.168.'));
const json = (res, code, o) => { if (res.writableEnded || res.destroyed) return; res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };

function find(code, token) {
  const r = rooms.get(String(code || '')); if (!r) throw new Oops('Không tìm thấy phòng này. Kiểm tra lại mã nhé.');
  const p = r.byToken(String(token || '')); if (!p) { const e = new Oops('Bạn không còn ở trong phòng này.'); e.gone = true; throw e; }
  return [r, p];
}
function newRoom() {
  if (rooms.size >= MAX_ROOMS) throw new Oops('Máy chủ đang quá đông, thử lại sau nhé.');
  let code; do code = String(crypto.randomInt(10000, 100000)); while (rooms.has(code)); // mã toàn số để bộ gõ tiếng Việt không đổi chữ
  const r = new Room(code); rooms.set(code, r); return r;
}

function poll(req, res, q) {
  const [r, p] = find(q.get('code'), q.get('token')), v = Number(q.get('v')) || 0;
  const was = r.online(p); p.seen = Date.now(); // phải xét "đang có mặt" trước khi ghi nhận lần hỏi này
  const send = () => json(res, 200, r.byToken(p.token) === p ? r.view(p) : { gone: true });
  if (!was) { r.changed(); r.check(); } // vừa có mạng lại: báo cả phòng ngay, không chờ lượt dọn
  if (r.v !== v) return send();
  p.polls++;
  let over = false; const finish = () => { if (over) return; over = true; clearTimeout(t); r.waiters.delete(finish); p.polls--; p.seen = Date.now(); send(); };
  const t = setTimeout(finish, HOLD); r.waiters.add(finish);
  res.on('close', () => { if (!over) { over = true; clearTimeout(t); r.waiters.delete(finish); p.polls--; p.seen = Date.now(); } });
}

function api(q) {
  if (q.a === 'create') { const r = newRoom(); let p; try { p = r.add(q.name); } catch (e) { rooms.delete(r.code); throw e; } return { code: r.code, token: p.token }; }
  if (q.a === 'join') { const r = rooms.get(String(q.code || '').trim()); if (!r) throw new Oops('Không tìm thấy phòng này. Kiểm tra lại mã nhé.'); return { code: r.code, token: r.add(q.name).token }; }
  const [r, p] = find(q.code, q.token); r.command(p, q.a, q); return { ok: true };
}

const server = http.createServer((req, res) => {
  let url; try { url = new URL(req.url, 'http://x'); } catch { res.writeHead(400); return res.end('Địa chỉ không hợp lệ'); } // "//" hay "http://[" từng làm sập máy chủ
  const fail =e => { if (!(e instanceof Oops)) console.error(e); json(res, e instanceof Oops ? 400 : 500, { err: e instanceof Oops ? e.message : 'Máy chủ gặp lỗi.', gone: e.gone }); };
  if (req.method === 'GET' && url.pathname === '/api/poll') { try { poll(req, res, url.searchParams); } catch (e) { e.gone = e instanceof Oops; fail(e); } return; }
  if (req.method === 'GET' && url.pathname === '/api/lan') return json(res, 200, { port: PORT, lan: lan()[0] || null });
  if (req.method === 'POST' && url.pathname === '/api') {
    let b = ''; req.setEncoding('utf8');
    req.on('data', c => { b += c; if (b.length > 4000) req.destroy(); });
    req.on('end', () => { try { let q; try { q = JSON.parse(b); } catch { throw new Oops('Yêu cầu không hợp lệ.'); } if (!q || typeof q !== 'object') throw new Oops('Yêu cầu không hợp lệ.'); json(res, 200, api(q)); } catch (e) { fail(e); } });
    return;
  }
  const f = req.method === 'GET' && files.get(url.pathname); if (!f) { res.writeHead(404); return res.end('Không có trang này'); }
  const ext = path.extname(f); let d = cache.get(url.pathname);
  if (ext === '.html') { // ảnh xem trước của link cần địa chỉ đầy đủ
    const host = /^[\w.:[\]-]+$/.test(req.headers.host || '') ? req.headers.host : 'localhost:' + PORT, https = String(req.headers['x-forwarded-proto'] || '').startsWith('https');
    d = String(d).replaceAll('__ORIGIN__', (https ? 'https://' : 'http://') + host);
  }
  res.writeHead(200, { 'Content-Type': TYPES[ext] + (TEXT.includes(ext) ? '; charset=utf-8' : ''), 'Cache-Control': ext === '.woff2' ? 'max-age=604800' : 'no-cache', 'X-Content-Type-Options': 'nosniff' }); res.end(d);
});

/* Dọn phòng vắng, báo ai vừa rớt mạng, chuyển chủ phòng khi chủ phòng mất kết nối lâu. */
setInterval(() => {
  for (const [code, r] of rooms) {
    const humans = r.ps.filter(p => !p.bot && !p.left), on = humans.filter(p => r.online(p));
    if (on.length) r.lastSeen = Date.now();
    if (Date.now() - (r.lastSeen || r.touched) > 30 * 60e3) { r.close(); rooms.delete(code); continue; }
    const h = r.host; if (h && !r.online(h) && Date.now() - h.seen > 60000 && on[0]) { h.host = false; on[0].host = true; r.changed(); }
    const sig = r.ps.map(p => +r.online(p)).join(''); if (sig !== r.sig) { r.sig = sig; r.changed(); r.check(); }
  }
}, 4000 / Math.min(SPEED, 10)).unref();

if (require.main === module) server.listen(PORT, () => {
  const ip = lan();
  console.log('\n  Ma Sói đang chạy.\n');
  console.log('  Trên máy này:      http://localhost:' + PORT);
  ip.forEach(a => console.log('  Cùng wifi, mở:     http://' + a + ':' + PORT));
  console.log('\n  Chơi khác mạng: mở thêm một cửa sổ lệnh và chạy "npm run online".\n  Dừng: Ctrl + C\n');
});
module.exports = { server, rooms };
