// AXXA License Online Server — Node.js tanpa dependensi eksternal
// Jalankan: ADMIN_TOKEN=rahasia-kuat node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data', 'licenses.json');
const PREFIX = { GYM: 'GYM', BREW: 'BREW', VO: 'VO', TEAM: 'TEAM' };
const CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function loadDb() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch (e) { return { codes: {} }; }
}
function saveDb(db) {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
function checksum(body) {
  let s = 0;
  for (let i = 0; i < body.length; i++) s += (i + 3) * CH.indexOf(body[i]);
  return CH[s % CH.length] + CH[Math.floor(s / CH.length) % CH.length];
}
function makeCode(app) {
  let body = '';
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i++) body += CH[bytes[i] % CH.length];
  return PREFIX[app] + '-' + body.slice(0, 4) + '-' + body.slice(4) + '-' + checksum(body);
}
function send(res, status, obj) {
  const data = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-token',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  });
  res.end(data);
}
function readBody(req) {
  return new Promise((resolve) => {
    let buf = '';
    req.on('data', (c) => { buf += c; if (buf.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(buf || '{}')); } catch (e) { resolve({}); } });
  });
}
function isAdmin(req) {
  if (!ADMIN_TOKEN) return false;
  const t = req.headers['x-admin-token'] || '';
  return crypto.timingSafeEqual(
    crypto.createHash('sha256').update(String(t)).digest(),
    crypto.createHash('sha256').update(ADMIN_TOKEN).digest());
}
function checkLicense(db, code, app, deviceId, bind) {
  const rec = db.codes[code];
  if (!rec) return { ok: false, status: 404, error: 'Kode lisensi tidak ditemukan' };
  if (rec.app !== app) return { ok: false, status: 400, error: 'Kode ini untuk aplikasi ' + rec.app + ', bukan ' + app };
  if (rec.revoked) return { ok: false, status: 403, error: 'Kode lisensi sudah dimatikan penjual' };
  if (rec.expiresAt && Date.now() > rec.expiresAt) return { ok: false, status: 403, error: 'Kode lisensi sudah kedaluwarsa' };
  if (rec.deviceId && rec.deviceId !== deviceId)
    return { ok: false, status: 409, error: 'Kode sudah terikat ke HP lain' };
  if (bind && !rec.deviceId) {
    rec.deviceId = deviceId;
    rec.activatedAt = new Date().toISOString();
    saveDb(db);
  }
  return { ok: true, rec };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'OPTIONS') return send(res, 204, {});

  // Panel admin statis
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    try {
      const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    } catch (e) { return send(res, 500, { error: 'Panel tidak ditemukan' }); }
  }
  if (req.method === 'GET' && url.pathname === '/health')
    return send(res, 200, { ok: true, service: 'axxa-license-online' });

  if (req.method === 'POST' && (url.pathname === '/api/activate' || url.pathname === '/api/verify')) {
    const { code, app, deviceId } = await readBody(req);
    if (!code || !app || !deviceId)
      return send(res, 400, { ok: false, error: 'code, app, dan deviceId wajib diisi' });
    const db = loadDb();
    const r = checkLicense(db, String(code).trim().toUpperCase(),
      String(app).trim().toUpperCase(), String(deviceId),
      url.pathname === '/api/activate');
    if (!r.ok) return send(res, r.status, { ok: false, error: r.error });
    if (url.pathname === '/api/verify' && !r.rec.deviceId)
      return send(res, 409, { ok: false, error: 'Kode belum diaktivasi' });
    return send(res, 200, { ok: true, app: r.rec.app, buyer: r.rec.buyer,
      expiresAt: r.rec.expiresAt || null, activatedAt: r.rec.activatedAt || null });
  }

  if (url.pathname.startsWith('/api/admin/')) {
    if (!isAdmin(req)) return send(res, 401, { ok: false, error: 'Token admin salah' });
    const db = loadDb();
    if (req.method === 'POST' && url.pathname === '/api/admin/codes') {
      const { app, buyer, days } = await readBody(req);
      const appKey = String(app || '').trim().toUpperCase();
      if (!PREFIX[appKey]) return send(res, 400, { ok: false, error: 'app harus GYM, BREW, VO, atau TEAM' });
      let code;
      do { code = makeCode(appKey); } while (db.codes[code]);
      const d = parseInt(days, 10);
      db.codes[code] = {
        code, app: appKey, buyer: buyer || '-', deviceId: null,
        createdAt: new Date().toISOString(), activatedAt: null, revoked: false,
        expiresAt: d > 0 ? Date.now() + d * 86400000 : null
      };
      saveDb(db);
      return send(res, 201, { ok: true, code, app: appKey, buyer: db.codes[code].buyer,
        expiresAt: db.codes[code].expiresAt });
    }
    if (req.method === 'GET' && url.pathname === '/api/admin/codes') {
      const list = Object.values(db.codes).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return send(res, 200, { ok: true, codes: list });
    }
    if (req.method === 'POST' && url.pathname === '/api/admin/revoke') {
      const { code } = await readBody(req);
      const key = String(code || '').trim().toUpperCase();
      if (!db.codes[key]) return send(res, 404, { ok: false, error: 'Kode tidak ditemukan' });
      db.codes[key].revoked = true;
      saveDb(db);
      return send(res, 200, { ok: true, code: key, revoked: true });
    }
    if (req.method === 'POST' && url.pathname === '/api/admin/unbind') {
      const { code } = await readBody(req);
      const key = String(code || '').trim().toUpperCase();
      if (!db.codes[key]) return send(res, 404, { ok: false, error: 'Kode tidak ditemukan' });
      db.codes[key].deviceId = null;
      db.codes[key].activatedAt = null;
      saveDb(db);
      return send(res, 200, { ok: true, code: key, unbound: true });
    }
  }
  return send(res, 404, { ok: false, error: 'Endpoint tidak ditemukan' });
});

server.listen(PORT, () => {
  console.log('AXXA License Online jalan di port ' + PORT);
  if (!ADMIN_TOKEN) console.warn('PERINGATAN: ADMIN_TOKEN belum diset, endpoint admin terkunci.');
});
