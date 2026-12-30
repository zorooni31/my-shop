'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { open, UserError } = require('./db');
const V = require('./store-views');
const A = require('./admin-views');
const C = require('./constants');
const { ICON_NAMES } = require('./art');
const { html, checkPassword, hashPassword, token, sha, iraqiMobile } = require('./util');

const PUBLIC = path.join(__dirname, '..', 'public');
const MIME = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const WEEK = 7 * 864e5;
const has = (o, k) => Object.hasOwn(o, k);

function limiter(max, ms) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.until < now) hits.delete(k); }, 60e3).unref();
  return {
    blocked: (k) => { const h = hits.get(k); return !!h && h.until > Date.now() && h.n >= max; },
    hit: (k) => { const h = hits.get(k); if (h && h.until > Date.now()) h.n++; else hits.set(k, { n: 1, until: Date.now() + ms }); },
  };
}
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function createApp({ dataDir, password, siteUrl = '', trustProxy = false, localSetup = false }) {
  const db = open(dataDir, { password, localSetup });
  const uploads = path.join(dataDir, 'uploads');
  const logins = limiter(8, 15 * 60e3), orderRate = limiter(10, 60 * 60e3);
  siteUrl = siteUrl.replace(/\/+$/, '');

  const ip = (req) => (trustProxy && req.headers['x-forwarded-for']?.split(',').pop().trim()) || req.socket.remoteAddress;
  const secure = (req) => siteUrl.startsWith('https:') || (trustProxy && req.headers['x-forwarded-proto'] === 'https');
  const origin = (req) => siteUrl || `${secure(req) ? 'https' : 'http'}://${req.headers.host || 'localhost'}`;
  function send(res, status, body, headers = {}) {
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...headers }); res.end(res.req.method === 'HEAD' ? undefined : body);
  }
  const sendJson = (res, status, o) => send(res, status, JSON.stringify(o), { 'Content-Type': 'application/json; charset=utf-8' });
  const redirect = (res, to, headers = {}) => send(res, 303, '', { Location: to, ...headers });
  async function body(req, max) {
    const chunks = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > max) throw new HttpError(413, 'الحجم أكبر من المسموح.'); chunks.push(c); }
    return Buffer.concat(chunks);
  }
  async function jsonBody(req) {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'نوع الطلب غير مدعوم.');
    try { const d = JSON.parse(await body(req, 50e3)); if (d && typeof d === 'object') return d; } catch (e) { if (e instanceof HttpError) throw e; }
    throw new HttpError(400, 'الطلب غير مفهوم.');
  }
  function file(req, res, full, cache) {
    fs.stat(full, (e, st) => {
      if (e || !st.isFile()) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
      const tag = `"${st.size.toString(36)}-${Math.trunc(st.mtimeMs).toString(36)}"`, head = { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': cache, ETag: tag };
      if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
      res.writeHead(200, { ...head, 'Content-Length': st.size });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(full).on('error', () => res.destroy()).pipe(res);
    });
  }

  // ---------- storefront ----------
  function storefront(req, res, url) {
    const p = url.pathname, s = db.settings(), q = Object.fromEntries(url.searchParams), o = origin(req);
    const cats = db.categories().filter((c) => c.shown), hasBundles = !!db.get("SELECT 1 x FROM products WHERE kind = 'bundle' AND active = 1");
    const page = (body, extra = {}, status = 200) => send(res, status, String(V.layout({ s, cats, hasBundles, body, path: p, origin: o, ...extra })));
    if (p === '/') return page(V.home({ s, slides: db.slides(), cats, products: db.products({ kind: 'product' }), bundles: db.products({ kind: 'bundle' }) }), { image: db.slides()[0]?.image });
    if (p === '/shop') return page(V.shop({ products: db.products(), cats, q }), { title: 'كل المنتجات', description: `تسوق كل منتجات ${s.brand}. ${s.tagline}`, q: q.q, noindex: !!q.q });
    if (p === '/bundles') return page(V.bundles({ list: db.products({ kind: 'bundle' }) }), { title: 'العروض', description: 'أكثر من منتج بسعر أقل من شرائهم منفصلين.' });
    const cat = cats.find((c) => p === '/c/' + c.id);
    if (cat) return page(V.shop({ products: db.products({ category: cat.id }), cats, cat, q }), { title: cat.name, description: `${cat.name} من ${s.brand}. ${s.tagline}` });
    if (p === '/faq') return page(V.faq({ s }), { title: 'الأسئلة الشائعة', description: `الطلب والدفع والتوصيل من ${s.brand}.`, data: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: V.faqItems(s).map(([a, b]) => ({ '@type': 'Question', name: a, acceptedAnswer: { '@type': 'Answer', text: b } })) } });
    if (p === '/policy') return page(V.policy({ s }), { title: 'التوصيل والإرجاع', description: s.returns });
    if (p === '/contact') return page(V.contact({ s }), { title: 'تواصل معنا', description: `تواصل مع ${s.brand}.` });
    if (p === '/cart') return page(V.cart(), { title: 'السلة', noindex: true });
    if (p === '/checkout') return page(V.checkout(), { title: 'إكمال الطلب', noindex: true });
    let m = p.match(/^\/p\/(\d{1,12})$/);
    const prod = m && db.product(Number(m[1]));
    if (prod?.active) {
      // Same category first, then the rest, so the row is never almost empty.
      const near = db.products(prod.kind === 'bundle' ? { kind: 'bundle' } : { category: prod.category_id }).filter((x) => x.id !== prod.id);
      const similar = [...near, ...db.products({ kind: 'product' }).filter((x) => x.id !== prod.id && x.stock > 0 && !near.some((n) => n.id === x.id))].slice(0, 8);
      return page(V.productPage({ s, p: prod, similar }), { title: prod.name, description: prod.story || undefined, image: prod.image, data: { '@context': 'https://schema.org', '@type': 'Product', name: prod.name, description: prod.story, brand: { '@type': 'Brand', name: s.brand }, ...(prod.image ? { image: o + prod.image } : {}), offers: { '@type': 'Offer', price: prod.min_price, priceCurrency: 'IQD', availability: 'https://schema.org/' + (prod.stock > 0 ? 'InStock' : 'OutOfStock'), url: o + p } } });
    }
    m = p.match(/^\/order\/([A-F0-9]{10})$/);
    const ord = m && db.get('SELECT * FROM orders WHERE code = ?', m[1]);
    if (ord) return page(V.thanks({ s, o: ord, lines: db.all('SELECT * FROM order_lines WHERE order_id = ? ORDER BY id', ord.id) }), { title: 'وصلنا طلبك', noindex: true });
    if (p === '/favicon.svg') return send(res, 200, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="' + V.theme(s) + '"/><path d="M8 12h16l2 14H6zM12 14v-3a4 4 0 0 1 8 0v3" fill="none" stroke="#D9A94E" stroke-width="2.6" stroke-linejoin="round"/></svg>', { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'max-age=3600' });
    if (p === '/robots.txt') return send(res, 200, `User-agent: *\nDisallow: /admin\nDisallow: /order/\nSitemap: ${o}/sitemap.xml\n`, { 'Content-Type': 'text/plain' });
    if (p === '/sitemap.xml') return send(res, 200, String(html`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/shop', '/bundles', '/faq', '/policy', '/contact', ...cats.map((c) => '/c/' + c.id), ...db.products().map((x) => '/p/' + x.id)].map((u) => html`<url><loc>${o}${u}</loc></url>`)}</urlset>`), { 'Content-Type': 'application/xml' });
    return page(V.notFound(), { title: 'الصفحة غير موجودة', noindex: true }, 404);
  }

  function quote(d) {
    const lines = [], seen = new Set();
    for (const it of (Array.isArray(d.items) ? d.items : []).slice(0, 50)) {
      const id = Number(it?.id), v = Number(it?.v || 0), qty = Math.trunc(Number(it?.qty)), key = `${id}:${v}`;
      if (!Number.isInteger(id) || !Number.isInteger(v) || !(qty >= 1) || seen.has(key)) continue;
      const x = db.sellable(id, v); if (!x) continue;
      seen.add(key); lines.push({ id, v, name: x.name, price: x.price, qty: Math.min(20, qty), stock: x.stock, color: x.p.color, url: '/p/' + id, picture: String(V.picture(x.p)) });
    }
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0), delivery = lines.length ? db.deliveryFor(subtotal) : 0;
    return { lines, subtotal, delivery, total: subtotal + delivery };
  }

  // ---------- admin ----------
  const cookie = (req) => /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
  const signedIn = (req) => { const t = cookie(req); return !!t && !!db.get('SELECT 1 x FROM sessions WHERE token_hash = ? AND expires > ?', sha(t), Date.now()); };
  function startSession(req) {
    const t = token(); db.run('DELETE FROM sessions WHERE expires < ?', Date.now()); db.run('INSERT INTO sessions VALUES (?, ?)', sha(t), Date.now() + WEEK);
    return { 'Set-Cookie': `sid=${t}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${WEEK / 1000}${secure(req) ? '; Secure' : ''}` };
  }
  const MSG = { saved: 'انحفظت التعديلات.', added: 'انضاف للمتجر.', deleted: 'انحذف.', stock: 'تحدّث المخزون.', password: 'تغيّرت كلمة السر.' };

  const IMAGE = /^(\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)|\/demo\/[a-z-]+\.webp)$/;
  const text = (f, k, max) => (f.get(k) || '').replace(/\r\n/g, '\n').trim().slice(0, max);
  function whole(raw, label, min, max) { const t = String(raw ?? '').trim(), n = Number(t); if (t === '' || !Number.isInteger(n) || n < min || n > max) throw new UserError(`${label}: اكتب رقم صحيح بين ${min} و${max}.`); return n; }
  const variantsFrom = (f) => { const [ids, names, stocks, prices] = ['v_id', 'v_name', 'v_stock', 'v_price'].map((k) => f.getAll(k)); return names.map((n, i) => ({ id: Number(ids[i]) || null, name: n.trim().slice(0, 60), stock: stocks[i], own_price: prices[i] })).filter((v) => v.name).slice(0, 60); };
  function readProduct(f, kind) {
    const p = { kind, name: text(f, 'name', 80), price: whole(f.get('price'), 'السعر', 250, 1e7), story: text(f, 'story', 1500), active: +f.has('active'), featured: +f.has('featured'), images: JSON.stringify(f.getAll('images').filter((u) => IMAGE.test(u)).slice(0, 6)) };
    if (!p.name) throw new UserError('اكتب الاسم.');
    if (kind === 'bundle') {
      const items = [...new Set(f.getAll('items').map(Number))].filter((i) => { const x = db.product(i); return x?.kind === 'product' && !x.variants.length; });
      if (items.length < 2) throw new UserError('اختار منتجين أو أكثر للعرض.');
      return [p, { items }];
    }
    const category_id = Number(f.get('category_id')), variants = variantsFrom(f).map((v) => ({ id: v.id, name: v.name, stock: whole(v.stock, `مخزون «${v.name}»`, 0, 1e5), price: v.own_price ? whole(v.own_price, `سعر «${v.name}»`, 250, 1e7) : null }));
    if (!db.get('SELECT 1 x FROM categories WHERE id = ?', category_id)) throw new UserError('اختار القسم.');
    if (new Set(variants.map((v) => v.name)).size < variants.length) throw new UserError('أكو خيارين بنفس الاسم.');
    return [{ ...p, category_id, old_price: f.get('old_price') ? whole(f.get('old_price'), 'السعر قبل الخصم', 0, 1e7) || null : null, stock: variants.length ? 0 : whole(f.get('stock'), 'المخزون', 0, 1e5), option_label: variants.length ? text(f, 'option_label', 30) : '', icon: has(ICON_NAMES, f.get('icon') || '') ? f.get('icon') : null, specs: text(f, 'specs', 1500) }, { variants }];
  }
  function dashboard() {
    const live = `status NOT IN ('returned','cancelled')`, local = "date(created_at, '+3 hours')", since = (n) => `${local} > date('now', '+3 hours', '-${n} days')`; // Iraq is UTC+3 all year
    const sum = (w) => db.get(`SELECT COALESCE(SUM(subtotal), 0) n FROM orders WHERE ${w}`).n;
    const by = Object.fromEntries(db.all(`SELECT ${local} d, SUM(subtotal) total, COUNT(*) count FROM orders WHERE ${live} AND ${since(14)} GROUP BY d`).map((r) => [r.d, r]));
    const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() + 3 * 36e5 - (13 - i) * 864e5).toISOString().slice(0, 10); return { label: `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`, total: by[d]?.total || 0, count: by[d]?.count || 0 }; });
    return { days, stats: { fresh: db.get("SELECT COUNT(*) n FROM orders WHERE status = 'new'").n, today: db.get(`SELECT COUNT(*) n FROM orders WHERE ${live} AND ${since(1)}`).n, month: sum(`${live} AND ${since(30)}`), delivered: sum(`status = 'delivered' AND ${since(30)}`) },
      top: db.all(`SELECT l.name, SUM(l.qty) qty FROM order_lines l JOIN orders o ON o.id = l.order_id WHERE o.${live} AND date(o.created_at, '+3 hours') > date('now', '+3 hours', '-30 days') GROUP BY l.name ORDER BY qty DESC LIMIT 6`),
      low: db.all(`SELECT p.id, p.name, p.stock FROM products p WHERE p.kind = 'product' AND p.active = 1 AND p.stock <= ? AND NOT EXISTS (SELECT 1 FROM variants v WHERE v.product_id = p.id)
        UNION ALL SELECT p.id, p.name || ' (' || v.name || ')', v.stock FROM variants v JOIN products p ON p.id = v.product_id WHERE p.active = 1 AND v.stock <= ? ORDER BY 3 LIMIT 10`, ...Array(2).fill(Number(db.settings().low_stock))), recent: db.all('SELECT * FROM orders ORDER BY id DESC LIMIT 6') };
  }
  function csv() {
    // A leading = + - @ would run as a formula in Excel, so such cells get an apostrophe.
    const cell = (v) => '"' + String(v ?? '').replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""') + '"';
    const lines = Object.groupBy(db.all('SELECT * FROM order_lines ORDER BY id'), (l) => l.order_id);
    const rows = db.all("SELECT *, datetime(created_at, '+3 hours') t FROM orders ORDER BY id DESC").map((o) => [o.id, o.t, C.STATUSES[o.status], o.name, o.phone, o.governorate, o.address, (lines[o.id] || []).map((l) => `${l.name} × ${l.qty}`).join('، '), o.subtotal, o.delivery, o.total, o.notes, o.admin_notes]);
    return '\ufeff' + [['رقم الطلب', 'الوقت', 'الحالة', 'الاسم', 'الموبايل', 'المحافظة', 'العنوان', 'المنتجات', 'قيمة المنتجات', 'التوصيل', 'المجموع', 'ملاحظات الزبون', 'ملاحظات المتجر'], ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  }

  async function admin(req, res, url) {
    const p = url.pathname, s = db.settings(), post = req.method === 'POST', q = Object.fromEntries(url.searchParams);
    const page = (title, section, body, { error, status = 200 } = {}) => send(res, status, String(A.layout({ s, title, section, body, error, msg: has(MSG, q.ok || '') ? MSG[q.ok] : '', fresh: section ? db.get("SELECT COUNT(*) n FROM orders WHERE status = 'new'").n : 0 })));
    // First run on the owner's own computer: they choose the password, and only from that computer.
    if (localSetup && !db.hasSetting('password')) {
      const here = /^(127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress) && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '');
      if (!here) throw new HttpError(403, 'اللوحة بعدها ما مجهزة.');
      if (p !== '/admin/setup' || !post) return page('البداية', '', A.setup({ s }));
      const f = new URLSearchParams(String(await body(req, 5e3))), pw = f.get('password') || '';
      const bad = pw.length < 8 || pw.length > 200 ? 'كلمة السر لازم تكون 8 أحرف أو أكثر.' : pw !== f.get('again') ? 'الكلمتين مو متطابقات.' : null;
      if (bad) return page('البداية', '', A.setup({ s }), { error: bad, status: 400 });
      db.setSetting('password', hashPassword(pw)); return redirect(res, '/admin', startSession(req));
    }
    if (p === '/admin/login') {
      if (!post) return signedIn(req) ? redirect(res, '/admin') : page('الدخول', '', A.login({ s }));
      if (logins.blocked(ip(req))) return page('الدخول', '', A.login({ s }), { error: 'محاولات كثيرة. انتظر ربع ساعة وجرّب مرة ثانية.', status: 429 });
      const f = new URLSearchParams(String(await body(req, 5e3)));
      if (!s.password || !checkPassword((f.get('password') || '').slice(0, 200), s.password)) { logins.hit(ip(req)); return page('الدخول', '', A.login({ s }), { error: 'كلمة السر غير صحيحة.', status: 401 }); }
      return redirect(res, '/admin', startSession(req));
    }
    if (!signedIn(req)) { if (p === '/admin/upload') return sendJson(res, 401, { error: 'انتهت الجلسة. سجّل دخول مرة ثانية.' }); return redirect(res, '/admin/login'); }
    if (p === '/admin/upload' && post) {
      const b = await body(req, 5 * 1024 * 1024);
      const ext = b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'jpg' : b.subarray(0, 8).equals(Buffer.from([0x89, 80, 78, 71, 13, 10, 26, 10])) ? 'png' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null;
      if (!ext) return sendJson(res, 400, { error: 'الملف مو صورة JPG أو PNG أو WebP.' });
      const name = `${crypto.randomBytes(16).toString('hex')}.${ext}`; await fs.promises.writeFile(path.join(uploads, name), b);
      return sendJson(res, 200, { url: '/uploads/' + name });
    }
    const f = post ? new URLSearchParams(String(await body(req, 200e3))) : null;
    if (p === '/admin/logout' && post) { db.run('DELETE FROM sessions WHERE token_hash = ?', sha(cookie(req))); return redirect(res, '/admin/login', { 'Set-Cookie': 'sid=; Path=/admin; Max-Age=0' }); }
    if (p === '/admin' && !post) return page('الرئيسية', 'home', A.home({ ...dashboard(), local: localSetup }));
    if (p === '/admin/orders.csv' && !post) return send(res, 200, csv(), { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="orders.csv"' });
    if (p === '/admin/orders' && !post) {
      const st = has(C.STATUSES, q.status || '') ? q.status : null, term = (q.q || '').trim(), like = '%' + (iraqiMobile(term) || term).replace(/[\\%_]/g, '\\$&') + '%';
      const where = "WHERE (? IS NULL OR status = ?) AND (? = '' OR name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' OR CAST(id AS TEXT) = ?)", args = [st, st, term, like, like, term];
      const n = db.get(`SELECT COUNT(*) n FROM orders ${where}`, ...args).n, pages = Math.max(1, Math.ceil(n / 30)), pg = Math.min(pages, Math.max(1, Math.trunc(Number(q.page)) || 1));
      return page('الطلبات', 'orders', A.orders({ q, page: pg, pages, list: db.all(`SELECT * FROM orders ${where} ORDER BY id DESC LIMIT 30 OFFSET ?`, ...args, (pg - 1) * 30), counts: Object.fromEntries(db.all('SELECT status, COUNT(*) n FROM orders GROUP BY status').map((r) => [r.status, r.n])) }));
    }
    let m = p.match(/^\/admin\/orders\/(\d{1,12})$/);
    if (m) {
      const id = Number(m[1]); let error;
      if (!db.get('SELECT 1 x FROM orders WHERE id = ?', id)) throw new HttpError(404, 'الطلب غير موجود.');
      if (post) try { db.setStatus(id, f.get('status')); db.run('UPDATE orders SET admin_notes = ? WHERE id = ?', (f.get('admin_notes') || '').trim().slice(0, 1000), id); return redirect(res, `${p}?ok=saved`); } catch (e) { if (!(e instanceof UserError)) throw e; error = e.message; }
      return page(`طلب ${id}`, 'orders', A.order({ s, o: db.get('SELECT * FROM orders WHERE id = ?', id), lines: db.all('SELECT * FROM order_lines WHERE order_id = ? ORDER BY id', id) }), { error, status: error ? 400 : 200 });
    }
    m = p.match(/^\/admin\/(products|bundles)(?:\/(new|\d{1,12})(?:\/(stock|delete))?)?$/);
    if (m) {
      const [, section, ref, action] = m, kind = section === 'bundles' ? 'bundle' : 'product', list = '/admin/' + section, title = kind === 'bundle' ? 'العروض' : 'المنتجات', cats = db.categories();
      const showList = (o) => { const term = (q.q || '').trim(); return page(title, section, A.products({ kind, cats, q, list: db.products({ kind, category: Number(q.category) || null, includeHidden: true }).filter((x) => x.name.includes(term)) }), o); };
      if (!ref) { if (post) throw new HttpError(405, 'غير مسموح.'); return showList(); }
      const cur = ref === 'new' ? null : db.product(Number(ref));
      if (ref !== 'new' && cur?.kind !== kind) throw new HttpError(404, 'المنتج غير موجود.');
      const form = (v, o) => page(title, section, A.productForm({ p: v, kind, cats, choices: kind === 'bundle' ? db.products({ kind: 'product', includeHidden: true }).filter((x) => !x.variants.length) : [] }), o);
      if (!post) { if (action) throw new HttpError(405, 'غير مسموح.'); return form(cur || {}); }
      try {
        if (action && !cur) throw new HttpError(404, 'المنتج غير موجود.');
        if (action === 'delete') { db.deleteProduct(cur.id); return redirect(res, `${list}?ok=deleted`); }
        if (action === 'stock') { if (kind === 'bundle' || cur.variants.length) throw new UserError('غيّر المخزون من صفحة المنتج.'); db.run('UPDATE products SET stock = ? WHERE id = ?', whole(f.get('stock'), 'المخزون', 0, 1e5), cur.id); return redirect(res, `${list}?ok=stock`); }
        db.saveProduct(cur?.id, ...readProduct(f, kind)); return redirect(res, `${list}?ok=${cur ? 'saved' : 'added'}`);
      } catch (e) {
        if (!(e instanceof UserError)) throw e;
        if (action) return showList({ error: e.message, status: 400 });
        return form({ id: cur?.id, ...Object.fromEntries(f), images: f.getAll('images').filter((u) => IMAGE.test(u)), items: f.getAll('items'), variants: variantsFrom(f), active: +f.has('active'), featured: +f.has('featured') }, { error: e.message, status: 400 });
      }
    }
    m = p.match(/^\/admin\/categories(?:\/(new|\d{1,12})(\/delete)?)?$/);
    if (m) {
      let error;
      if (post) try {
        const id = m[1] === 'new' ? null : Number(m[1]);
        if (!m[1] || (id && !db.get('SELECT 1 x FROM categories WHERE id = ?', id))) throw new HttpError(404, 'القسم غير موجود.');
        if (m[2]) { db.deleteCategory(id); return redirect(res, '/admin/categories?ok=deleted'); }
        const image = IMAGE.test(f.get('image') || '') ? f.get('image') : '', name = text(f, 'name', 40), v = [name, has(ICON_NAMES, f.get('icon') || '') ? f.get('icon') : 'box', /^#[0-9a-f]{6}$/i.test(f.get('color') || '') ? f.get('color') : '#2F5DA8', whole(f.get('position') || 0, 'الترتيب', 0, 999), image];
        if (!name) throw new UserError('اكتب اسم القسم.');
        if (id) db.run('UPDATE categories SET name = ?, icon = ?, color = ?, position = ?, image = ? WHERE id = ?', ...v, id); else db.run('INSERT INTO categories (name, icon, color, position, image) VALUES (?,?,?,?,?)', ...v);
        return redirect(res, `/admin/categories?ok=${id ? 'saved' : 'added'}`);
      } catch (e) { if (!(e instanceof UserError)) throw e; error = e.message; } else if (m[1]) return redirect(res, '/admin/categories');
      return page('الأقسام', 'categories', A.categories({ cats: db.categories() }), { error, status: error ? 400 : 200 });
    }
    if (p === '/admin/settings') {
      if (!post) return page('الإعدادات', 'settings', A.settings({ s }));
      const v = {}; for (const k of ['brand', 'tagline', 'ticker', 'picks_title', 'picks_text', 'story_title', 'story_text', 'whatsapp', 'instagram', 'delivery_time', 'returns', 'delivery_fee', 'free_from', 'low_stock']) v[k] = text(f, k, k === 'story_text' ? 800 : 300);
      v.theme = has(C.THEMES, f.get('theme') || '') ? f.get('theme') : 'brown'; for (const k of ['logo', 'story_image']) v[k] = IMAGE.test(f.get(k) || '') ? f.get(k) : '';
      const bad = !v.brand ? 'اكتب اسم المتجر.' : !v.picks_title ? 'اكتب عنوان قسم المنتجات المميزة.' : v.whatsapp && !iraqiMobile(v.whatsapp) ? 'رقم الواتساب غير صحيح. مثال: 07701234567' : v.instagram && !/^@?[\w.]{1,30}$/.test(v.instagram) ? 'اكتب اسم حساب إنستغرام بس، بدون رابط.' : ['delivery_fee', 'free_from', 'low_stock'].some((k) => !/^\d{1,9}$/.test(v[k])) ? 'الأجور والحدود لازم تكون أرقام.' : null;
      if (bad) return page('الإعدادات', 'settings', A.settings({ s: { ...s, ...v } }), { error: bad, status: 400 });
      db.tx(() => { for (const [k, x] of Object.entries(v)) db.setSetting(k, x); }); return redirect(res, `${p}?ok=saved`);
    }
    if (p === '/admin/slides') {
      if (!post) return page('الواجهة', 'slides', A.slides({ list: db.slides() }));
      const list = [0, 1, 2, 3, 4].map((i) => ({ image: f.get(`image${i}`) || '', image_m: f.get(`mobile${i}`) || '', title: text(f, `title${i}`, 60), text: text(f, `text${i}`, 160), button: text(f, `button${i}`, 30), link: text(f, `link${i}`, 200) }))
        .map((x) => ({ ...x, image: IMAGE.test(x.image) ? x.image : '', image_m: IMAGE.test(x.image_m) ? x.image_m : '' })).filter((x) => x.image || x.title);
      const bad = list.some((x) => !x.image) ? 'كل شريحة تحتاج صورة.' : list.some((x) => !x.title) ? 'كل شريحة تحتاج عنوان.' : list.some((x) => x.link && !/^\/(?!\/)|^https:\/\//.test(x.link)) ? 'الرابط لازم يبدي بـ / أو https://' : null;
      if (bad) return page('الواجهة', 'slides', A.slides({ list }), { error: bad, status: 400 });
      db.setSetting('slides', JSON.stringify(list)); return redirect(res, `${p}?ok=saved`);
    }
    if (p === '/admin/password' && post) {
      const next = f.get('next') || '';
      const bad = !checkPassword((f.get('current') || '').slice(0, 200), s.password) ? 'كلمة السر الحالية غير صحيحة.' : next.length < 8 || next.length > 200 ? 'كلمة السر الجديدة لازم تكون 8 أحرف أو أكثر.' : null;
      if (bad) return page('الإعدادات', 'settings', A.settings({ s }), { error: bad, status: 400 });
      db.setSetting('password', hashPassword(next)); db.run('DELETE FROM sessions'); return redirect(res, '/admin/settings?ok=password', startSession(req));
    }
    throw new HttpError(404, 'الصفحة غير موجودة.');
  }

  async function handle(req, res) {
    const isApi = req.url.startsWith('/api/') || req.url.startsWith('/admin/upload');
    try {
      for (const [k, v] of Object.entries({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" })) res.setHeader(k, v);
      if (secure(req)) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
      let url; try { url = new URL(req.url, 'http://x'); } catch { throw new HttpError(400, 'رابط غير صحيح.'); }
      const p = url.pathname, read = req.method === 'GET' || req.method === 'HEAD';
      if (!read && req.method !== 'POST') throw new HttpError(405, 'غير مسموح.');
      // Browsers always send Origin on cross-site POSTs; refuse any that is not this host.
      if (!read && req.headers.origin) { let h = ''; try { h = new URL(req.headers.origin).host; } catch {} if (h !== req.headers.host && h !== (siteUrl && new URL(siteUrl).host)) throw new HttpError(403, 'الطلب مرفوض.'); }
      if (read && /^\/(store|admin)\.(css|js)$/.test(p)) return file(req, res, path.join(PUBLIC, p), 'no-cache');
      if (read && /^\/fonts\/[a-z-]+\.woff2$/.test(p)) return file(req, res, path.join(PUBLIC, p), 'public, max-age=31536000, immutable');
      if (read && /^\/demo\/[a-z-]+\.webp$/.test(p)) return file(req, res, path.join(PUBLIC, p), 'public, max-age=86400');
      if (read && /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(p)) return file(req, res, path.join(uploads, path.basename(p)), 'public, max-age=31536000, immutable');
      if (p === '/admin' || p.startsWith('/admin/')) return await admin(req, res, url);
      if (p === '/api/quote' && !read) return sendJson(res, 200, quote(await jsonBody(req)));
      if (p === '/api/orders' && !read) {
        const d = await jsonBody(req);
        if (orderRate.blocked(ip(req))) throw new HttpError(429, 'وصلتنا طلبات كثيرة من جهازك. انتظر شوية أو راسلنا على الواتساب.');
        const o = db.createOrder(d); orderRate.hit(ip(req)); return sendJson(res, 201, { url: '/order/' + o.code });
      }
      if (!read) throw new HttpError(405, 'غير مسموح.');
      return storefront(req, res, url);
    } catch (e) {
      const known = e instanceof HttpError || e instanceof UserError, status = e.status || (e instanceof UserError ? 400 : 500), msg = known ? e.message : 'صار خطأ عندنا. حاول مرة ثانية.';
      if (!known) console.error(new Date().toISOString(), req.method, req.url.split('?')[0], e);
      if (res.headersSent) return res.destroy();
      if (status === 413) res.setHeader('Connection', 'close');
      if (isApi) return sendJson(res, status, { error: msg });
      send(res, status, String(html`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>خطأ</title><link rel="stylesheet" href="/store.css"><div class="wrap page narrow"><h1>${msg}</h1><a class="btn" href="/">رجوع للرئيسية</a></div></html>`));
    }
  }
  const server = http.createServer(handle);
  return { server, db };
}
module.exports = { createApp };
