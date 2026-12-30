'use strict';
module.exports = {
  GOVERNORATES: ['بغداد', 'البصرة', 'نينوى', 'أربيل', 'السليمانية', 'دهوك', 'حلبجة', 'كركوك', 'الأنبار', 'بابل', 'كربلاء', 'النجف', 'الديوانية', 'المثنى', 'ذي قار', 'ميسان', 'واسط', 'صلاح الدين', 'ديالى'],
  STATUSES: { new: 'جديد', confirmed: 'مؤكد', shipped: 'قيد التوصيل', delivered: 'تم التسليم', returned: 'راجع', cancelled: 'ملغي' },
  // Orders in these states give their items back to stock.
  RELEASED: ['returned', 'cancelled'],
  // [name, buttons, offers band]. White text stays readable on every one of these.
  THEMES: { brown: ['بني وعنابي', '#5B3626', '#64101F'], green: ['زيتي وبني', '#34463A', '#4A2C1E'], burgundy: ['عنابي وبني', '#6A1624', '#3B2219'], navy: ['كحلي وعنابي', '#24324A', '#5A1522'], black: ['أسود وبني', '#28221E', '#4F2F20'] },
};
