const mysql = require('mysql2/promise');

(async function(){
  try {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'portal_leitura',
      connectTimeout: 5000
    });
    console.log('DB connected OK');
    await conn.end();
  } catch (err) {
    console.error('DB connection failed:');
    console.error(err && err.stack ? err.stack : err);
    process.exitCode = 1;
  }
})();
