'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const seed = require('./seed');
const { hashPassword, checkPassword, iraqiMobile } = require('./util');
const { GOVERNORATES, STATUSES, RELEASED } = require('./constants');

class UserError extends Error {}

function open(dir, { password, localSetup = false } = {}) {
  fs.mkdirSync(path.join(dir, 'uploads'), { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'shop.db'));
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY, name TEXT NOT NULL, icon TEXT NOT NULL, color TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0, image TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('product','bundle')), name TEXT NOT NULL, category_id INTEGER REFERENCES categories(id),
      price INTEGER NOT NULL CHECK (price > 0), old_price INTEGER, stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0), option_label TEXT NOT NULL DEFAULT '',
      icon TEXT, images TEXT NOT NULL DEFAULT '[]', story TEXT NOT NULL DEFAULT '', specs TEXT NOT NULL DEFAULT '',
      featured INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS variants (
      id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE, name TEXT NOT NULL, price INTEGER CHECK (price > 0), stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0), position INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS variants_product ON variants(product_id);
    CREATE TABLE IF NOT EXISTS bundle_items (
      bundle_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE, product_id INTEGER NOT NULL REFERENCES products(id), PRIMARY KEY (bundle_id, product_id));
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, request_key TEXT UNIQUE, name TEXT NOT NULL, phone TEXT NOT NULL, governorate TEXT NOT NULL,
      address TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', admin_notes TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'new',
      subtotal INTEGER NOT NULL, delivery INTEGER NOT NULL, total INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS orders_created ON orders(created_at);
    CREATE TABLE IF NOT EXISTS order_lines (
      id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, product_id INTEGER, name TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '', price INTEGER NOT NULL, qty INTEGER NOT NULL);
    -- Exactly what an order took from stock, so cancelling returns it even if the product or bundle was edited since.
    CREATE TABLE IF NOT EXISTS order_stock (
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, product_id INTEGER NOT NULL, variant_id INTEGER, qty INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
  `);
  // Shops created before category photos existed.
  if (!db.prepare('PRAGMA table_info(categories)').all().some((c) => c.name === 'image')) db.exec("ALTER TABLE categories ADD COLUMN image TEXT NOT NULL DEFAULT ''");
  const get = (sql, ...a) => db.prepare(sql).get(...a);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);
  const tx = (fn) => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

  const settings = () => ({ ...seed.settings, ...Object.fromEntries(all('SELECT key, value FROM settings').map((r) => [r.key, r.value])) });
  const setSetting = (k, v) => run('INSERT INTO settings VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', k, String(v));
  const hasSetting = (k) => !!get('SELECT 1 x FROM settings WHERE key = ?', k);

  if (!hasSetting('seeded')) tx(() => {
    const cats = seed.categories.map(([n, i, c, img], k) => run('INSERT INTO categories (name, icon, color, position, image) VALUES (?,?,?,?,?)', n, i, c, k, img || '').lastInsertRowid), ids = {};
    for (const p of seed.products) {
      const id = ids[p.name] = run("INSERT INTO products (kind, name, category_id, price, old_price, stock, option_label, icon, story, specs, featured, images) VALUES ('product',?,?,?,?,?,?,?,?,?,?,?)",
        p.name, cats[p.category], p.price, p.old_price ?? null, p.variants ? 0 : 15, p.option_label || '', p.icon, p.story, p.specs, p.featured || 0, JSON.stringify([p.image])).lastInsertRowid;
      (p.variants || []).forEach(([n, s], k) => run('INSERT INTO variants (product_id, name, stock, position) VALUES (?,?,?,?)', id, n, s, k));
    }
    for (const b of seed.bundles) {
      const id = run("INSERT INTO products (kind, name, price, story, featured, images) VALUES ('bundle',?,?,?,1,?)", b.name, b.price, b.story, JSON.stringify([b.image])).lastInsertRowid;
      for (const n of b.items) run('INSERT INTO bundle_items VALUES (?, ?)', id, ids[n]);
    }
    setSetting('seeded', 1);
  });
  // With localSetup the owner picks the password in the browser; otherwise one is generated and printed.
  // A host's ADMIN_PASSWORD applies whenever its value changes there, so it also recovers a lost password.
  // The last applied value is remembered (hashed), so a restart never undoes a change made in the dashboard.
  let firstPassword = null;
  password = String(password || '').trim();
  if (password) {
    const last = settings().env_password;
    if (!hasSetting('password') || !last || !checkPassword(password, last)) {
      const h = hashPassword(password); tx(() => { setSetting('password', h); setSetting('env_password', h); run('DELETE FROM sessions'); }); firstPassword = password;
    }
  } else if (!hasSetting('password') && !localSetup) { firstPassword = crypto.randomBytes(9).toString('base64url'); setSetting('password', hashPassword(firstPassword)); }

  const slides = () => { try { return JSON.parse(settings().slides); } catch { return []; } };
  const categories = () => all('SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.active = 1) shown, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) used FROM categories c ORDER BY position, id');
  const JOINED = 'SELECT p.*, c.name category, c.icon category_icon, c.color FROM products p LEFT JOIN categories c ON c.id = p.category_id';
  function hydrate(p) {
    if (!p) return p;
    p.images = JSON.parse(p.images); p.image = p.images[0] || null; p.icon_name = p.icon || p.category_icon || 'box'; p.color ||= '#44546A'; p.min_price = p.price; p.variants = [];
    if (p.kind === 'bundle') { // available while every item in it is
      p.items = all(`${JOINED} JOIN bundle_items b ON b.product_id = p.id WHERE b.bundle_id = ? ORDER BY b.rowid`, p.id).map(hydrate);
      p.stock = p.items.length ? Math.min(...p.items.map((i) => (i.variants.length ? 0 : i.stock))) : 0;
      const sum = p.items.reduce((s, i) => s + i.price, 0); p.old_price = sum > p.price ? sum : null;
    } else {
      p.variants = all('SELECT * FROM variants WHERE product_id = ? ORDER BY position, id', p.id).map((v) => ({ ...v, own_price: v.price, price: v.price ?? p.price }));
      if (p.variants.length) { p.stock = p.variants.reduce((s, v) => s + v.stock, 0); p.min_price = Math.min(...p.variants.map((v) => v.price)); p.varied = p.variants.some((v) => v.price !== p.min_price); }
    }
    return p;
  }
  const products = ({ kind, category, includeHidden } = {}) => all(`${JOINED} WHERE (? IS NULL OR p.kind = ?) AND (? IS NULL OR p.category_id = ?) ${includeHidden ? '' : 'AND p.active = 1'} ORDER BY p.featured DESC, p.id DESC`, kind ?? null, kind ?? null, category ?? null, category ?? null)
    .map(hydrate).sort((a, b) => (b.stock > 0) - (a.stock > 0));
  const product = (id) => hydrate(get(`${JOINED} WHERE p.id = ?`, id));

  function deliveryFor(subtotal, s = settings()) {
    const free = Number(s.free_from);
    return free > 0 && subtotal >= free ? 0 : Number(s.delivery_fee);
  }
  // What the customer is buying: the product itself, or the chosen variant of it.
  function sellable(id, variantId) {
    const p = product(id);
    if (!p || !p.active) return null;
    if (!p.variants.length) return variantId ? null : { p, name: p.name, price: p.price, stock: p.stock };
    const v = p.variants.find((x) => x.id === variantId);
    return v ? { p, v, name: `${p.name} (${v.name})`, price: v.price, stock: v.stock } : null;
  }

  function createOrder(input) {
    const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const name = text(input.name, 80), address = text(input.address, 300), notes = text(input.notes, 500);
    const phone = iraqiMobile(input.phone), key = text(input.key, 64) || null;
    if (name.length < 2) throw new UserError('اكتب اسمك.');
    if (!phone) throw new UserError('رقم الموبايل غير صحيح. مثال: 07701234567');
    if (!GOVERNORATES.includes(input.governorate)) throw new UserError('اختار المحافظة.');
    if (address.length < 3) throw new UserError('اكتب المنطقة وأقرب نقطة دالة.');
    if (!Array.isArray(input.items) || !input.items.length || input.items.length > 50) throw new UserError('السلة فارغة.');
    const cart = new Map();
    for (const it of input.items) {
      const id = Number(it?.id), v = Number(it?.v || 0), qty = Number(it?.qty);
      if (![id, v, qty].every(Number.isInteger) || qty < 1 || qty > 20) throw new UserError('الكمية غير صحيحة.');
      const k = `${id}:${v}`; cart.set(k, { id, v, qty: (cart.get(k)?.qty || 0) + qty });
    }
    return tx(() => {
      const dup = key && get('SELECT * FROM orders WHERE request_key = ?', key);
      if (dup) return dup; // same submission sent twice
      const need = new Map(), lines = [];
      let subtotal = 0;
      for (const { id, v, qty } of cart.values()) {
        const s = sellable(id, v);
        if (!s || (s.p.kind === 'bundle' && !s.p.items.length)) throw new UserError('أحد المنتجات بسلتك ما عاد متوفر. راجع السلة وجرّب مرة ثانية.');
        subtotal += s.price * qty;
        lines.push([id, s.name, s.p.kind === 'bundle' ? s.p.items.map((i) => i.name).join('، ') : '', s.price, qty]);
        for (const b of s.p.kind === 'bundle' ? s.p.items.map((i) => ({ id: i.id, v: null, name: i.name, stock: i.variants.length ? 0 : i.stock })) : [{ id, v: v || null, name: s.name, stock: s.stock }]) {
          const k = `${b.id}:${b.v}`; need.set(k, { ...b, qty: (need.get(k)?.qty || 0) + qty });
        }
      }
      for (const n of need.values()) if (n.qty > n.stock) throw new UserError(n.stock ? `المتوفر من «${n.name}» هو ${n.stock} فقط.` : `«${n.name}» نفد حالياً.`);
      const delivery = deliveryFor(subtotal);
      const id = run('INSERT INTO orders (code, request_key, name, phone, governorate, address, notes, subtotal, delivery, total) VALUES (?,?,?,?,?,?,?,?,?,?)',
        crypto.randomBytes(5).toString('hex').toUpperCase(), key, name, phone, input.governorate, address, notes, subtotal, delivery, subtotal + delivery).lastInsertRowid;
      for (const l of lines) run('INSERT INTO order_lines (order_id, product_id, name, detail, price, qty) VALUES (?,?,?,?,?,?)', id, ...l);
      for (const n of need.values()) { move(n.id, n.v, -n.qty); run('INSERT INTO order_stock VALUES (?,?,?,?)', id, n.id, n.v, n.qty); }
      return get('SELECT * FROM orders WHERE id = ?', id);
    });
  }
  const move = (id, v, by) => (v ? run('UPDATE variants SET stock = stock + ? WHERE id = ?', by, v) : run('UPDATE products SET stock = stock + ? WHERE id = ?', by, id));

  function setStatus(id, status) {
    if (!Object.hasOwn(STATUSES, status)) throw new UserError('حالة غير معروفة.');
    tx(() => {
      const o = get('SELECT * FROM orders WHERE id = ?', id);
      if (!o) throw new UserError('الطلب غير موجود.');
      const was = RELEASED.includes(o.status), now = RELEASED.includes(status);
      if (was !== now) for (const s of all('SELECT * FROM order_stock WHERE order_id = ?', id)) {
        const p = s.variant_id ? get('SELECT p.name || \' (\' || v.name || \')\' name, v.stock FROM variants v JOIN products p ON p.id = v.product_id WHERE v.id = ?', s.variant_id) : get('SELECT name, stock FROM products WHERE id = ?', s.product_id);
        if (!p) continue; // deleted since
        if (was && p.stock < s.qty) throw new UserError(`ما تگدر ترجّع الطلب فعّال: المتوفر من «${p.name}» ${p.stock} والمطلوب ${s.qty}.`);
        move(s.product_id, s.variant_id, now ? s.qty : -s.qty);
      }
      run('UPDATE orders SET status = ? WHERE id = ?', status, id);
    });
  }

  const inBundles = (id) => all('SELECT p.name FROM bundle_items b JOIN products p ON p.id = b.bundle_id WHERE b.product_id = ?', id).map((r) => r.name).join('، ');
  function saveProduct(id, p, { items = [], variants = [] }) {
    return tx(() => {
      if (id && variants.length && inBundles(id)) throw new UserError(`هذا المنتج داخل عرض: ${inBundles(id)}. المنتجات اللي بيها خيارات ما تدخل بالعروض، شيله من العرض أول.`);
      const cols = Object.keys(p);
      if (id) run(`UPDATE products SET ${cols.map((c) => c + ' = ?').join(', ')} WHERE id = ?`, ...Object.values(p), id);
      else id = Number(run(`INSERT INTO products (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, ...Object.values(p)).lastInsertRowid);
      if (p.kind === 'bundle') {
        run('DELETE FROM bundle_items WHERE bundle_id = ?', id);
        for (const i of items) run('INSERT INTO bundle_items VALUES (?, ?)', id, i);
      } else {
        const had = new Set(all('SELECT id FROM variants WHERE product_id = ?', id).map((v) => v.id));
        variants.forEach((v, k) => {
          if (had.delete(v.id)) run('UPDATE variants SET name = ?, price = ?, stock = ?, position = ? WHERE id = ?', v.name, v.price, v.stock, k, v.id);
          else run('INSERT INTO variants (product_id, name, price, stock, position) VALUES (?,?,?,?,?)', id, v.name, v.price, v.stock, k);
        });
        for (const gone of had) run('DELETE FROM variants WHERE id = ?', gone);
      }
      return id;
    });
  }
  function deleteProduct(id) {
    if (inBundles(id)) throw new UserError(`هذا المنتج داخل عرض: ${inBundles(id)}. شيله من العرض أول.`);
    run('DELETE FROM products WHERE id = ?', id);
  }
  function deleteCategory(id) {
    const n = get('SELECT COUNT(*) n FROM products WHERE category_id = ?', id).n;
    if (n) throw new UserError(`القسم بيه ${n} منتج. انقلهم لقسم ثاني أو احذفهم أول.`);
    run('DELETE FROM categories WHERE id = ?', id);
  }
  return { get, all, run, tx, settings, slides, setSetting, hasSetting, categories, products, product, sellable, deliveryFor, createOrder, setStatus, saveProduct, deleteProduct, deleteCategory, firstPassword, close: () => db.close() };
}
module.exports = { open, UserError };
