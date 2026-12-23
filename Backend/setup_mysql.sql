-- Run as your local MySQL administrator. Change the example password
-- and use that same password in Backend/.env.
CREATE DATABASE IF NOT EXISTS vitalsense_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'vitalsense'@'localhost' IDENTIFIED BY 'ChangeThisLocalPassword';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
  ON vitalsense_db.* TO 'vitalsense'@'localhost';
CREATE USER IF NOT EXISTS 'vitalsense'@'127.0.0.1' IDENTIFIED BY 'ChangeThisLocalPassword';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
  ON vitalsense_db.* TO 'vitalsense'@'127.0.0.1';
