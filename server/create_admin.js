require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

async function main() {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.error('Usage: node create_admin.js <email> <password> [name]');
    process.exit(2);
  }
  const email = args[0];
  const password = args[1];
  const name = args[2] || null;

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'portal_leitura'
  });

  try {
    const hash = await bcrypt.hash(password, 10);
    const [rows] = await conn.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (rows.length) {
      const id = rows[0].id;
      await conn.execute('UPDATE users SET password_hash = ?, is_admin = 1, name = ? WHERE id = ?', [hash, name, id]);
      console.log('Updated admin user id=', id);
    } else {
      const [ins] = await conn.execute('INSERT INTO users (email, password_hash, name, is_admin) VALUES (?, ?, ?, 1)', [email, hash, name]);
      console.log('Created admin user id=', ins.insertId);
    }
  } catch (e) {
    console.error('Error:', e && e.message ? e.message : e);
    process.exit(1);
  } finally {
    await conn.end();
  }
}

main();
