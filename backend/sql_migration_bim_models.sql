-- ============================================================================
-- WYLCORE - Migrasi Database Integrasi BIM Three.js (Overpass & Underpass)
-- File    : backend/sql_migration_bim_models.sql
-- Target  : db_data_proyek (MySQL 8.x / siap import via phpMyAdmin)
-- Catatan :
--   1. PRJ-001 = Overpass Proyek Lingkar Pekanbaru STA 200+780
--   2. PRJ-002 = Jembatan Underpass Proyek Betung Jambi Seksi 4 STA 161+650
--   3. Tidak menggunakan legacy_object_id (linkage menggunakan PRJ-xxx-BIM-xxx)
--   4. Aman dijalankan ulang. Mapping WBS yang sudah diubah tidak ditimpa.
--   5. Kamera dalam meter terhadap titik tengah jembatan.
-- ============================================================================

SET NAMES utf8mb4;

-- Tabel baru mengikuti charset dan collation kolom projects.project_id di server ini.
SELECT CHARACTER_SET_NAME, COLLATION_NAME INTO @bim_charset, @bim_collation
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'projects' AND COLUMN_NAME = 'project_id';

-- ----------------------------------------------------------------------------
-- 1. Tabel Master Model BIM per Proyek
-- ----------------------------------------------------------------------------
SET @ddl = CONCAT('CREATE TABLE IF NOT EXISTS `bim_models` (
  `model_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `project_id` VARCHAR(50) NOT NULL,
  `model_key` VARCHAR(64) NOT NULL,
  `model_name` VARCHAR(150) NOT NULL,
  `source_rvt` VARCHAR(255) DEFAULT NULL,
  `id_prefix` VARCHAR(32) NOT NULL,
  `camera_pos_json` JSON DEFAULT NULL,
  `camera_target_json` JSON DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`model_id`),
  UNIQUE KEY `uq_bim_models_key` (`model_key`),
  KEY `idx_bim_models_project` (`project_id`),
  CONSTRAINT `fk_bim_models_project`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`project_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=', @bim_charset, ' COLLATE=', @bim_collation);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ----------------------------------------------------------------------------
-- 2. Tabel Metadata Elemen BIM (Mapping ID <-> Nama <-> Default WBS)
-- ----------------------------------------------------------------------------
SET @ddl = CONCAT('CREATE TABLE IF NOT EXISTS `bim_elements` (
  `bim_object_id` VARCHAR(50) NOT NULL,
  `model_id` INT UNSIGNED NOT NULL,
  `project_id` VARCHAR(50) NOT NULL,
  `element_name` VARCHAR(120) NOT NULL,
  `category` VARCHAR(60) NOT NULL,
  `default_wbs_kode` VARCHAR(50) DEFAULT NULL,
  `default_wbs_nama` VARCHAR(255) DEFAULT NULL,
  `parent_group` VARCHAR(60) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`bim_object_id`),
  KEY `idx_bim_elem_model` (`model_id`),
  KEY `idx_bim_elem_project` (`project_id`),
  CONSTRAINT `fk_bim_elem_model`
    FOREIGN KEY (`model_id`) REFERENCES `bim_models` (`model_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_bim_elem_project`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`project_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=', @bim_charset, ' COLLATE=', @bim_collation);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ----------------------------------------------------------------------------
-- 3. Update Nama Proyek PRJ-001 (Overpass) & Tambah Proyek PRJ-002 (Underpass)
-- ----------------------------------------------------------------------------
START TRANSACTION;

INSERT INTO `projects` (`project_id`, `project_name`, `status`, `progress`)
VALUES
  ('PRJ-001', 'Overpass Proyek Lingkar Pekanbaru STA 200+780', 'In Progress', 70),
  ('PRJ-002', 'Jembatan Underpass Proyek Betung Jambi Seksi 4 STA 161+650', 'In Progress', 0)
ON DUPLICATE KEY UPDATE
  `project_name` = VALUES(`project_name`);

-- ----------------------------------------------------------------------------
-- 4. Seed Data bim_models
-- ----------------------------------------------------------------------------
INSERT INTO `bim_models`
  (`project_id`, `model_key`, `model_name`, `source_rvt`, `id_prefix`, `camera_pos_json`, `camera_target_json`, `is_active`)
VALUES
  (
    'PRJ-001',
    'overpass-pekanbaru',
    'Overpass Proyek Lingkar Pekanbaru STA 200+780',
    'OVERPASS PROYEK LINGKAR PEKANBARU STA 200+780.rvt.rvt',
    'PRJ-001-BIM-',
    JSON_OBJECT('x', 60.7, 'y', 34.6, 'z', 85),
    JSON_OBJECT('x', 0, 'y', -6, 'z', 0),
    1
  ),
  (
    'PRJ-002',
    'underpass-betung',
    'Jembatan Underpass Proyek Betung Jambi Seksi 4 STA 161+650',
    'JEMBATAN UNDERPASS PROYEK BETUNG JAMBI SEKSI 4 STA 161+650.rvt',
    'PRJ-002-BIM-',
    JSON_OBJECT('x', 69, 'y', 55.5, 'z', 96.7),
    JSON_OBJECT('x', 0, 'y', -2, 'z', 0),
    1
  )
ON DUPLICATE KEY UPDATE
  `project_id` = VALUES(`project_id`),
  `model_name` = VALUES(`model_name`),
  `source_rvt` = VALUES(`source_rvt`),
  `id_prefix` = VALUES(`id_prefix`),
  `camera_pos_json` = VALUES(`camera_pos_json`),
  `camera_target_json` = VALUES(`camera_target_json`),
  `is_active` = VALUES(`is_active`);

-- Ambil model_id masing-masing model
SET @ovp_model_id := (SELECT `model_id` FROM `bim_models` WHERE `model_key` = 'overpass-pekanbaru' LIMIT 1);
SET @udp_model_id := (SELECT `model_id` FROM `bim_models` WHERE `model_key` = 'underpass-betung' LIMIT 1);

-- ----------------------------------------------------------------------------
-- 5. Seed Elemen Overpass Lingkar Pekanbaru (PRJ-001-BIM-001 .. 033)
-- ----------------------------------------------------------------------------
INSERT INTO `bim_elements`
  (`bim_object_id`, `model_id`, `project_id`, `element_name`, `category`, `default_wbs_kode`, `default_wbs_nama`, `parent_group`, `sort_order`)
VALUES
  ('PRJ-001-BIM-001', @ovp_model_id, 'PRJ-001', 'Grup Tiang Pancang Abutment A1', 'Foundation', NULL, NULL, 'Abutment A1', 1),
  ('PRJ-001-BIM-002', @ovp_model_id, 'PRJ-001', 'Grup Tiang Pancang Pier P1', 'Foundation', NULL, NULL, 'Pier P1', 2),
  ('PRJ-001-BIM-003', @ovp_model_id, 'PRJ-001', 'Grup Tiang Pancang Abutment A2', 'Foundation', NULL, NULL, 'Abutment A2', 3),
  ('PRJ-001-BIM-004', @ovp_model_id, 'PRJ-001', 'Pile Cap A1', 'Foundation', NULL, NULL, 'Abutment A1', 4),
  ('PRJ-001-BIM-005', @ovp_model_id, 'PRJ-001', 'Pile Cap P1', 'Foundation', NULL, NULL, 'Pier P1', 5),
  ('PRJ-001-BIM-006', @ovp_model_id, 'PRJ-001', 'Pile Cap A2', 'Foundation', NULL, NULL, 'Abutment A2', 6),
  ('PRJ-001-BIM-007', @ovp_model_id, 'PRJ-001', 'Abutment A1 (Dinding & Breast Wall)', 'Substructure', NULL, NULL, 'Abutment A1', 7),
  ('PRJ-001-BIM-008', @ovp_model_id, 'PRJ-001', 'Pier P1 (Kolom)', 'Substructure', NULL, NULL, 'Pier P1', 8),
  ('PRJ-001-BIM-009', @ovp_model_id, 'PRJ-001', 'Pier Head P1', 'Substructure', NULL, NULL, 'Pier P1', 9),
  ('PRJ-001-BIM-010', @ovp_model_id, 'PRJ-001', 'Abutment A2 (Dinding & Breast Wall)', 'Substructure', NULL, NULL, 'Abutment A2', 10),
  ('PRJ-001-BIM-011', @ovp_model_id, 'PRJ-001', 'Wing Wall & Kerucut Oprit A1 (Kiri & Kanan)', 'Approach', NULL, NULL, 'Abutment A1', 11),
  ('PRJ-001-BIM-012', @ovp_model_id, 'PRJ-001', 'Wing Wall & Kerucut Oprit A2 (Kiri & Kanan)', 'Approach', NULL, NULL, 'Abutment A2', 12),
  ('PRJ-001-BIM-013', @ovp_model_id, 'PRJ-001', 'Bearing Pad Set (A1, P1, A2)', 'Bearing', NULL, NULL, 'Bearing', 13),
  ('PRJ-001-BIM-014', @ovp_model_id, 'PRJ-001', 'Girder Bentang 1 - G1', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Bentang 1', 14),
  ('PRJ-001-BIM-015', @ovp_model_id, 'PRJ-001', 'Girder Bentang 1 - G2', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Bentang 1', 15),
  ('PRJ-001-BIM-016', @ovp_model_id, 'PRJ-001', 'Girder Bentang 1 - G3', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Bentang 1', 16),
  ('PRJ-001-BIM-017', @ovp_model_id, 'PRJ-001', 'Girder Bentang 1 - G4', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Bentang 1', 17),
  ('PRJ-001-BIM-018', @ovp_model_id, 'PRJ-001', 'Girder Bentang 2 - G1', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Bentang 2', 18),
  ('PRJ-001-BIM-019', @ovp_model_id, 'PRJ-001', 'Girder Bentang 2 - G2', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Bentang 2', 19),
  ('PRJ-001-BIM-020', @ovp_model_id, 'PRJ-001', 'Girder Bentang 2 - G3', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Bentang 2', 20),
  ('PRJ-001-BIM-021', @ovp_model_id, 'PRJ-001', 'Girder Bentang 2 - G4', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Bentang 2', 21),
  ('PRJ-001-BIM-022', @ovp_model_id, 'PRJ-001', 'Deck Slab Bentang 1', 'Superstructure', NULL, NULL, 'Bentang 1', 22),
  ('PRJ-001-BIM-023', @ovp_model_id, 'PRJ-001', 'Deck Slab Bentang 2', 'Superstructure', NULL, NULL, 'Bentang 2', 23),
  ('PRJ-001-BIM-024', @ovp_model_id, 'PRJ-001', 'Approach Slab A1 & A2', 'Approach', NULL, NULL, 'Approach', 24),
  ('PRJ-001-BIM-025', @ovp_model_id, 'PRJ-001', 'Parapet & Railing Kiri', 'Safety', NULL, NULL, 'Safety', 25),
  ('PRJ-001-BIM-026', @ovp_model_id, 'PRJ-001', 'Parapet & Railing Kanan', 'Safety', NULL, NULL, 'Safety', 26),
  ('PRJ-001-BIM-027', @ovp_model_id, 'PRJ-001', 'Pagar Pengaman Atas (Safety Cage)', 'Safety', NULL, NULL, 'Safety', 27),
  ('PRJ-001-BIM-028', @ovp_model_id, 'PRJ-001', 'Diafragma Bentang 1', 'Superstructure', NULL, NULL, 'Bentang 1', 28),
  ('PRJ-001-BIM-029', @ovp_model_id, 'PRJ-001', 'Diafragma Bentang 2', 'Superstructure', NULL, NULL, 'Bentang 2', 29),
  ('PRJ-001-BIM-030', @ovp_model_id, 'PRJ-001', 'Lapis Perkerasan Aspal', 'Pavement', NULL, NULL, 'Perkerasan', 30),
  ('PRJ-001-BIM-031', @ovp_model_id, 'PRJ-001', 'Kerb & Trotoar', 'Pavement', NULL, NULL, 'Perkerasan', 31),
  ('PRJ-001-BIM-032', @ovp_model_id, 'PRJ-001', 'Expansion Joint (A1, P1, A2)', 'Superstructure', NULL, NULL, 'Expansion Joint', 32),
  ('PRJ-001-BIM-033', @ovp_model_id, 'PRJ-001', 'Drainase Deck', 'Drainage', NULL, NULL, 'Drainase', 33)
ON DUPLICATE KEY UPDATE
  `model_id` = VALUES(`model_id`),
  `project_id` = VALUES(`project_id`),
  `element_name` = VALUES(`element_name`),
  `category` = VALUES(`category`),
  `parent_group` = VALUES(`parent_group`),
  `sort_order` = VALUES(`sort_order`);

-- ----------------------------------------------------------------------------
-- 6. Seed Elemen Underpass Betung Jambi (PRJ-002-BIM-001 .. 042)
-- ----------------------------------------------------------------------------
INSERT INTO `bim_elements`
  (`bim_object_id`, `model_id`, `project_id`, `element_name`, `category`, `default_wbs_kode`, `default_wbs_nama`, `parent_group`, `sort_order`)
VALUES
  ('PRJ-002-BIM-001', @udp_model_id, 'PRJ-002', 'Grup Tiang Pancang Deck Kiri - Sisi 1', 'Foundation', NULL, NULL, 'Deck Kiri', 1),
  ('PRJ-002-BIM-002', @udp_model_id, 'PRJ-002', 'Grup Tiang Pancang Deck Kiri - Sisi 2', 'Foundation', NULL, NULL, 'Deck Kiri', 2),
  ('PRJ-002-BIM-003', @udp_model_id, 'PRJ-002', 'Grup Tiang Pancang Deck Kanan - Sisi 1', 'Foundation', NULL, NULL, 'Deck Kanan', 3),
  ('PRJ-002-BIM-004', @udp_model_id, 'PRJ-002', 'Grup Tiang Pancang Deck Kanan - Sisi 2', 'Foundation', NULL, NULL, 'Deck Kanan', 4),
  ('PRJ-002-BIM-005', @udp_model_id, 'PRJ-002', 'Pile Cap Deck Kiri - PC1', 'Foundation', NULL, NULL, 'Deck Kiri', 5),
  ('PRJ-002-BIM-006', @udp_model_id, 'PRJ-002', 'Pile Cap Deck Kiri - PC2', 'Foundation', NULL, NULL, 'Deck Kiri', 6),
  ('PRJ-002-BIM-007', @udp_model_id, 'PRJ-002', 'Pile Cap Deck Kanan - PC1', 'Foundation', NULL, NULL, 'Deck Kanan', 7),
  ('PRJ-002-BIM-008', @udp_model_id, 'PRJ-002', 'Pile Cap Deck Kanan - PC2', 'Foundation', NULL, NULL, 'Deck Kanan', 8),
  ('PRJ-002-BIM-009', @udp_model_id, 'PRJ-002', 'Kolom & Dinding Pier - Deck Kiri', 'Substructure', NULL, NULL, 'Deck Kiri', 9),
  ('PRJ-002-BIM-010', @udp_model_id, 'PRJ-002', 'Kolom & Dinding Pier - Deck Kanan', 'Substructure', NULL, NULL, 'Deck Kanan', 10),
  ('PRJ-002-BIM-011', @udp_model_id, 'PRJ-002', 'Pier Head / Crosshead - Deck Kiri', 'Substructure', NULL, NULL, 'Deck Kiri', 11),
  ('PRJ-002-BIM-012', @udp_model_id, 'PRJ-002', 'Pier Head / Crosshead - Deck Kanan', 'Substructure', NULL, NULL, 'Deck Kanan', 12),
  ('PRJ-002-BIM-013', @udp_model_id, 'PRJ-002', 'I-Girder Deck Kiri - G1', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Deck Kiri', 13),
  ('PRJ-002-BIM-014', @udp_model_id, 'PRJ-002', 'I-Girder Deck Kiri - G2', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Deck Kiri', 14),
  ('PRJ-002-BIM-015', @udp_model_id, 'PRJ-002', 'I-Girder Deck Kiri - G3', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Deck Kiri', 15),
  ('PRJ-002-BIM-016', @udp_model_id, 'PRJ-002', 'I-Girder Deck Kiri - G4', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Deck Kiri', 16),
  ('PRJ-002-BIM-017', @udp_model_id, 'PRJ-002', 'I-Girder Deck Kanan - G1', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Deck Kanan', 17),
  ('PRJ-002-BIM-018', @udp_model_id, 'PRJ-002', 'I-Girder Deck Kanan - G2', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Deck Kanan', 18),
  ('PRJ-002-BIM-019', @udp_model_id, 'PRJ-002', 'I-Girder Deck Kanan - G3', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Deck Kanan', 19),
  ('PRJ-002-BIM-020', @udp_model_id, 'PRJ-002', 'I-Girder Deck Kanan - G4', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Deck Kanan', 20),
  ('PRJ-002-BIM-021', @udp_model_id, 'PRJ-002', 'Diafragma Melintang - Deck Kiri', 'Superstructure', NULL, NULL, 'Deck Kiri', 21),
  ('PRJ-002-BIM-022', @udp_model_id, 'PRJ-002', 'Diafragma Melintang - Deck Kanan', 'Superstructure', NULL, NULL, 'Deck Kanan', 22),
  ('PRJ-002-BIM-023', @udp_model_id, 'PRJ-002', 'Deck Slab - Jalur Kiri', 'Superstructure', NULL, NULL, 'Deck Kiri', 23),
  ('PRJ-002-BIM-024', @udp_model_id, 'PRJ-002', 'Deck Slab - Jalur Kanan', 'Superstructure', NULL, NULL, 'Deck Kanan', 24),
  ('PRJ-002-BIM-025', @udp_model_id, 'PRJ-002', 'Approach Slab Kiri & Kanan', 'Approach', NULL, NULL, 'Approach', 25),
  ('PRJ-002-BIM-026', @udp_model_id, 'PRJ-002', 'Kerucut Oprit (Embankment Cone) Kiri', 'Approach', NULL, NULL, 'Approach', 26),
  ('PRJ-002-BIM-027', @udp_model_id, 'PRJ-002', 'Kerucut Oprit (Embankment Cone) Kanan', 'Approach', NULL, NULL, 'Approach', 27),
  ('PRJ-002-BIM-028', @udp_model_id, 'PRJ-002', 'Parapet & Railing - Deck Kiri', 'Safety', NULL, NULL, 'Safety', 28),
  ('PRJ-002-BIM-029', @udp_model_id, 'PRJ-002', 'Parapet & Railing - Deck Kanan', 'Safety', NULL, NULL, 'Safety', 29),
  ('PRJ-002-BIM-030', @udp_model_id, 'PRJ-002', 'I-Girder Deck Kiri - G5', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Deck Kiri', 30),
  ('PRJ-002-BIM-031', @udp_model_id, 'PRJ-002', 'I-Girder Deck Kanan - G5', 'Superstructure', '7.2.6.3', 'Pemasangan (Erection) dengan metode double crane', 'Deck Kanan', 31),
  ('PRJ-002-BIM-032', @udp_model_id, 'PRJ-002', 'Tiang Pancang Pile Slab - Sisi 1', 'Foundation', NULL, NULL, 'Pile Slab Sisi 1', 32),
  ('PRJ-002-BIM-033', @udp_model_id, 'PRJ-002', 'Tiang Pancang Pile Slab - Sisi 2', 'Foundation', NULL, NULL, 'Pile Slab Sisi 2', 33),
  ('PRJ-002-BIM-034', @udp_model_id, 'PRJ-002', 'Pier Head Pile Slab - Sisi 1', 'Substructure', NULL, NULL, 'Pile Slab Sisi 1', 34),
  ('PRJ-002-BIM-035', @udp_model_id, 'PRJ-002', 'Pier Head Pile Slab - Sisi 2', 'Substructure', NULL, NULL, 'Pile Slab Sisi 2', 35),
  ('PRJ-002-BIM-036', @udp_model_id, 'PRJ-002', 'Panel Pile Slab - Sisi 1', 'Superstructure', NULL, NULL, 'Pile Slab Sisi 1', 36),
  ('PRJ-002-BIM-037', @udp_model_id, 'PRJ-002', 'Panel Pile Slab - Sisi 2', 'Superstructure', NULL, NULL, 'Pile Slab Sisi 2', 37),
  ('PRJ-002-BIM-038', @udp_model_id, 'PRJ-002', 'Tiang Pancang Abutment A1', 'Foundation', NULL, NULL, 'Abutment A1', 38),
  ('PRJ-002-BIM-039', @udp_model_id, 'PRJ-002', 'Tiang Pancang Abutment A2', 'Foundation', NULL, NULL, 'Abutment A2', 39),
  ('PRJ-002-BIM-040', @udp_model_id, 'PRJ-002', 'Abutment A1 (Pile Cap, Dinding & Wing Wall)', 'Substructure', NULL, NULL, 'Abutment A1', 40),
  ('PRJ-002-BIM-041', @udp_model_id, 'PRJ-002', 'Abutment A2 (Pile Cap, Dinding & Wing Wall)', 'Substructure', NULL, NULL, 'Abutment A2', 41),
  ('PRJ-002-BIM-042', @udp_model_id, 'PRJ-002', 'Bearing Pad Set (P1, P2)', 'Bearing', NULL, NULL, 'Bearing', 42)
ON DUPLICATE KEY UPDATE
  `model_id` = VALUES(`model_id`),
  `project_id` = VALUES(`project_id`),
  `element_name` = VALUES(`element_name`),
  `category` = VALUES(`category`),
  `parent_group` = VALUES(`parent_group`),
  `sort_order` = VALUES(`sort_order`);

COMMIT;

-- ----------------------------------------------------------------------------
-- 7. Indeks Performa pada change_requests (dilewati kalau sudah ada)
-- ----------------------------------------------------------------------------
SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'change_requests' AND INDEX_NAME = 'idx_cr_project_bim') = 0,
  'CREATE INDEX `idx_cr_project_bim` ON `change_requests` (`projectArea`, `bimObjectId`)',
  'DO 0');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ----------------------------------------------------------------------------
-- 8. Remap ID lama CR-001..CR-007 pada PRJ-001 ke format baru
-- ----------------------------------------------------------------------------
UPDATE `change_requests` SET `bimObjectId` = 'PRJ-001-BIM-008' WHERE `projectArea` = 'PRJ-001' AND `bimObjectId` = 'BIM-002';
UPDATE `change_requests` SET `bimObjectId` = 'PRJ-001-BIM-022' WHERE `projectArea` = 'PRJ-001' AND `bimObjectId` = 'BIM-007';
UPDATE `change_requests` SET `bimObjectId` = 'PRJ-001-BIM-025' WHERE `projectArea` = 'PRJ-001' AND `bimObjectId` = 'BIM-008';
UPDATE `change_requests` SET `bimObjectId` = 'PRJ-001-BIM-027' WHERE `projectArea` = 'PRJ-001' AND `bimObjectId` = 'BIM-010';

-- ----------------------------------------------------------------------------
-- 9. Assignment PM & SE untuk PRJ-002 (Underpass)
--    Sesuaikan user_id dengan tabel `users` bila diperlukan.
-- ----------------------------------------------------------------------------
INSERT INTO `project_assignments` (`project_id`, `user_id`, `role_assigned`)
SELECT 'PRJ-002', 4, 'Project Manager'
WHERE NOT EXISTS (
  SELECT 1 FROM `project_assignments` WHERE `project_id` = 'PRJ-002' AND `user_id` = 4 AND `role_assigned` = 'Project Manager'
);
INSERT INTO `project_assignments` (`project_id`, `user_id`, `role_assigned`)
SELECT 'PRJ-002', 10, 'Site Engineer'
WHERE NOT EXISTS (
  SELECT 1 FROM `project_assignments` WHERE `project_id` = 'PRJ-002' AND `user_id` = 10 AND `role_assigned` = 'Site Engineer'
);

-- ----------------------------------------------------------------------------
-- 10. Kloning sementara S-Curve PRJ-001 -> PRJ-002 (hanya jika PRJ-002 kosong)
-- ----------------------------------------------------------------------------
INSERT INTO `project_scurve`
  (`project_id`, `periode_ke`, `tanggal_target`, `rencana_kumulatif`, `realisasi_kumulatif`, `keterangan`)
SELECT
  'PRJ-002',
  s.`periode_ke`,
  s.`tanggal_target`,
  s.`rencana_kumulatif`,
  s.`realisasi_kumulatif`,
  CASE
    WHEN s.`keterangan` IS NOT NULL AND s.`keterangan` <> '' THEN CONCAT('[Placeholder] ', s.`keterangan`)
    ELSE '[Placeholder dari PRJ-001]'
  END
FROM `project_scurve` s
WHERE s.`project_id` = 'PRJ-001'
  AND NOT EXISTS (
    SELECT 1 FROM `project_scurve` p2 WHERE p2.`project_id` = 'PRJ-002'
  );
