const bcrypt = require('bcryptjs');
const { pool } = require('./db');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || process.argv[2];
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || process.argv[3];

async function fixAdmin() {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error('Uso: ADMIN_EMAIL=<email> ADMIN_PASSWORD=<password> node fix_admin.js');
    process.exit(1);
  }

  try {
    console.log(' Conectado a la base de datos...\n');

    const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);

    // 1. Asegurar cuenta administradora
    const [rows] = await pool.query(
      'SELECT id_usuario, nombre, email, cuenta_activa, rol FROM usuarios WHERE email = ?',
      [ADMIN_EMAIL]
    );

    if (rows.length === 0) {
      console.log(` Creando cuenta administradora "${ADMIN_EMAIL}"...`);
      await pool.query(
        `INSERT INTO usuarios (nombre, email, password_hash, fecha_nacimiento, peso, rol, cuenta_activa, mfa_enabled)
         VALUES ('Administrador', ?, ?, '1990-01-01', 70, 'admin', 1, 0)`,
        [ADMIN_EMAIL, hash]
      );
      console.log(' Cuenta admin creada exitosamente.');
    } else {
      await pool.query(
        "UPDATE usuarios SET rol = 'admin', cuenta_activa = 1, mfa_enabled = 0, password_hash = ? WHERE id_usuario = ?",
        [hash, rows[0].id_usuario]
      );
      console.log(` Cuenta "${ADMIN_EMAIL}" actualizada a rol admin y password configurada.`);
    }

    // 2. Mostrar lista de usuarios
    console.log('\n--- USUARIOS ACTUALES ---');
    const [todos] = await pool.query('SELECT id_usuario, nombre, email, rol, cuenta_activa FROM usuarios');
    console.table(todos);

    console.log('\n Listo. Ya puedes reiniciar el backend con "npm start".');
  } finally {
    await pool.end();
  }
}

fixAdmin().catch(e => console.error('ERROR:', e.message));
