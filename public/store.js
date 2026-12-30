'use strict';
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const money = (n) => n.toLocaleString('en-US') + ' د.ع';
  let memory = [];
  const read = () => { try { const c = JSON.parse(localStorage.getItem('shop-cart') || '[]'); return Array.isArray(c) ? c.filter((i) => Number.isInteger(i?.id) && i.qty > 0).map((i) => ({ id: i.id, v: i.v || 0, qty: i.qty })) : []; } catch { return memory; } };
  const write = (c) => { memory = c; try { localStorage.setItem('shop-cart', JSON.stringify(c)); } catch {} count(); };
  function count() { const n = read().reduce((s, i) => s + i.qty, 0), b = $('[data-count]'); b.hidden = !n; b.textContent = n; b.parentElement.setAttribute('aria-label', n ? `السلة، ${n}` : 'السلة'); }
  let timer; const toast = (t) => { const b = $('.toast'); b.textContent = t; b.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => b.classList.remove('on'), 2600); };
  const same = (a, b) => a.id === b.id && a.v === b.v;
  function add(id, v, qty) { const c = read(), f = c.find((i) => same(i, { id, v })); if (f) f.qty = Math.min(20, f.qty + qty); else c.push({ id, v, qty }); write(c); }
  // Variant chosen on the product page: 0 when there is nothing to choose, null when the shopper still has to.
  const chosen = () => { if (!$('.options')) return 0; const r = $('.options input:checked'); $('[data-pick]').hidden = !!r; if (!r) $('.options input:not(:disabled)')?.focus(); return r ? Number(r.value) : null; };
  const wanted = () => { const q = $('[data-qty]'); return Math.max(1, Math.min(20, Math.trunc(Number(q?.value)) || 1)); };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-add]'), b = e.target.closest('[data-buy]');
    const own = (a || b)?.closest('.order'), v = own ? chosen() : 0;
    if ((a || b) && v === null) return;
    if (a) { add(Number(a.dataset.add), v, own ? wanted() : 1); toast(`انضاف «${a.dataset.name}» للسلة`); }
    if (b) { add(Number(b.dataset.buy), v, wanted()); location.href = '/checkout'; }
    const t = e.target.closest('[data-thumb]');
    if (t) { $('[data-stage] img').src = t.dataset.thumb; $$('[data-thumb]').forEach((x) => x.setAttribute('aria-pressed', x === t)); }
    $$('.menu,.seek').forEach((m) => { if (!m.contains(e.target)) m.removeAttribute('open'); });
  });
  $('.options')?.addEventListener('change', (e) => { const i = e.target, q = $('[data-qty]'), p = $('.info [data-price]'); $('[data-pick]').hidden = true; q.max = i.dataset.max; if (Number(q.value) > Number(q.max)) q.value = q.max; if (p.querySelector('strong').textContent !== i.dataset.money) { p.querySelector('strong').textContent = i.dataset.money; } });
  addEventListener('storage', count); addEventListener('pageshow', count); count();

  async function quote() {
    const items = read(); if (!items.length) return null;
    const r = await fetch('/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) });
    if (!r.ok) throw new Error('quote'); const q = await r.json();
    write(q.lines.map((l) => ({ id: l.id, v: l.v, qty: l.qty }))); return q.lines.length ? q : null;
  }
  const emptyCart = () => el('div', { className: 'empty' }, el('p', { textContent: 'سلتك فارغة.' }), el('a', { className: 'btn', href: '/shop', textContent: 'تصفح المنتجات' }));
  const failed = (again) => { const b = el('button', { className: 'btn', type: 'button', textContent: 'حاول مرة ثانية' }); b.onclick = again; return el('div', { className: 'empty' }, el('p', { textContent: 'ما كدرنا نحمّل السلة. تأكد من الإنترنت.' }), b); };
  const totals = (q) => { const row = (a, b, c = '') => el('tr', { className: c }, el('td', { textContent: a }), el('td', { textContent: b })); return [row('المنتجات', money(q.subtotal)), row('التوصيل', q.delivery ? money(q.delivery) : 'مجاني'), row('المجموع', money(q.total), 'total')]; };

  $('.seek')?.addEventListener('toggle', (e) => { if (e.target.open) $('input', e.target).focus(); });

  // Hero: changes every 6s, stops for good on pause, and never starts for people who asked for less motion.
  const hero = $('[data-hero]'), dots = hero ? $$('[data-slide]', hero) : [];
  if (dots.length) {
    const slides = $$('.slide', hero), pause = $('[data-pause]', hero); let at = 0, tick = 0;
    const go = (n) => { at = (n + slides.length) % slides.length; slides.forEach((x, i) => { x.classList.toggle('on', i === at); x.inert = i !== at; }); dots.forEach((d, i) => { if (i === at) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); }); };
    const play = (on) => { clearInterval(tick); tick = on ? setInterval(() => { if (!document.hidden && !hero.matches(':hover,:focus-within')) go(at + 1); }, 6000) : 0; pause.classList.toggle('off', !on); pause.setAttribute('aria-label', on ? 'أوقف الحركة' : 'شغّل الحركة'); };
    dots.forEach((d, i) => { d.onclick = () => { go(i); if (tick) play(true); }; }); pause.onclick = () => play(!tick); play(!matchMedia('(prefers-reduced-motion: reduce)').matches);
    let x0 = null; hero.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true }); hero.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 45) { go(at + (dx > 0 ? 1 : -1)); if (tick) play(true); } }, { passive: true });
  }
  for (const r of $$('[data-rail]')) {
    const rail = $('.rail', r), arrows = $('.arrows', r), [prev, next] = $$('button', arrows);
    const sync = () => { const most = rail.scrollWidth - rail.clientWidth, x = Math.abs(rail.scrollLeft); arrows.hidden = most < 8; prev.disabled = x < 8; next.disabled = x > most - 8; };
    arrows.onclick = (e) => { const b = e.target.closest('button'); if (b) rail.scrollBy({ left: Number(b.dataset.dir) * rail.clientWidth * .8, behavior: 'smooth' }); };
    rail.addEventListener('scroll', sync, { passive: true }); addEventListener('resize', sync); sync();
  }

  const box = $('[data-cart]');
  async function drawCart() {
    let q; try { q = await quote(); } catch { box.replaceChildren(failed(drawCart)); return; }
    if (!q) { box.replaceChildren(emptyCart()); return; }
    const rows = q.lines.map((l) => {
      const pic = el('a', { className: 'pic', href: l.url, tabIndex: -1 }); pic.setAttribute('aria-hidden', 'true'); pic.style.setProperty('--tint', l.color); pic.innerHTML = l.picture; // server-rendered and escaped
      const n = el('input', { type: 'number', min: 1, max: Math.min(20, l.stock) || 1, value: l.qty, inputMode: 'numeric' }); n.setAttribute('aria-label', `عدد ${l.name}`);
      n.onchange = () => { const v = Math.trunc(Number(n.value)); write(read().map((i) => (same(i, l) ? { ...i, qty: Math.max(1, Math.min(20, v || 1)) } : i))); drawCart(); };
      const x = el('button', { className: 'text', type: 'button', textContent: 'حذف' }); x.setAttribute('aria-label', `حذف ${l.name}`); x.onclick = () => { write(read().filter((i) => !same(i, l))); drawCart(); };
      const info = el('div', {}, el('a', { href: l.url, textContent: l.name }), el('p', { className: 'muted', textContent: money(l.price) }));
      if (l.stock < l.qty) info.append(el('p', { className: 'low', textContent: l.stock ? `المتوفر ${l.stock} فقط` : 'نفد حالياً، احذفه حتى تكمل' }));
      return el('div', { className: 'item' }, pic, info, el('div', { className: 'side' }, el('div', { className: 'qty' }, n), el('strong', { textContent: money(l.price * l.qty) }), x));
    });
    const ok = q.lines.every((l) => l.stock >= l.qty);
    const go = ok ? el('a', { className: 'btn dark wide', href: '/checkout', textContent: 'أكمل الطلب' }) : el('p', { className: 'low', textContent: 'عدّل الكميات غير المتوفرة حتى تكمل الطلب.' });
    box.replaceChildren(...rows, el('div', { className: 'cartend' }, el('table', { className: 'sum' }, el('tbody', {}, ...totals(q))), go));
  }
  if (box) drawCart();

  const form = $('[data-checkout]');
  if (form) {
    const side = $('[data-summary]'), err = $('.error', form), key = Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    const draw = async () => {
      try {
        const q = await quote(); if (!q) { $('.check').replaceChildren(emptyCart()); return; }
        side.replaceChildren(el('h2', { textContent: 'طلبك' }), el('table', { className: 'sum' }, el('tbody', {}, ...q.lines.map((l) => el('tr', {}, el('td', { textContent: `${l.name} × ${l.qty}` }), el('td', { textContent: money(l.price * l.qty) }))), ...totals(q))));
      } catch { side.replaceChildren(failed(draw)); }
    }; draw();
    const fail = (t, input) => { err.textContent = t; err.hidden = false; if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); } };
    form.addEventListener('input', (e) => { if (e.target.hasAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); err.hidden = true; } });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); err.hidden = true; $$('[aria-invalid]', form).forEach((i) => i.removeAttribute('aria-invalid'));
      const bad = $$('[required]', form).find((i) => !i.value.trim()); if (bad) return fail(`هذا الحقل مطلوب: ${bad.closest('label').firstChild.textContent}`, bad);
      const btn = $('button', form); btn.disabled = true; btn.textContent = 'جاري إرسال الطلب…';
      try {
        const r = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), key, items: read() }) });
        const d = await r.json(); if (r.ok) { write([]); location.replace(d.url); return; }
        fail(d.error, /موبايل/.test(d.error) ? form.phone : null);
      } catch { fail('ما وصل الطلب. تأكد من الإنترنت وحاول مرة ثانية.'); }
      btn.disabled = false; btn.textContent = 'أكد الطلب';
    });
  }

})();
