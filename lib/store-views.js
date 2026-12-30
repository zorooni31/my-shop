'use strict';
const { html, raw, json, money, waNumber, latinDigits } = require('./util');
const { svg } = require('./art');
const C = require('./constants');

const icon = {
  bag: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h3l2.2 11h10L21 7H7"/><circle cx="9.5" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/></svg>'),
  search: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>'),
  prev: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'),
  next: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'),
  star: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.4-6 3.4 1.3-6.7-5-4.6 6.8-.8z"/></svg>'),
  cash: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/></svg>'),
  truck: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 6h12v11H2zM14 10h4l4 4v3h-8z"/><circle cx="6.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/></svg>'),
  check: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8l8-4 8 4v8l-8 4-8-4zM8.5 12l2.5 2.5 4.5-5"/></svg>'),
  menu: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'),
};
const tint = (p) => raw(`style="--tint:${/^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#44546A'}"`);
function picture(p, eager) {
  if (p.image) return html`<img src="${p.image}" alt="${p.name}" width="600" height="600" ${raw(eager ? '' : 'loading="lazy"')}>`;
  if (p.kind === 'bundle') return html`<span class="combo">${p.items.slice(0, 4).map((i) => html`<span ${tint(i)}>${i.image ? html`<img src="${i.image}" alt="">` : svg(i.icon_name)}</span>`)}</span>`;
  return svg(p.icon_name);
}
const pal = (s) => C.THEMES[s.theme] || C.THEMES.brown, theme = (s) => pal(s)[1];
const searchForm = (q = '') => html`<form class="find" action="/shop" role="search"><input type="search" name="q" value="${q}" aria-label="ابحث عن منتج" placeholder="ابحث عن منتج"><button class="btn">بحث</button></form>`;

function layout({ s, cats, hasBundles, title, description, body, path, origin, noindex, image, data, q }) {
  const wa = waNumber(s.whatsapp), full = title ? `${title} | ${s.brand}` : `${s.brand} | ${s.tagline}`, desc = description || s.hero_text;
  const nav = html`${cats.map((c) => html`<a href="/c/${c.id}" ${raw(path === '/c/' + c.id ? 'aria-current="page"' : '')}>${c.name}</a>`)}${hasBundles ? html`<a href="/bundles" ${raw(path === '/bundles' ? 'aria-current="page"' : '')}>العروض</a>` : ''}`;
  const brand = s.logo ? html`<img src="${s.logo}" alt="${s.brand}">` : html`<b>${s.brand}</b>`;
  return html`<!doctype html>
<html lang="ar" dir="rtl" style="--main:${theme(s)};--band:${pal(s)[2]}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${full}</title><meta name="description" content="${desc}">
${noindex ? raw('<meta name="robots" content="noindex">') : html`<link rel="canonical" href="${origin}${path}">`}
<meta property="og:title" content="${full}"><meta property="og:description" content="${desc}"><meta property="og:locale" content="ar_IQ">${image ? html`<meta property="og:image" content="${origin}${image}">` : ''}
<meta name="theme-color" content="#F7F0E6"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/readex-pro-arabic-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/store.css">${data ? html`<script type="application/ld+json">${json(data)}</script>` : ''}</head>
<body><a class="skip" href="#main">انتقل للمحتوى</a>
<header class="top"><div class="wrap bar">
<details class="menu"><summary aria-label="القائمة">${icon.menu}</summary><nav aria-label="القائمة"><a href="/shop">كل المنتجات</a>${nav}<a href="/faq">الأسئلة الشائعة</a><a href="/contact">تواصل معنا</a></nav></details>
<a class="brand" href="/">${brand}</a>
<nav class="links" aria-label="الأقسام"><a href="/shop" ${raw(path === '/shop' ? 'aria-current="page"' : '')}>كل المنتجات</a>${nav}</nav>
<div class="tools"><details class="seek"><summary aria-label="بحث">${icon.search}</summary><div class="panel"><div class="wrap">${searchForm(q)}</div></div></details><a href="/cart" aria-label="السلة">${icon.bag}<span class="count" data-count hidden></span></a></div></div></header>
<main id="main">${body}</main>
<footer class="wrap"><div class="foot"><div><p class="brand">${brand}</p><p class="muted">${s.tagline}</p></div>
<nav aria-label="روابط"><a href="/shop">كل المنتجات</a>${hasBundles ? html`<a href="/bundles">العروض</a>` : ''}<a href="/policy">التوصيل والإرجاع</a><a href="/faq">الأسئلة الشائعة</a><a href="/contact">تواصل معنا</a></nav>${wa ? html`<p>واتساب: <a href="https://wa.me/${wa}" dir="ltr">+${wa}</a></p>` : ''}</div></footer>
${wa ? html`<a class="wa" href="https://wa.me/${wa}" target="_blank" rel="noopener">واتساب</a>` : ''}
<div class="toast" role="status" aria-live="polite"></div><script src="/store.js" defer></script></body></html>`;
}

const saving = (p) => !p.varied && p.old_price > p.min_price ? html`<p class="save">توفّر ${money(p.old_price - p.min_price)}</p>` : '';
const price = (p) => html`<p class="price" data-price><strong>${p.varied ? 'من ' : ''}${money(p.min_price)}</strong>${!p.varied && p.old_price > p.min_price ? html` <s><span class="sr">بدل </span>${money(p.old_price)}</s>` : ''}</p>`;
const url = (p) => '/p/' + p.id;
function card(p) {
  const act = p.stock <= 0 ? html`<button class="btn" type="button" disabled>غير متوفر حالياً</button>` : p.variants.length ? html`<a class="btn" href="${url(p)}">اختار ${p.option_label || 'النوع'}</a>` : html`<button class="btn" type="button" data-add="${p.id}" data-name="${p.name}"><span aria-hidden="true">+</span> أضف للسلة</button>`;
  return html`<article class="card ${p.stock <= 0 ? 'out' : ''}" ${tint(p)}><a class="pic" href="${url(p)}" tabindex="-1" aria-hidden="true">${picture(p)}</a><h3><a href="${url(p)}">${p.name}</a></h3><p class="muted">${p.kind === 'bundle' ? p.items.map((i) => i.name).join(' + ') : p.category || ''}</p>${price(p)}${saving(p)}${act}</article>`;
}
const grid = (list) => html`<div class="grid">${list.map(card)}</div>`;
// Horizontal row that scrolls by touch, by keyboard, or with its arrows.
const rail = (title, items, cls = '') => html`<div class="railbox" data-rail><div class="head"><h2>${title}</h2><div class="arrows" hidden><button type="button" data-dir="1" aria-label="السابق">${icon.prev}</button><button type="button" data-dir="-1" aria-label="التالي">${icon.next}</button></div></div><div class="rail ${cls}" tabindex="0" role="group" aria-label="${title}">${items}</div></div>`;
const lines = (t) => String(t).split('\n').map((x) => x.trim()).filter(Boolean);

function home({ s, slides, cats, products, bundles }) {
  const live = products.filter((p) => p.stock > 0), picks = products.filter((p) => p.featured).slice(0, 8), rest = live.filter((p) => !picks.includes(p)), more = (rest.length >= 6 ? rest : live).slice(0, 12), tick = lines(s.ticker);
  return html`<h1 class="sr">${s.brand}، ${s.tagline}</h1>
${slides.length ? html`<section class="hero" data-hero aria-roledescription="عارض صور" aria-label="الواجهة">${slides.map((x, i) => html`<div class="slide ${i ? '' : 'on'}" ${raw(i ? 'inert' : '')}><picture>${x.image_m ? html`<source media="(max-width:680px)" srcset="${x.image_m}">` : ''}<img src="${x.image}" alt="" ${raw(i ? 'loading="lazy"' : 'fetchpriority="high"')}></picture><div class="wrap say"><h2>${x.title}</h2>${x.text ? html`<p>${x.text}</p>` : ''}${x.button ? html`<a class="btn" href="${x.link || '/shop'}">${x.button}</a>` : ''}</div></div>`)}
${slides.length > 1 ? html`<div class="wrap dots">${slides.map((x, i) => html`<button type="button" data-slide="${i}" aria-label="الصورة ${i + 1}" ${raw(i ? '' : 'aria-current="true"')}></button>`)}<button type="button" class="pause" data-pause aria-label="أوقف الحركة"></button></div>` : ''}</section>` : ''}
${tick.length ? html`<div class="ticker"><div class="run">${[0, 1, 2, 3].map((k) => html`<ul ${raw(k ? 'aria-hidden="true"' : '')}>${tick.map((t) => html`<li>${icon.star}${t}</li>`)}</ul>`)}</div></div>` : ''}
${cats.length ? html`<section class="wrap block">${rail('تسوق حسب القسم', cats.map((c) => html`<a class="tile" href="/c/${c.id}" ${tint(c)}>${c.image ? html`<img src="${c.image}" alt="" loading="lazy">` : svg(c.icon)}<span>${c.name}</span></a>`), 'tiles')}</section>` : ''}
${bundles.length ? html`<section class="band"><div class="wrap block">${rail('عروض بسعر أوفر', bundles.map(card), bundles.length < 4 ? 'four few' : 'four')}<p class="mid"><a class="btn ghost" href="/bundles">شوف كل العروض</a></p></div></section>` : ''}
${picks.length ? html`<section class="wrap block"><div class="title"><h2>${s.picks_title}</h2>${s.picks_text ? html`<p class="muted">${s.picks_text}</p>` : ''}</div>${grid(picks)}</section>` : ''}
${more.length ? html`<section class="wrap block">${rail(rest.length >= 6 ? 'منتجات أكثر' : 'كل المنتجات', more.map(card), 'small')}<p class="mid"><a class="btn line" href="/shop">شوف كل المنتجات</a></p></section>` : ''}
${!products.length ? html`<p class="wrap empty">المنتجات تنضاف قريباً.</p>` : ''}
${s.story_title ? html`<section class="wrap block story ${s.story_image ? '' : 'noimg'}">${s.story_image ? html`<img src="${s.story_image}" alt="" loading="lazy">` : ''}<div><h2>${s.story_title}</h2><p class="prewrap">${s.story_text}</p><a class="btn line" href="/contact">تواصل معنا</a></div></section>` : ''}
<section class="wrap promises"><div>${icon.cash}<h3>الدفع عند الاستلام</h3><p>نقداً للمندوب</p></div><div>${icon.truck}<h3>توصيل لكل المحافظات</h3><p>${s.delivery_time}</p></div><div>${icon.check}<h3>افحص قبل ما تدفع</h3><p>طلبك قدامك قبل الدفع</p></div></section>`;
}

const norm = (t) => latinDigits(t).replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
function shop({ products, cats, cat, q }) {
  const term = norm((q.q || '').trim().slice(0, 60)), words = term.split(/\s+/).filter(Boolean);
  let list = products.filter((p) => { const t = norm([p.name, p.category, p.story, p.specs, ...p.variants.map((v) => v.name)].join(' ')); return words.every((w) => t.includes(w)); });
  if (q.stock === '1') list = list.filter((p) => p.stock > 0);
  if (q.sort === 'low') list = [...list].sort((a, b) => a.min_price - b.min_price);
  if (q.sort === 'high') list = [...list].sort((a, b) => b.min_price - a.min_price);
  if (q.sort === 'new') list = [...list].sort((a, b) => b.id - a.id);
  const opt = (v, t) => html`<option value="${v}" ${raw(v === (q.sort || '') ? 'selected' : '')}>${t}</option>`;
  return html`<div class="wrap page"><h1>${cat ? cat.name : term ? `نتائج «${q.q.trim().slice(0, 60)}»` : 'كل المنتجات'}</h1>
<form class="filters" action="${cat ? '/c/' + cat.id : '/shop'}">${term ? html`<input type="hidden" name="q" value="${q.q}">` : ''}<label>الترتيب<select name="sort">${opt('', 'المقترح')}${opt('new', 'الأحدث')}${opt('low', 'الأقل سعراً')}${opt('high', 'الأعلى سعراً')}</select></label><label class="tick"><input type="checkbox" name="stock" value="1" ${raw(q.stock === '1' ? 'checked' : '')}>المتوفر فقط</label><button class="btn">طبّق</button><p class="muted">${list.length} منتج</p></form>
${list.length ? grid(list) : html`<div class="empty"><p>${term ? 'ما لگينا منتج بهذا الاسم. جرّب كلمة ثانية أو تصفح الأقسام.' : 'ماكو منتجات هنا حالياً.'}</p><p class="row">${cats.map((c) => html`<a class="btn line" href="/c/${c.id}">${c.name}</a>`)}</p></div>`}</div>`;
}
const bundles = ({ list }) => html`<div class="wrap page"><h1>العروض</h1><p class="lead">أكثر من منتج بسعر أقل من شرائهم منفصلين.</p>${list.length ? grid(list) : html`<p class="empty">ماكو عروض حالياً.</p>`}</div>`;

const specList = (t) => t.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.indexOf(':'); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : ['', l]; });
function productPage({ s, p, similar }) {
  const specs = specList(p.specs), low = p.stock > 0 && p.stock <= Number(s.low_stock) && !p.variants.length;
  return html`<div class="wrap product" ${tint(p)}><div class="gallery"><div class="stage" data-stage>${picture(p, true)}</div>${p.images.length > 1 ? html`<div class="thumbs">${p.images.map((u, i) => html`<button type="button" data-thumb="${u}" aria-label="صورة ${i + 1}" ${raw(i ? '' : 'aria-pressed="true"')}><img src="${u}" alt=""></button>`)}</div>` : ''}</div>
<div class="info">${p.category ? html`<p class="crumb"><a href="/c/${p.category_id}">${p.category}</a></p>` : ''}<h1>${p.name}</h1>${price(p)}${saving(p)}<p class="lead prewrap">${p.story}</p>
${p.kind === 'bundle' ? html`<h2>داخل العرض</h2><ul class="inside">${p.items.map((i) => html`<li>${i.active ? html`<a href="${url(i)}">${i.name}</a>` : i.name}<span class="muted">${money(i.price)}</span></li>`)}</ul>` : ''}
<div class="order">${p.variants.length ? html`<fieldset class="options"><legend>${p.option_label || 'النوع'}</legend>${p.variants.map((v) => html`<label><input type="radio" name="variant" value="${v.id}" data-money="${money(v.price)}" data-max="${Math.min(20, v.stock)}" ${raw(v.stock > 0 ? '' : 'disabled')}><span>${v.name}${v.stock > 0 ? '' : html`<span class="sr"> (نفد)</span>`}</span></label>`)}</fieldset><p class="low" data-pick role="alert" hidden>اختار ${p.option_label || 'النوع'} أول.</p>` : ''}
<div class="buy">${p.stock > 0 ? html`<label class="qty">العدد<input type="number" inputmode="numeric" min="1" max="${Math.min(20, p.stock)}" value="1" data-qty></label><button class="btn line" type="button" data-add="${p.id}" data-name="${p.name}">أضف للسلة</button><button class="btn" type="button" data-buy="${p.id}">اطلب الآن</button>` : html`<button class="btn" type="button" disabled>نفد حالياً</button>`}</div></div>
${low ? html`<p class="low">باقي ${p.stock} بالمخزن</p>` : ''}
${specs.length ? html`<h2>المواصفات</h2><dl class="specs">${specs.map(([k, v]) => html`<div>${k ? html`<dt>${k}</dt>` : ''}<dd>${v}</dd></div>`)}</dl>` : ''}
<h2>التوصيل والإرجاع</h2><p>${s.delivery_time}. ${s.returns}</p></div></div>
${similar.length ? html`<section class="wrap block">${rail('ممكن يعجبك', similar.map(card))}</section>` : ''}`;
}

const cart = () => html`<div class="wrap page"><h1>السلة</h1><div data-cart><p class="muted">جاري تحميل السلة…</p></div><noscript>فعّل JavaScript حتى تستخدم السلة.</noscript></div>`;
const checkout = () => html`<div class="wrap page"><h1>إكمال الطلب</h1><div class="check"><form data-checkout novalidate>
<label>الاسم<input name="name" autocomplete="name" required maxlength="80"></label>
<label>رقم الموبايل<input name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="07701234567" required maxlength="20"></label>
<label>المحافظة<select name="governorate" required><option value="">اختار المحافظة</option>${C.GOVERNORATES.map((g) => html`<option>${g}</option>`)}</select></label>
<label>المنطقة وأقرب نقطة دالة<input name="address" autocomplete="street-address" required maxlength="300"></label>
<label>ملاحظات (اختياري)<textarea name="notes" rows="2" maxlength="500"></textarea></label>
<p class="error" role="alert" hidden></p><button class="btn wide">أكد الطلب</button><p class="muted">الدفع نقداً عند الاستلام. نتصل بيك حتى نأكد الطلب.</p></form>
<aside data-summary aria-label="ملخص الطلب"></aside></div></div>`;
const thanks = ({ s, o, lines }) => html`<div class="wrap page narrow"><h1>وصلنا طلبك</h1><p class="lead">شكراً ${o.name}. راح نتصل على <bdi>${o.phone}</bdi> حتى نأكد الطلب قبل التوصيل.</p><p>رقم الطلب: <strong>${o.id}</strong></p>
<table class="sum"><tbody>${lines.map((l) => html`<tr><td>${l.name} × ${l.qty}</td><td>${money(l.price * l.qty)}</td></tr>`)}<tr><td>التوصيل</td><td>${o.delivery ? money(o.delivery) : 'مجاني'}</td></tr><tr class="total"><td>المجموع عند الاستلام</td><td>${money(o.total)}</td></tr></tbody></table>
<p class="muted">مدة التوصيل: ${s.delivery_time}.</p><a class="btn" href="/shop">كمّل التسوق</a></div>`;

const faqItems = (s) => [
  ['شلون أطلب؟', 'أضف المنتج للسلة، واكتب اسمك ورقمك ومحافظتك وأقرب نقطة دالة. نتصل بيك حتى نأكد الطلب. ما تحتاج حساب.'],
  ['شلون أدفع؟', 'نقداً للمندوب عند الاستلام.'],
  ['شكد أجور التوصيل؟', Number(s.delivery_fee) ? `${money(s.delivery_fee)} لكل محافظات العراق${Number(s.free_from) ? `، ومجاني للطلبات من ${money(s.free_from)} وفوق` : ''}.` : 'التوصيل مجاني حالياً لكل محافظات العراق.'],
  ['شكد ياخذ التوصيل؟', s.delivery_time + '.'], ['وإذا المنتج بيه مشكلة؟', s.returns]];
const faq = ({ s }) => html`<div class="wrap page narrow"><h1>الأسئلة الشائعة</h1>${faqItems(s).map(([a, b]) => html`<details class="qa"><summary>${a}</summary><p>${b}</p></details>`)}</div>`;
const policy = ({ s }) => html`<div class="wrap page narrow"><h1>التوصيل والإرجاع</h1><h2>التوصيل</h2><p>${faqItems(s)[2][1]}</p><p>${s.delivery_time}.</p><h2>الإرجاع</h2><p>${s.returns}</p><h2>معلوماتك</h2><p>نستخدم اسمك ورقمك وعنوانك لتأكيد الطلب وتوصيله فقط.</p></div>`;
const contact = ({ s }) => { const wa = waNumber(s.whatsapp), ig = s.instagram.replace(/^@/, ''); return html`<div class="wrap page narrow"><h1>تواصل معنا</h1><p class="lead">عندك سؤال عن منتج أو عن طلبك؟</p>${wa ? html`<p><a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">راسلنا على الواتساب</a></p><p>الهاتف: <a href="tel:+${wa}" dir="ltr">+${wa}</a></p>` : ''}${ig ? html`<p>إنستغرام: <a href="https://www.instagram.com/${ig}/" target="_blank" rel="noopener" dir="ltr">@${ig}</a></p>` : ''}${!wa && !ig ? html`<p>معلومات التواصل تنضاف قريباً.</p>` : ''}</div>`; };
const notFound = () => html`<div class="wrap page narrow"><h1>هذي الصفحة مو موجودة</h1><p class="lead">يمكن الرابط تغيّر أو المنتج ما عاد متوفر.</p><a class="btn" href="/shop">شوف كل المنتجات</a></div>`;
module.exports = { layout, home, shop, bundles, productPage, cart, checkout, thanks, faq, policy, contact, notFound, faqItems, picture, theme };
