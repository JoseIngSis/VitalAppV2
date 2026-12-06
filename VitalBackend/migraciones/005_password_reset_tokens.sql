-- Tokenes de un solo uso para recuperar contraseñas.
USE vitalapp;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id_token    INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario  INT NOT NULL,
    token_hash  CHAR(64) NOT NULL UNIQUE,
    expires_at  DATETIME NOT NULL,
    used_at     DATETIME DEFAULT NULL,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    INDEX idx_password_reset_user (id_usuario),
    INDEX idx_password_reset_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
