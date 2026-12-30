'use strict';
const { raw } = require('./util');
// Line icons on a 100x100 field: category tiles, and products that have no photo yet.
const ICONS = {
  box: ['صندوق', '<path d="M14 34l36-18 36 18v36L50 88 14 70zM14 34l36 18 36-18M50 52v36M32 25l36 18v12"/>'],
  shirt: ['قميص', '<path d="M36 16L12 30l8 18 11-5v43h38V43l11 5 8-18-24-14c-3 9-25 9-28 0z"/>'],
  shoe: ['حذاء', '<path d="M10 38v32h80c0-14-10-17-22-20-10-3-16-10-20-20-8 10-24 14-38 8zM10 70v9h80v-9M46 46l9-5M54 52l8-6"/>'],
  bag: ['حقيبة', '<path d="M20 36h60l7 50H13zM35 46V28a15 15 0 0 1 30 0v18"/>'],
  phone: ['موبايل', '<rect x="29" y="10" width="42" height="80" rx="8"/><path d="M44 19h12M45 80h10"/>'],
  headphones: ['سماعات', '<path d="M16 62V50a34 34 0 0 1 68 0v12"/><rect x="12" y="56" width="17" height="28" rx="7"/><rect x="71" y="56" width="17" height="28" rx="7"/>'],
  plug: ['شاحن', '<path d="M38 12v20M62 12v20M26 32h48v14a24 24 0 0 1-48 0zM50 70v8c0 8-6 10-14 10"/>'],
  pot: ['قدر', '<path d="M20 42h60v30a12 12 0 0 1-12 12H32a12 12 0 0 1-12-12zM8 50h12M80 50h12M16 42c4-12 18-16 34-16s30 4 34 16M50 26v-8M43 18h14"/>'],
  cup: ['كوب', '<path d="M18 38h50v32a14 14 0 0 1-14 14H32a14 14 0 0 1-14-14zM68 46h8a11 11 0 0 1 0 22h-8M34 28c-4-6 4-8 0-15M50 28c-4-6 4-8 0-15"/>'],
  lamp: ['إضاءة', '<path d="M36 14h28l16 36H20zM50 50v32M32 84h36M64 50v14"/>'],
  drop: ['عناية', '<path d="M50 12c16 20 27 33 27 48a27 27 0 0 1-54 0c0-15 11-28 27-48zM36 62a14 14 0 0 0 14 14"/>'],
  brush: ['مكياج', '<path d="M40 50h20v38H40zM40 50l3-10h14l3 10M43 40V24l14-10v26"/>'],
  car: ['سيارة', '<path d="M10 68V52l12-4 10-18h32l14 18 12 4v16zM30 48h40M50 30v18"/><circle cx="29" cy="70" r="9"/><circle cx="71" cy="70" r="9"/>'],
  blocks: ['ألعاب', '<path d="M12 54h34v32H12zM54 54h34v32H54zM33 16h34v32H33z"/><circle cx="29" cy="70" r="6"/><path d="M71 62l8 15H63zM45 32h10M50 27v10"/>'],
  watch: ['ساعة', '<circle cx="50" cy="50" r="24"/><path d="M50 36v14l9 6M38 28l3-18h18l3 18M38 72l3 18h18l3-18"/>'],
  glasses: ['نظارات', '<circle cx="29" cy="56" r="17"/><circle cx="71" cy="56" r="17"/><path d="M46 54q4-5 8 0M12 54l6-20M88 54l-6-20"/>'],
  ball: ['رياضة', '<circle cx="50" cy="50" r="36"/><path d="M50 34l15 11-6 18H41l-6-18zM50 34V14M65 45l19-7M59 63l11 17M41 63L30 80M35 45l-19-7"/>'],
  book: ['كتب', '<path d="M50 26c-10-8-24-9-38-7v58c14-2 28-1 38 7 10-8 24-9 38-7V19c-14-2-28-1-38 7zM50 26v58"/>'],
  tools: ['عدد', '<path d="M62 14a20 20 0 0 0-19 27L14 70a8 8 0 0 0 0 11l5 5a8 8 0 0 0 11 0l29-29a20 20 0 0 0 26-25L73 44l-13-4-4-13z"/>'],
  food: ['مأكولات', '<path d="M50 32c-10-8-32-4-32 20 0 20 14 36 24 36 4 0 5-2 8-2s4 2 8 2c10 0 24-16 24-36 0-24-22-28-32-20zM50 32c0-10 4-16 12-20"/>'],
};
const svg = (name) => raw(`<svg class="ico" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(ICONS[name] || ICONS.box)[1]}</svg>`);
const ICON_NAMES = Object.fromEntries(Object.entries(ICONS).map(([k, v]) => [k, v[0]]));
module.exports = { svg, ICON_NAMES };
