-- Cria o banco e um usuário de aplicação para desenvolvimento
CREATE DATABASE IF NOT EXISTS portal_leitura CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE portal_leitura;

-- tabela books (se já existe, permanece)
CREATE TABLE IF NOT EXISTS books (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(512),
  author VARCHAR(256),
  year VARCHAR(16),
  genre VARCHAR(128),
  filename VARCHAR(512) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- tabela users
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(320) UNIQUE,
  phone VARCHAR(32) UNIQUE,
  password_hash VARCHAR(255),
  name VARCHAR(256),
  is_admin TINYINT(1) DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- criar usuário de aplicação 'app_user' e conceder permissões (execute como root)
-- Substitua a senha abaixo por uma senha segura em ambientes reais
DROP USER IF EXISTS 'app_user'@'localhost';
CREATE USER 'app_user'@'localhost' IDENTIFIED BY 'S3nh@F0rte!';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, ALTER ON portal_leitura.* TO 'app_user'@'localhost';
FLUSH PRIVILEGES;

-- Inserir usuário admin de teste (email: admin@local, senha: admin123)
-- A senha é armazenada como hash; aqui usamos bcrypt hash pré-gerado para 'admin123'
-- Se preferir, remova este bloco e crie o admin via aplicação após o DB estar online
INSERT INTO users (email, password_hash, name, is_admin) VALUES
('admin@local', '$2b$10$UEzgmLzTLCObHm8rav8ywethnuvWt5t.2OvSl7twX2DG.oJfZ8nrW', 'Administrador', 1)
ON DUPLICATE KEY UPDATE is_admin = 1;

-- Observação: substitua o hash pela saída de bcrypt.hash('admin123', 10) gerada localmente.
-- Para gerar o hash em Node.js:
-- node -e "const bcrypt=require('bcrypt'); bcrypt.hash('admin123',10).then(h=>console.log(h))"
