// Tes alur login, daftar, dan keluar. Jalankan: npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');

const PORT = 3900 + Math.floor(Math.random() * 90), B = 'http://localhost:' + PORT;
let proc;

const call = async (p, o = {}, cookie) => {
  const r = await fetch(B + p, { ...o, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) } });
  const ck = (r.headers.get('set-cookie') || '').split(';')[0];
  let j = null; try { j = await r.json(); } catch (e) { /* bukan JSON */ }
  return { status: r.status, json: j, cookie: ck };
};
const post = (p, data, cookie) => call(p, { method: 'POST', body: JSON.stringify(data || {}) }, cookie);

before(async () => {
  proc = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, DB_PATH: ':memory:' }, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(B + '/api/me'); return; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  throw new Error('Server tidak mau jalan');
});
after(() => proc && proc.kill());

test('belum login: /api/me false, data dikunci', async () => {
  assert.strictEqual((await call('/api/me')).json.ok, false);
  assert.strictEqual((await call('/api/store')).status, 401);
  assert.strictEqual((await call('/api/tables')).status, 401);
});

test('login salah ditolak, login benar membuat sesi', async () => {
  assert.strictEqual((await post('/api/login', { username: 'admin', password: 'salah' })).json.ok, false);
  const r = await post('/api/login', { username: 'Admin', password: 'admin123' });
  assert.strictEqual(r.json.ok, true);
  assert.strictEqual(r.json.user.role, 'admin');
  assert.ok(r.cookie.startsWith('ml_sid='));
  assert.strictEqual((await call('/api/me', {}, r.cookie)).json.user.username, 'admin');
});

test('keluar menghapus sesi di server', async () => {
  const r = await post('/api/login', { username: 'pengguna', password: 'user123' });
  assert.strictEqual((await post('/api/logout', {}, r.cookie)).json.ok, true);
  assert.strictEqual((await call('/api/me', {}, r.cookie)).json.ok, false);   // cookie lama tidak berlaku lagi
});

test('daftar: validasi, duplikat, dan peran selalu pengguna', async () => {
  assert.strictEqual((await post('/api/register', { name: 'A', username: 'ab' , password: 'abcd' })).json.ok, false);
  assert.strictEqual((await post('/api/register', { name: 'A', username: 'budi_1' })).json.ok, false);
  const r = await post('/api/register', { name: 'Budi', username: 'Budi_1', password: 'abcd', role: 'superadmin' });
  assert.strictEqual(r.json.ok, true);
  assert.strictEqual(r.json.user.role, 'pengguna');
  assert.strictEqual((await call('/api/me', {}, r.cookie)).json.user.username, 'budi_1');
  assert.strictEqual((await post('/api/register', { name: 'Budi', username: 'budi_1', password: 'abcd' })).json.ok, false);
});

test('akses dibatasi per peran', async () => {
  const user = await post('/api/login', { username: 'pengguna', password: 'user123' });
  const admin = await post('/api/login', { username: 'admin', password: 'admin123' });
  assert.strictEqual((await call('/api/tables', {}, user.cookie)).status, 403);
  assert.strictEqual((await call('/api/tables', {}, admin.cookie)).status, 200);
  const put = c => call('/api/store/mylaundry.super.v1', { method: 'PUT', body: JSON.stringify({ value: '{}' }) }, c);
  assert.strictEqual((await put(admin.cookie)).status, 403);
});

test('file sensitif tidak bisa diunduh', async () => {
  for (const f of ['/server.js', '/package.json', '/laundry.db', '/.gitignore']) {
    assert.strictEqual((await fetch(B + f)).status, 404, f);
  }
});
