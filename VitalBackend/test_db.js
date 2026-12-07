const { pool } = require('./db');

async function test() {
  try {
    await pool.query('SELECT 1');
    console.log('✅ Connection successful');
  } catch (error) {
    console.error('❌ Connection failed:');
    console.error(error);
  } finally {
    await pool.end();
  }
}

test();
