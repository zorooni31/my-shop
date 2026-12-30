'use strict';
// npm run reset-password  : prints a new password.
// RESET-PASSWORD.bat      : clears it, so /admin asks the owner to choose a new one.
const path = require('node:path');
const crypto = require('node:crypto');
const { open } = require('./lib/db');
const { hashPassword } = require('./lib/util');
const db = open(process.env.DATA_DIR || path.join(__dirname, 'data'), { localSetup: true });
db.run('DELETE FROM sessions');
if (process.argv[2] === '--clear') {
  db.run("DELETE FROM settings WHERE key = 'password'");
  console.log('Done. Double-click START, open http://localhost:3000/admin and choose a new password.');
} else {
  const pw = crypto.randomBytes(9).toString('base64url');
  db.setSetting('password', hashPassword(pw));
  console.log('NEW ADMIN PASSWORD:', pw);
}
db.close();
