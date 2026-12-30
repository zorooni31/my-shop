'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const { createApp } = require('../lib/app');
const PW = 'owner-pass', dirs = [];
let app, base, cookie;
async function boot(opt) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-')); dirs.push(dir); const a = createApp({ dataDir: dir, ...opt }); await new Promise((r) => a.server.listen(0, '127.0.0.1', r)); return [a, 'http://127.0.0.1:' + a.server.address().port]; }
const stop = (a) => { a.server.close(); a.server.closeAllConnections(); a.db.close(); };
const buyer = { name: 'زبون تجربة', phone: '٠٧٧٠١٢٣٤٥٦٧', governorate: 'بغداد', address: 'الكرادة، قرب الساحة' };
const order = (items, x = {}) => fetch(base + '/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...buyer, items, ...x }) });
const form = (url, o, h = {}) => fetch(base + url, { method: 'POST', redirect: 'manual', headers: { cookie, ...h }, body: new URLSearchParams(o) });
const page = async (u) => { const r = await fetch(base + u, { headers: { cookie } }); return [r.status, await r.text()]; };
const get = (n) => app.db.product(app.db.get('SELECT id FROM products WHERE name = ?', n).id);
const ordered = (k) => app.db.get('SELECT * FROM orders WHERE request_key = ?', k);
before(async () => { [app, base] = await boot({ password: PW }); const r = await fetch(base + '/admin/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ password: PW }) }); cookie = r.headers.get('set-cookie').split(';')[0]; });
after(() => { stop(app); for (const d of dirs) fs.rmSync(d, { recursive: true }); });

test('every page renders', async () => {
  const shirt = get('تيشيرت قطن'), b = get('عرض المكتب');
  for (const u of ['/', '/shop', '/shop?q=' + encodeURIComponent('قطن'), '/shop?q=zzz', '/shop?sort=low&stock=1', '/bundles', '/c/' + shirt.category_id, '/faq', '/policy', '/contact', '/cart', '/checkout', '/p/' + shirt.id, '/p/' + b.id, '/robots.txt', '/sitemap.xml', '/favicon.svg', '/admin', '/admin/orders', '/admin/products', '/admin/products?category=1&q=x', '/admin/categories', '/admin/bundles', '/admin/slides', '/admin/products/new', '/admin/bundles/new', '/admin/products/' + shirt.id, '/admin/bundles/' + b.id, '/admin/settings', '/admin/orders.csv']) {
    const [s, t] = await page(u); assert.equal(s, 200, u); assert.ok(!/undefined|\[object|NaN|>null</.test(t), u); assert.ok(!/عطر|عطور/.test(t), 'perfume text on ' + u);
  }
  for (const u of ['/nope', '/p/9999', '/c/9999', '/admin/products/' + b.id]) assert.equal((await page(u))[0], 404, u);
});
test('admin is closed without a session, and cross-site posts are refused', async () => {
  for (const u of ['/admin', '/admin/orders', '/admin/orders.csv', '/admin/categories']) assert.equal((await fetch(base + u, { redirect: 'manual' })).headers.get('location'), '/admin/login');
  assert.equal((await fetch(base + '/admin/upload', { method: 'POST', body: 'x' })).status, 401);
  assert.equal((await form('/admin/settings', {}, { origin: 'https://evil.example' })).status, 403);
});
test('variant order takes that variant only, with server price, once', async () => {
  const p = get('تيشيرت قطن'), v = p.variants[1], items = [{ id: p.id, v: v.id, qty: 2, price: 1 }];
  const a = await (await order(items, { key: 'a' })).json(), b = await (await order(items, { key: 'a' })).json(); assert.equal(a.url, b.url);
  const n = get('تيشيرت قطن'); assert.equal(n.variants[1].stock, v.stock - 2); assert.equal(n.variants[0].stock, p.variants[0].stock);
  assert.deepEqual([ordered('a').subtotal, ordered('a').delivery, ordered('a').total], [30000, 5000, 35000]); assert.match((await page(a.url))[1], /تيشيرت قطن \(M\)/);
  await form('/admin/orders/' + ordered('a').id, { status: 'cancelled' }); await form('/admin/orders/' + ordered('a').id, { status: 'returned' }); assert.equal(get('تيشيرت قطن').variants[1].stock, v.stock);
});
test('variant must be chosen, belong to the product, and be in stock', async () => {
  const p = get('تيشيرت قطن'), shoe = get('قبعة قطن'), cup = get('كوب سيراميك'), pot = get('قدر طبخ');
  for (const it of [{ id: p.id }, { id: p.id, v: shoe.variants[0].id }, { id: cup.id, v: cup.variants[2].id }, { id: pot.id, v: 1 }]) assert.equal((await order([{ ...it, qty: 1 }])).status, 400);
});
test('bundle and single share stock and cannot oversell', async () => {
  const b = get('عرض المكتب'), lamp = get('مصباح مكتب'); app.db.run('UPDATE products SET stock = 1 WHERE id = ?', lamp.id);
  assert.equal((await order([{ id: b.id, qty: 1 }, { id: lamp.id, qty: 1 }])).status, 400); assert.equal(get('مصباح مكتب').stock, 1);
  await order([{ id: b.id, qty: 1 }], { key: 'b' }); assert.equal(get('مصباح مكتب').stock, 0); assert.equal(get('عرض المكتب').stock, 0);
  await form('/admin/orders/' + ordered('b').id, { status: 'cancelled' }); assert.equal(get('مصباح مكتب').stock, 1);
});
test('bad order input is rejected', async () => {
  const id = get('قدر طبخ').id; for (const x of [{ phone: '123' }, { governorate: 'x' }, { name: '' }, { address: '' }]) assert.equal((await order([{ id, qty: 1 }], x)).status, 400);
  for (const items of [[], [{ id, qty: -1 }], [{ id, qty: 1.5 }], [{ id: 9999, qty: 1 }], 'x', [{ id, v: 'x', qty: 1 }]]) assert.equal((await order(items)).status, 400);
});
test('product with options: add, edit keeps ids, remove one, delete', async () => {
  const v = [['name', 'بنطلون'], ['category_id', '1'], ['price', '20000'], ['active', '1'], ['option_label', 'القياس'], ['v_id', ''], ['v_name', '30'], ['v_stock', '4'], ['v_price', ''], ['v_id', ''], ['v_name', '32'], ['v_stock', '5'], ['v_price', '22000'], ['specs', 'اللون: أسود\r\nصنع محلي']];
  assert.equal((await form('/admin/products/new', v)).status, 303); const p = get('بنطلون'); assert.equal(p.stock, 9); assert.deepEqual(p.variants.map((x) => x.price), [20000, 22000]); assert.match((await page('/p/' + p.id))[1], /من 20,000/);
  const edit = [...v.slice(0, 5), ['v_id', p.variants[1].id], ['v_name', '32'], ['v_stock', '7'], ['v_price', '']]; await form('/admin/products/' + p.id, edit);
  const n = get('بنطلون'); assert.deepEqual(n.variants.map((x) => [x.id, x.stock]), [[p.variants[1].id, 7]]);
  assert.equal((await form('/admin/products/' + p.id, [...edit, ['v_id', ''], ['v_name', '32'], ['v_stock', '1'], ['v_price', '']])).status, 400);
  assert.equal((await form(`/admin/products/${p.id}/delete`, {})).status, 303);
});
test('items in a bundle cannot be deleted or given options', async () => {
  const l = get('مصباح مكتب'); assert.equal((await form(`/admin/products/${l.id}/delete`, {})).status, 400);
  assert.equal((await form('/admin/products/' + l.id, [['name', l.name], ['category_id', l.category_id], ['price', '22000'], ['v_id', ''], ['v_name', 'x'], ['v_stock', '1'], ['v_price', '']])).status, 400); assert.equal(get('مصباح مكتب').variants.length, 0);
});
test('categories: add, rename, delete only when empty', async () => {
  await form('/admin/categories/new', { name: 'كتب', icon: 'book', color: '#112233', position: '9' }); const c = app.db.get("SELECT * FROM categories WHERE name = 'كتب'"); assert.equal(c.icon, 'book');
  await form('/admin/categories/' + c.id, { name: 'كتب وقرطاسية', icon: 'book', color: '#112233', position: '9' }); assert.ok(!(await page('/'))[1].includes('كتب وقرطاسية'));
  assert.equal((await form(`/admin/categories/${c.id}/delete`, {})).status, 303); assert.equal((await form('/admin/categories/1/delete', {})).status, 400);
});
test('settings: theme, delivery and validation', async () => {
  const s = { ...app.db.settings(), brand: 'سوگ التجربة', theme: 'green', delivery_fee: '3000', free_from: '0', logo: 'javascript:x' }; delete s.password; delete s.seeded; delete s.slides;
  assert.equal((await form('/admin/settings', s)).status, 303); const t = (await page('/'))[1]; assert.match(t, /سوگ التجربة/); assert.match(t, /--main:#34463A/); assert.equal(app.db.settings().logo, ''); assert.equal(app.db.deliveryFor(1e6), 3000);
  assert.equal((await form('/admin/settings', { ...s, whatsapp: '12' })).status, 400);
});
test('slides: save, drop empty ones, refuse unsafe links', async () => {
  const one = { image0: '/demo/hero-day.webp', title0: 'عنوان جديد', link0: '/shop', button0: 'يلا' };
  assert.equal((await form('/admin/slides', { ...one, link0: 'javascript:alert(1)' })).status, 400); assert.equal((await form('/admin/slides', { title0: 'بدون صورة' })).status, 400);
  assert.equal((await form('/admin/slides', one)).status, 303); assert.equal(app.db.slides().length, 1); assert.match((await page('/'))[1], /عنوان جديد/);
});
test('customer text is escaped, and formulas are defused in CSV', async () => {
  await order([{ id: get('قدر طبخ').id, qty: 1 }], { key: 'x', name: '<script>alert(1)</script>', address: '=1+1 test' });
  assert.ok(!(await page('/admin/orders/' + ordered('x').id))[1].includes('<script>alert')); assert.match((await page('/admin/orders.csv'))[1], /"'=1\+1/);
});
test('upload accepts images only', async () => {
  const up = (b) => fetch(base + '/admin/upload', { method: 'POST', headers: { cookie }, body: b }); assert.equal((await up('<svg onload=alert(1)>')).status, 400);
  const r = await up(Buffer.from('89504e470d0a1a0a0000', 'hex')); assert.equal((await fetch(base + (await r.json()).url)).headers.get('content-type'), 'image/png');
});
test('first run: the owner chooses the password, from this computer only, once', async () => {
  const [a, b] = await boot({ localSetup: true }); try {
    assert.equal(a.db.firstPassword, null); assert.match(await (await fetch(b + '/admin')).text(), /اختار كلمة سر/);
    const foreign = await new Promise((r) => http.get(b + '/admin', { headers: { host: 'shop.example' } }, (x) => { x.resume(); r(x.statusCode); })); assert.equal(foreign, 403);
    const set = (password, again) => fetch(b + '/admin/setup', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ password, again }) });
    assert.equal((await set('short', 'short')).status, 400); assert.equal((await set('long-enough', 'different1')).status, 400);
    const ok = await set('long-enough', 'long-enough'); assert.equal(ok.headers.get('location'), '/admin'); assert.equal((await fetch(b + '/admin', { headers: { cookie: ok.headers.get('set-cookie').split(';')[0] } })).status, 200);
    assert.equal((await set('hijack-pass', 'hijack-pass')).headers.get('location'), '/admin/login');
  } finally { stop(a); }
});
test('password change ends other sessions, and login is rate limited', async () => {
  const old = cookie, r = await form('/admin/password', { current: PW, next: 'another-pass' }); cookie = r.headers.get('set-cookie').split(';')[0];
  assert.equal((await fetch(base + '/admin', { redirect: 'manual', headers: { cookie: old } })).status, 303); assert.equal((await page('/admin'))[0], 200);
  let last; for (let i = 0; i < 9; i++) last = await fetch(base + '/admin/login', { method: 'POST', body: new URLSearchParams({ password: 'no' }) }); assert.equal(last.status, 429);
});
test('a shop from the previous version opens and keeps its data', () => {
  const { DatabaseSync } = require('node:sqlite'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-')); dirs.push(dir);
  const old = new DatabaseSync(path.join(dir, 'shop.db')); old.exec("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL); INSERT INTO settings VALUES ('seeded','1'),('brand','محلي'),('theme','blue'); CREATE TABLE categories (id INTEGER PRIMARY KEY, name TEXT NOT NULL, icon TEXT NOT NULL, color TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0); INSERT INTO categories VALUES (1,'قديم','box','#112233',0)"); old.close();
  const db = require('../lib/db').open(dir, { password: 'x' }); assert.equal(db.categories()[0].image, ''); assert.equal(db.settings().brand, 'محلي'); assert.equal(db.slides().length, 3); db.close();
});
test('ADMIN_PASSWORD added after the first run takes over; dashboard changes survive restarts', () => {
  const { open } = require('../lib/db'), { checkPassword, hashPassword } = require('../lib/util'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-')); dirs.push(dir);
  const start = (password, check, then) => { const db = open(dir, { password }); assert.ok(checkPassword(check || db.firstPassword, db.settings().password)); then?.(db); db.close(); };
  start(undefined, null); // generated
  start(' from-host-1 ', 'from-host-1', (db) => db.setSetting('password', hashPassword('from-dashboard')));
  start('from-host-1', 'from-dashboard'); start('from-host-2', 'from-host-2');
});
