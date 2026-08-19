-- Script para criar banco e usuário local para desenvolvimento
-- Substitua nome/senha conforme desejar antes de executar

CREATE DATABASE IF NOT EXISTS portal_leitura CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Crie usuário e senha (ajuste 'app_user' e 'S3nh@F0rte!' conforme preferir)
CREATE USER IF NOT EXISTS 'app_user'@'localhost' IDENTIFIED BY 'S3nh@F0rte!';
GRANT ALL PRIVILEGES ON portal_leitura.* TO 'app_user'@'localhost';
FLUSH PRIVILEGES;

-- Após rodar este script, importe o schema:
-- mysql -u app_user -p portal_leitura < schema.sql

-- Observação: em ambientes Windows, rode no prompt do MySQL:
-- mysql -u root -p < create_local_db.sql
