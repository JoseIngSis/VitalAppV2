const { pool } = require('./db');

async function test() {
  try {
    console.log('✅ Connection successful');
    const [rows] = await pool.query('SHOW TABLES');
    console.log('Tables:', rows);
  } catch (error) {
    console.error('❌ Connection failed:');
    console.error(error);
  } finally {
    await pool.end();
  }
}

test();
