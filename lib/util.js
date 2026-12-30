'use strict';
const crypto = require('node:crypto');

class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const part = (v) => {
  if (v === null || v === undefined || v === false || v === true) return '';
  if (Array.isArray(v)) return v.map(part).join('');
  return v instanceof Safe ? v.s : esc(v);
};
// Every interpolated value is escaped unless it is itself the result of html`` or raw().
const html = (strings, ...values) => new Safe(strings.reduce((out, s, i) => out + s + (i < values.length ? part(values[i]) : ''), ''));
const raw = (s) => new Safe(s);
// JSON that is safe inside a <script> element.
const json = (v) => raw(JSON.stringify(v).replace(/[<>&\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')));

const money = (n) => Number(n || 0).toLocaleString('en-US') + ' د.ع';
const latinDigits = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0);
function iraqiMobile(input) {
  let d = latinDigits(input).replace(/\D/g, '');
  if (d.startsWith('00964')) d = d.slice(5); else if (d.startsWith('964')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return /^7[3-9]\d{8}$/.test(d) ? '0' + d : null;
}
const waNumber = (phone) => { const p = iraqiMobile(phone); return p ? '964' + p.slice(1) : ''; };
const baghdad = (utc) => new Date(utc.replace(' ', 'T') + 'Z').toLocaleString('ar-IQ-u-nu-latn', { timeZone: 'Asia/Baghdad', dateStyle: 'medium', timeStyle: 'short' });

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return salt.toString('hex') + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
}
function checkPassword(pw, stored) {
  const [salt, key] = stored.split(':');
  return crypto.timingSafeEqual(crypto.scryptSync(pw, Buffer.from(salt, 'hex'), 64), Buffer.from(key, 'hex'));
}
const token = () => crypto.randomBytes(32).toString('hex');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

module.exports = { html, raw, json, money, latinDigits, iraqiMobile, waNumber, baghdad, hashPassword, checkPassword, token, sha };
