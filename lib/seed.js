'use strict';
// بيانات تجريبية حتى تشوف شكل المتجر. احذفها وأضف بضاعتك من لوحة التحكم.
exports.categories = [
  ['ملابس', 'shirt', '#2F5DA8', '/demo/cat-clothes.webp'], ['إلكترونيات', 'headphones', '#4F4A8C', '/demo/cat-electronics.webp'], ['البيت والمطبخ', 'pot', '#B4542D', '/demo/cat-home.webp'],
  ['العناية', 'drop', '#2B7A78', '/demo/cat-care.webp'], ['ألعاب أطفال', 'blocks', '#B07A12', '/demo/cat-toys.webp'], ['إكسسوارات', 'watch', '#8C3558', '/demo/cat-accessories.webp'],
];
const p = (category, name, price, icon, story, specs, x = {}) => ({ category, name, price, icon, story, specs, ...x });
exports.products = [
  p(0, 'تيشيرت قطن', 15000, 'shirt', 'قماش خفيف يناسب كل يوم.', 'القماش: قطن\nالغسل: ماي بارد', { option_label: 'القياس', variants: [['S', 8], ['M', 12], ['L', 12], ['XL', 6]], featured: 1, image: '/demo/p-tshirt.webp' }),
  p(0, 'قبعة قطن', 12000, 'shirt', 'قبعة خفيفة للشمس والطلعات.', 'القماش: قطن', { option_label: 'اللون', variants: [['بني', 6], ['أسود', 5], ['بيج', 3]], old_price: 15000, featured: 1, image: '/demo/p-cap.webp' }),
  p(1, 'سماعة بلوتوث', 29000, 'headphones', 'سماعة رأس لاسلكية بوسائد ناعمة.', 'الاتصال: بلوتوث\nالشحن: Type-C', { featured: 1, image: '/demo/p-headphones.webp' }),
  p(1, 'شاحن سريع', 12000, 'plug', 'رأس شاحن صغير للموبايل.', 'المنفذ: Type-C', { image: '/demo/p-charger.webp' }),
  p(1, 'حافظة موبايل', 7000, 'phone', 'حماية شفافة للحواف والكاميرا.', 'المادة: سيليكون', { option_label: 'الموديل', variants: [['عادي', 10], ['Pro', 10], ['Pro Max', 10]], image: '/demo/p-phone.webp' }),
  p(2, 'قدر طبخ', 26000, 'pot', 'قدر بغطاء، ما يلزگ بيه الأكل.', 'السعة: 5 لتر', { featured: 1, image: '/demo/p-pot.webp' }),
  p(2, 'كوب سيراميك', 6000, 'cup', 'كوب للچاي والقهوة.', 'السعة: 350 مل', { option_label: 'اللون', variants: [['أبيض', 10], ['أزرق', 10], ['أسود', 0]], image: '/demo/p-mug.webp' }),
  p(2, 'مصباح مكتب', 22000, 'lamp', 'ضوا هادئ للدراسة والشغل.', 'التشغيل: USB', { featured: 1, image: '/demo/p-lamp.webp' }),
  p(3, 'كريم مرطب', 14000, 'drop', 'ترطيب يومي للوجه واليدين.', 'الحجم: 200 مل', { featured: 1, image: '/demo/p-cream.webp' }),
  p(4, 'مكعبات تركيب', 18000, 'blocks', 'قطع ملونة للبناء والتركيب.', 'عدد القطع: 60\nالعمر: 3 سنوات وفوق', { featured: 1, image: '/demo/p-blocks.webp' }),
  p(5, 'ساعة يد', 35000, 'watch', 'ساعة بسيطة للدوام والطلعات.', 'السوار: جلد', { old_price: 42000, featured: 1, image: '/demo/p-watch.webp' }),
  p(5, 'نظارة شمسية', 16000, 'glasses', 'إطار خفيف وعدسات داكنة.', '', { image: '/demo/p-glasses.webp' }),
];
exports.bundles = [{ name: 'عرض المكتب', price: 45000, items: ['مصباح مكتب', 'سماعة بلوتوث'], story: 'مصباح وسماعة بسعر أقل.', image: '/demo/set-desk.webp' }, { name: 'هدية العناية', price: 27000, items: ['كريم مرطب', 'نظارة شمسية'], story: 'هدية صغيرة وجاهزة.', image: '/demo/set-care.webp' },
  { name: 'طقم الصوت', price: 36000, items: ['سماعة بلوتوث', 'شاحن سريع'], story: 'سماعة وشاحنها بعلبة وحدة.', image: '/demo/set-tech.webp' }, { name: 'هدية إله', price: 45000, items: ['ساعة يد', 'نظارة شمسية'], story: 'ساعة ونظارة لهدية ما تنسى.', image: '/demo/set-gift.webp' }];
exports.settings = {
  brand: 'متجري', theme: 'brown', logo: '', tagline: 'كل اللي تحتاجه بمكان واحد',
  slides: JSON.stringify([
    { image: '/demo/hero-night.webp', image_m: '/demo/hero-night-m.webp', title: 'اختيارات تسوى', text: 'أشياء حلوة للبيت وإلك، توصل لباب بيتك وتدفع عند الاستلام.', button: 'تسوق الآن', link: '/shop' },
    { image: '/demo/hero-gifts.webp', image_m: '/demo/hero-gifts-m.webp', title: 'هديتك جاهزة', text: 'عروض تجمع أكثر من منتج بسعر أوفر.', button: 'شوف العروض', link: '/bundles' },
    { image: '/demo/hero-day.webp', image_m: '/demo/hero-day-m.webp', title: 'لكل يوم', text: 'ملابس وإكسسوارات بسيطة تلبسها هواي.', button: 'تصفح المنتجات', link: '/shop?sort=new' },
  ]),
  ticker: 'الدفع عند الاستلام\nتوصيل لكل محافظات العراق\nافحص طلبك قبل ما تدفع',
  picks_title: 'مختاراتنا', picks_text: 'منتجات اخترناها إلك',
  story_image: '/demo/story.webp', story_title: 'نختارها مثل ما نختار لبيتنا', story_text: 'اكتب هنا حكاية متجرك: منو إنتم، شنو تبيعون، وليش الزبون يثق بيكم.',
  whatsapp: '', instagram: '', delivery_fee: '5000', free_from: '75000', low_stock: '3',
  delivery_time: 'بغداد 1-2 يوم، وباقي المحافظات 2-4 أيام',
  returns: 'افحص طلبك قدام المندوب قبل ما تدفع. إذا بيه مشكلة أو مو مثل الوصف، رجّعه وياه.',
};
