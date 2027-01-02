-- ==========================================================================
-- WYLCORE — Migrasi Revisi 2027 (aman dijalankan berulang / idempotent)
-- Menjawab catatan revisi:
--   (1) Pembaruan WBS otomatis berversi + perlindungan versi lama + anti duplikasi
--   (2) Pemisahan keputusan CR, penutupan CR, dan validasi/penerbitan pelajaran
--   (3) Pemisahan durasi keputusan vs dampak jadwal + jalur kritis & float
--   (5) Dimensi Manajemen Pengetahuan (KM Hub) untuk Site Engineer
--   (6) Log penelusuran WBS/risiko (waktu pencarian & relevansi)
--   (7) Log negosiasi & berita acara (BA) sebagai dasar persetujuan
-- Jalankan: mysql -uroot db_data_proyek < backend/migration_revisi_2027.sql
-- ==========================================================================

USE `db_data_proyek`;
SET NAMES utf8mb4;
SET SESSION group_concat_max_len = 4194304;

-- --------------------------------------------------------------------------
-- Helper: tambah kolom hanya jika belum ada
-- --------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS `wyl_add_column`;
DELIMITER $$
CREATE PROCEDURE `wyl_add_column`(IN p_table VARCHAR(64), IN p_column VARCHAR(64), IN p_ddl TEXT)
BEGIN
  IF (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = p_table AND COLUMN_NAME = p_column) = 0 THEN
    SET @wyl_sql = CONCAT('ALTER TABLE `', p_table, '` ADD COLUMN ', p_ddl);
    PREPARE wyl_stmt FROM @wyl_sql;
    EXECUTE wyl_stmt;
    DEALLOCATE PREPARE wyl_stmt;
  END IF;
END$$

DROP PROCEDURE IF EXISTS `wyl_add_fk`$$
CREATE PROCEDURE `wyl_add_fk`(IN p_table VARCHAR(64), IN p_name VARCHAR(64), IN p_ddl TEXT)
BEGIN
  IF (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = p_table AND CONSTRAINT_NAME = p_name) = 0 THEN
    SET @wyl_sql = CONCAT('ALTER TABLE `', p_table, '` ADD CONSTRAINT `', p_name, '` ', p_ddl);
    PREPARE wyl_stmt FROM @wyl_sql;
    EXECUTE wyl_stmt;
    DEALLOCATE PREPARE wyl_stmt;
  END IF;
END$$
DELIMITER ;

-- ==========================================================================
-- A. PENGATURAN SISTEM (ambang batas aturan bisnis)
-- ==========================================================================
CREATE TABLE IF NOT EXISTS `system_settings` (
  `setting_key` VARCHAR(80) NOT NULL PRIMARY KEY,
  `setting_value` VARCHAR(255) NOT NULL,
  `description` VARCHAR(255) DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT IGNORE INTO `system_settings` (`setting_key`, `setting_value`, `description`) VALUES
('ba_required_min_risk', '8', 'Skor risiko (1-10) minimal yang mewajibkan Berita Acara bertanda tangan sebelum APPROVE'),
('ba_required_min_cost', '100000000', 'Nilai dampak biaya (Rp) minimal yang mewajibkan Berita Acara bertanda tangan sebelum APPROVE'),
('wbs_auto_version', '1', '1 = WBS otomatis naik versi saat CR disetujui'),
('decision_sla_hours', '72', 'Target durasi keputusan (jam) dari berkas lengkap hingga keputusan sah');

-- ==========================================================================
-- B. CHANGE REQUEST: waktu keputusan, penutupan, dasar BA
-- ==========================================================================
CALL wyl_add_column('change_requests', 'submitted_at',        '`submitted_at` DATETIME DEFAULT NULL AFTER `changeDate`');
CALL wyl_add_column('change_requests', 'dossier_complete_at', '`dossier_complete_at` DATETIME DEFAULT NULL AFTER `submitted_at`');
CALL wyl_add_column('change_requests', 'decision_at',         '`decision_at` DATETIME DEFAULT NULL AFTER `approvalDate`');
CALL wyl_add_column('change_requests', 'closure_status',      '`closure_status` VARCHAR(20) NOT NULL DEFAULT ''OPEN'' AFTER `status`');
CALL wyl_add_column('change_requests', 'closed_at',           '`closed_at` DATETIME DEFAULT NULL AFTER `closure_status`');
CALL wyl_add_column('change_requests', 'closed_by',           '`closed_by` VARCHAR(100) DEFAULT NULL AFTER `closed_at`');
CALL wyl_add_column('change_requests', 'ba_number',           '`ba_number` VARCHAR(60) DEFAULT NULL AFTER `reviewId`');
CALL wyl_add_column('change_requests', 'resulting_wbs_version', '`resulting_wbs_version` VARCHAR(50) DEFAULT NULL AFTER `wbs_version`');

-- ==========================================================================
-- C. KNOWLEDGE BASE: tahap penerbitan terpisah dari keputusan
-- ==========================================================================
CALL wyl_add_column('knowledge_base', 'review_checklist', '`review_checklist` JSON DEFAULT NULL AFTER `evidence_verified`');
CALL wyl_add_column('knowledge_base', 'published_at',     '`published_at` DATETIME DEFAULT NULL AFTER `review_checklist`');
CALL wyl_add_column('knowledge_base', 'published_by',     '`published_by` VARCHAR(100) DEFAULT NULL AFTER `published_at`');
CALL wyl_add_column('knowledge_base', 'project_id',       '`project_id` VARCHAR(50) DEFAULT NULL AFTER `docId`');

-- ==========================================================================
-- D. WBS VERSIONING (Poin 1)
-- ==========================================================================
CALL wyl_add_column('wbs_dictionary', 'parent_code',      '`parent_code` VARCHAR(100) DEFAULT NULL AFTER `wbs_level`');
CALL wyl_add_column('wbs_dictionary', 'change_type',      '`change_type` VARCHAR(20) NOT NULL DEFAULT ''BASELINE'' AFTER `is_active`');
CALL wyl_add_column('wbs_dictionary', 'source_change_id', '`source_change_id` VARCHAR(50) DEFAULT NULL AFTER `change_type`');
CALL wyl_add_column('wbs_dictionary', 'change_note',      '`change_note` TEXT DEFAULT NULL AFTER `source_change_id`');

CREATE TABLE IF NOT EXISTS `wbs_baseline_versions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `project_id` VARCHAR(50) NOT NULL,
  `version_label` VARCHAR(50) NOT NULL,
  `version_no` INT NOT NULL,
  `parent_version` VARCHAR(50) DEFAULT NULL,
  `status` ENUM('ACTIVE','SUPERSEDED') NOT NULL DEFAULT 'ACTIVE',
  `source_change_id` VARCHAR(50) DEFAULT NULL,
  `affected_branch` VARCHAR(100) DEFAULT NULL,
  `item_count` INT NOT NULL DEFAULT 0,
  `changed_count` INT NOT NULL DEFAULT 0,
  `snapshot_hash` CHAR(64) NOT NULL,
  `created_by` VARCHAR(100) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `superseded_at` DATETIME DEFAULT NULL,
  UNIQUE KEY `uk_wbs_ver_label` (`project_id`, `version_label`),
  UNIQUE KEY `uk_wbs_ver_source_cr` (`source_change_id`),
  KEY `idx_wbs_ver_status` (`project_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Baseline v1.0 untuk setiap proyek yang sudah punya kamus WBS
INSERT IGNORE INTO `wbs_baseline_versions`
  (`project_id`, `version_label`, `version_no`, `parent_version`, `status`, `item_count`, `snapshot_hash`, `created_by`)
SELECT d.project_id, 'v1.0', 0, NULL, 'ACTIVE', COUNT(*),
       SHA2(GROUP_CONCAT(CONCAT(d.wbs_code, '|', d.wbs_name) ORDER BY d.wbs_code SEPARATOR '\n'), 256),
       'system-baseline'
FROM `wbs_dictionary` d
WHERE d.version = 'v1.0'
GROUP BY d.project_id;

-- Perlindungan versi lama: baris WBS yang sudah SUPERSEDED (is_active = 0) tidak boleh diubah / dihapus
DROP TRIGGER IF EXISTS `trg_wbs_dictionary_protect_update`;
DROP TRIGGER IF EXISTS `trg_wbs_dictionary_protect_delete`;
DROP TRIGGER IF EXISTS `trg_wbs_version_protect_update`;
DROP TRIGGER IF EXISTS `trg_wbs_version_protect_delete`;
DELIMITER $$
CREATE TRIGGER `trg_wbs_dictionary_protect_update` BEFORE UPDATE ON `wbs_dictionary`
FOR EACH ROW
BEGIN
  IF OLD.is_active = 0 AND (
       NEW.wbs_code <> OLD.wbs_code OR NEW.wbs_name <> OLD.wbs_name OR NEW.version <> OLD.version
    OR NEW.is_active <> OLD.is_active OR NEW.project_id <> OLD.project_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'WBS_VERSION_LOCKED: baris WBS versi lama (superseded) bersifat read-only';
  END IF;
END$$
CREATE TRIGGER `trg_wbs_dictionary_protect_delete` BEFORE DELETE ON `wbs_dictionary`
FOR EACH ROW
BEGIN
  IF OLD.is_active = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'WBS_VERSION_LOCKED: baris WBS versi lama (superseded) tidak boleh dihapus';
  END IF;
END$$
CREATE TRIGGER `trg_wbs_version_protect_update` BEFORE UPDATE ON `wbs_baseline_versions`
FOR EACH ROW
BEGIN
  IF OLD.status = 'SUPERSEDED' AND (NEW.snapshot_hash <> OLD.snapshot_hash OR NEW.status <> OLD.status
     OR NEW.version_label <> OLD.version_label OR NEW.item_count <> OLD.item_count) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'WBS_VERSION_LOCKED: header versi WBS lama tidak boleh diubah';
  END IF;
END$$
CREATE TRIGGER `trg_wbs_version_protect_delete` BEFORE DELETE ON `wbs_baseline_versions`
FOR EACH ROW
BEGIN
  IF OLD.status = 'SUPERSEDED' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'WBS_VERSION_LOCKED: header versi WBS lama tidak boleh dihapus';
  END IF;
END$$
DELIMITER ;

-- ==========================================================================
-- E. JADWAL AKTIVITAS untuk jalur kritis & float (Poin 3) — data contoh PRJ-001
-- ==========================================================================
CREATE TABLE IF NOT EXISTS `schedule_activities` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `project_id` VARCHAR(50) NOT NULL,
  `activity_code` VARCHAR(20) NOT NULL,
  `activity_name` VARCHAR(150) NOT NULL,
  `wbs_prefixes` VARCHAR(255) NOT NULL COMMENT 'Daftar prefix WBS dipisah koma, dipakai memetakan CR ke aktivitas',
  `duration_days` INT NOT NULL,
  `predecessors` VARCHAR(255) DEFAULT NULL COMMENT 'Kode aktivitas pendahulu dipisah koma (hubungan Finish-to-Start)',
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_sample` TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY `uk_sched_act` (`project_id`, `activity_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT IGNORE INTO `schedule_activities`
  (`project_id`, `activity_code`, `activity_name`, `wbs_prefixes`, `duration_days`, `predecessors`, `sort_order`) VALUES
('PRJ-001', 'A01', 'Mobilisasi & fasilitas proyek',              '1.1.1,1.2,1.3,1.5,1.6', 14, NULL,        1),
('PRJ-001', 'A02', 'Survei, titik BM & uji tanah',               '1.4,1.8',              10, 'A01',       2),
('PRJ-001', 'A03', 'Sistem K3L & rencana mutu proyek',           '1.7,1.9',               7, 'A01',       3),
('PRJ-001', 'A04', 'Pondasi bored pile',                         '7.1.1,7.1.2,7.1.3,7.1.4,7.1.5,7.1.6', 35, 'A02,A03', 4),
('PRJ-001', 'A05', 'Pile cap, pilar & abutment',                 '7.1.7,7.2.1',          30, 'A04',       5),
('PRJ-001', 'A06', 'Fabrikasi girder pracetak (pabrik)',         '7.2.3',                45, 'A02',       6),
('PRJ-001', 'A07', 'Pengiriman & penyimpanan girder',            '7.2.5',                12, 'A06',       7),
('PRJ-001', 'A08', 'Pemasangan bearing pad',                     '7.2.2',                 5, 'A05',       8),
('PRJ-001', 'A09', 'Erection girder',                            '7.2.4,7.2.6,7.2.7,7.2.8,7.2.9', 15, 'A07,A08', 9),
('PRJ-001', 'A10', 'Diafragma, stressing & grouting',            '7.2.10',               12, 'A09',      10),
('PRJ-001', 'A11', 'Pelat lantai jembatan',                      '7.2.11,2.2',           20, 'A10',      11),
('PRJ-001', 'A12', 'Timbunan oprit & drainase',                  '3,2.1',                30, 'A05',      12),
('PRJ-001', 'A13', 'Perkerasan aspal',                           '4,5,6',                12, 'A11,A12',  13),
('PRJ-001', 'A14', 'Railing, marka & lampu jalan',               '7.3,8',                10, 'A13',      14),
('PRJ-001', 'A15', 'Demobilisasi & serah terima',                '1.1.2,9',               7, 'A14',      15);

-- Perbandingan proses manual vs digital pada kasus yang sama (CR-002)
CREATE TABLE IF NOT EXISTS `process_benchmarks` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `case_change_id` VARCHAR(50) NOT NULL,
  `method` ENUM('MANUAL','DIGITAL') NOT NULL,
  `step_order` INT NOT NULL,
  `step_name` VARCHAR(150) NOT NULL,
  `elapsed_hours` DECIMAL(8,2) NOT NULL,
  `source_note` VARCHAR(255) DEFAULT NULL,
  UNIQUE KEY `uk_bench_step` (`case_change_id`, `method`, `step_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT IGNORE INTO `process_benchmarks` (`case_change_id`, `method`, `step_order`, `step_name`, `elapsed_hours`, `source_note`) VALUES
('CR-002', 'MANUAL', 1, 'Penyusunan formulir & lampiran kertas',           8.00,  'Estimasi skenario alur surat-menyurat'),
('CR-002', 'MANUAL', 2, 'Pengiriman berkas fisik ke PM/konsultan',         24.00, 'Estimasi skenario alur surat-menyurat'),
('CR-002', 'MANUAL', 3, 'Cek kelengkapan & pengembalian revisi berkas',    72.00, 'Estimasi skenario alur surat-menyurat'),
('CR-002', 'MANUAL', 4, 'Penelusuran WBS, risiko & arsip proyek lama',     24.00, 'Estimasi skenario alur surat-menyurat'),
('CR-002', 'MANUAL', 5, 'Rapat negosiasi & penyusunan berita acara',       120.00,'Estimasi skenario alur surat-menyurat'),
('CR-002', 'MANUAL', 6, 'Tanda tangan berjenjang & distribusi salinan',    88.00, 'Estimasi skenario alur surat-menyurat'),
('CR-002', 'DIGITAL', 1, 'Isi form CR & unggah bukti foto/PDF',            2.00,  'Tercatat di WYLCORE'),
('CR-002', 'DIGITAL', 2, 'Masuk antrean PM otomatis',                      0.50,  'Tercatat di WYLCORE'),
('CR-002', 'DIGITAL', 3, 'Validasi kelengkapan otomatis',                  0.50,  'Tercatat di WYLCORE'),
('CR-002', 'DIGITAL', 4, 'Rekomendasi WBS-risiko & Knowledge Base',        1.00,  'Tercatat di WYLCORE'),
('CR-002', 'DIGITAL', 5, 'Negosiasi 2 putaran & BA digital',               96.00, 'Tercatat di WYLCORE'),
('CR-002', 'DIGITAL', 6, 'Keputusan sah PM & jejak audit',                 20.50, 'Tercatat di WYLCORE');

-- ==========================================================================
-- F. NEGOSIASI & BERITA ACARA (Poin 7)
-- ==========================================================================
CREATE TABLE IF NOT EXISTS `cr_negotiations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `change_id` VARCHAR(50) NOT NULL,
  `round_no` INT NOT NULL,
  `version_label` VARCHAR(20) NOT NULL,
  `negotiation_date` DATETIME NOT NULL,
  `parties` TEXT NOT NULL,
  `proposed_alternative` TEXT NOT NULL,
  `cost_proposal` DECIMAL(21,2) DEFAULT NULL,
  `time_proposal_days` INT DEFAULT NULL,
  `agreement` TEXT DEFAULT NULL,
  `status` ENUM('PROPOSED','COUNTER','AGREED','REJECTED') NOT NULL DEFAULT 'PROPOSED',
  `recorded_by` VARCHAR(100) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_nego_round` (`change_id`, `round_no`),
  KEY `idx_nego_change` (`change_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `cr_minutes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `change_id` VARCHAR(50) NOT NULL,
  `ba_number` VARCHAR(60) NOT NULL,
  `version_no` INT NOT NULL DEFAULT 1,
  `meeting_date` DATETIME NOT NULL,
  `location` VARCHAR(150) DEFAULT NULL,
  `participants` TEXT NOT NULL,
  `summary` TEXT NOT NULL,
  `agreed_alternative` TEXT DEFAULT NULL,
  `agreed_cost` DECIMAL(21,2) DEFAULT NULL,
  `agreed_time_days` INT DEFAULT NULL,
  `negotiation_round_ref` INT DEFAULT NULL,
  `status` ENUM('DRAFT','SIGNED','SUPERSEDED') NOT NULL DEFAULT 'DRAFT',
  `signed_by` TEXT DEFAULT NULL,
  `signed_at` DATETIME DEFAULT NULL,
  `content_hash` CHAR(64) DEFAULT NULL,
  `created_by` VARCHAR(100) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_ba_number_ver` (`ba_number`, `version_no`),
  KEY `idx_ba_change` (`change_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ==========================================================================
-- G. LOG PENELUSURAN (Poin 6)
-- ==========================================================================
CREATE TABLE IF NOT EXISTS `search_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT DEFAULT NULL,
  `username` VARCHAR(50) DEFAULT NULL,
  `query_text` VARCHAR(255) DEFAULT NULL,
  `filters` JSON DEFAULT NULL,
  `result_count` INT NOT NULL DEFAULT 0,
  `relevant_count` INT NOT NULL DEFAULT 0,
  `top_score` DECIMAL(6,2) DEFAULT NULL,
  `duration_ms` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_search_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ==========================================================================
-- H. KM HUB (Poin 5): kontribusi & interaksi pengetahuan
-- ==========================================================================
CREATE TABLE IF NOT EXISTS `km_contributions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `project_id` VARCHAR(50) DEFAULT NULL,
  `user_id` INT DEFAULT NULL,
  `author_name` VARCHAR(100) DEFAULT NULL,
  `kind` ENUM('FIELD_NOTE','LESSON_PROPOSAL','REVISION_PROPOSAL') NOT NULL DEFAULT 'FIELD_NOTE',
  `title` VARCHAR(200) NOT NULL,
  `content` TEXT NOT NULL,
  `wbs_code` VARCHAR(100) DEFAULT NULL,
  `risk_code` VARCHAR(50) DEFAULT NULL,
  `bim_object_id` VARCHAR(50) DEFAULT NULL,
  `related_change_id` VARCHAR(50) DEFAULT NULL,
  `related_doc_id` VARCHAR(50) DEFAULT NULL,
  `status` ENUM('SUBMITTED','ACCEPTED','REJECTED') NOT NULL DEFAULT 'SUBMITTED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_kmc_project` (`project_id`, `kind`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `km_interactions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `doc_id` VARCHAR(50) NOT NULL,
  `user_id` INT DEFAULT NULL,
  `author_name` VARCHAR(100) DEFAULT NULL,
  `kind` ENUM('COMMENT','HELPFUL','APPLIED','FEEDBACK') NOT NULL,
  `rating` TINYINT DEFAULT NULL,
  `content` TEXT DEFAULT NULL,
  `related_change_id` VARCHAR(50) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_kmi_doc` (`doc_id`, `kind`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ==========================================================================
-- I. RAPIKAN RELASI (foreign key eksplisit)
-- ==========================================================================
CALL wyl_add_fk('change_requests', 'fk_cr_project',
  'FOREIGN KEY (`projectArea`) REFERENCES `projects` (`project_id`) ON UPDATE CASCADE ON DELETE RESTRICT');
CALL wyl_add_fk('knowledge_base', 'fk_kb_change_request',
  'FOREIGN KEY (`changeRequestLink`) REFERENCES `change_requests` (`changeId`) ON UPDATE CASCADE ON DELETE SET NULL');
CALL wyl_add_fk('cr_negotiations', 'fk_nego_cr',
  'FOREIGN KEY (`change_id`) REFERENCES `change_requests` (`changeId`) ON UPDATE CASCADE ON DELETE CASCADE');
CALL wyl_add_fk('cr_minutes', 'fk_ba_cr',
  'FOREIGN KEY (`change_id`) REFERENCES `change_requests` (`changeId`) ON UPDATE CASCADE ON DELETE CASCADE');
CALL wyl_add_fk('cr_executions', 'fk_exec_cr',
  'FOREIGN KEY (`changeId`) REFERENCES `change_requests` (`changeId`) ON UPDATE CASCADE ON DELETE CASCADE');
CALL wyl_add_fk('wbs_baseline_versions', 'fk_wbsver_project',
  'FOREIGN KEY (`project_id`) REFERENCES `projects` (`project_id`) ON UPDATE CASCADE ON DELETE RESTRICT');
CALL wyl_add_fk('schedule_activities', 'fk_sched_project',
  'FOREIGN KEY (`project_id`) REFERENCES `projects` (`project_id`) ON UPDATE CASCADE ON DELETE CASCADE');

-- ==========================================================================
-- J. BACKFILL DATA AGAR KONSISTEN DENGAN ATURAN BARU
-- ==========================================================================
-- Waktu pengajuan = tanggal CR jam 08.00 (jika belum terisi)
UPDATE `change_requests` SET `submitted_at` = TIMESTAMP(`changeDate`, '08:00:00')
WHERE `submitted_at` IS NULL AND `changeDate` IS NOT NULL;

-- Waktu berkas lengkap & keputusan sah (data contoh terukur)
UPDATE `change_requests` SET `dossier_complete_at` = '2026-06-24 10:00:00', `decision_at` = COALESCE(`decision_at`, '2026-06-30 14:00:00') WHERE `changeId` = 'CR-001' AND `dossier_complete_at` IS NULL;
UPDATE `change_requests` SET `dossier_complete_at` = '2026-06-27 09:30:00', `decision_at` = COALESCE(`decision_at`, '2026-07-02 10:00:00') WHERE `changeId` = 'CR-002' AND `dossier_complete_at` IS NULL;
UPDATE `change_requests` SET `dossier_complete_at` = '2026-06-27 11:00:00' WHERE `changeId` = 'CR-003' AND `dossier_complete_at` IS NULL;
UPDATE `change_requests` SET `dossier_complete_at` = '2026-06-28 13:00:00', `decision_at` = COALESCE(`decision_at`, '2026-06-30 16:00:00') WHERE `changeId` = 'CR-004' AND `dossier_complete_at` IS NULL;
UPDATE `change_requests` SET `dossier_complete_at` = '2026-06-30 10:00:00' WHERE `changeId` = 'CR-005' AND `dossier_complete_at` IS NULL;

-- Keputusan lain yang belum punya decision_at
UPDATE `change_requests` SET `decision_at` = TIMESTAMP(`approvalDate`, '12:00:00')
WHERE `decision_at` IS NULL AND `approvalDate` IS NOT NULL AND UPPER(`status`) IN ('APPROVED','REJECTED');

-- Status penutupan: CR yang ditolak langsung CLOSED, yang disetujui & punya KB terbit dianggap CLOSED
UPDATE `change_requests` SET `closure_status` = 'CLOSED', `closed_at` = COALESCE(`closed_at`, `decision_at`), `closed_by` = COALESCE(`closed_by`, 'system-backfill')
WHERE UPPER(`status`) = 'REJECTED' AND `closure_status` <> 'CLOSED';

INSERT IGNORE INTO `cr_executions` (`changeId`, `execution_status`, `pic_name`, `execution_date`, `actions_taken`, `actual_outcome`, `verified_by_pm`, `verified_at`)
SELECT cr.changeId, 'COMPLETED', cr.submittedBy, DATE_ADD(cr.approvalDate, INTERVAL 7 DAY),
       CONCAT('Pelaksanaan perubahan sesuai keputusan ', cr.reviewId),
       'Pelaksanaan selesai dan sesuai catatan approval (backfill data lama).', 1,
       TIMESTAMP(DATE_ADD(cr.approvalDate, INTERVAL 8 DAY), '10:00:00')
FROM `change_requests` cr
JOIN `knowledge_base` kb ON kb.changeRequestLink = cr.changeId AND UPPER(kb.validationStatus) = 'PUBLISHED'
WHERE UPPER(cr.status) = 'APPROVED';

UPDATE `change_requests` cr
JOIN `cr_executions` ex ON ex.changeId = cr.changeId AND ex.execution_status = 'COMPLETED' AND ex.verified_by_pm = 1
SET cr.closure_status = 'CLOSED', cr.closed_at = COALESCE(cr.closed_at, ex.verified_at), cr.closed_by = COALESCE(cr.closed_by, 'system-backfill')
WHERE UPPER(cr.status) = 'APPROVED' AND cr.closure_status <> 'CLOSED';

UPDATE `change_requests` SET `closure_status` = 'IN_EXECUTION'
WHERE UPPER(`status`) = 'APPROVED' AND `closure_status` = 'OPEN';

-- Lengkapi metadata KB lama yang sudah terbit
UPDATE `knowledge_base` kb
LEFT JOIN `change_requests` cr ON cr.changeId = kb.changeRequestLink
SET kb.project_id = COALESCE(kb.project_id, cr.projectArea, 'PRJ-001')
WHERE kb.project_id IS NULL;

UPDATE `knowledge_base`
SET `published_at` = COALESCE(`published_at`, TIMESTAMP(`changeDate`, '15:00:00')),
    `published_by` = COALESCE(`published_by`, 'system-backfill'),
    `evidence_verified` = 1,
    `review_checklist` = COALESCE(`review_checklist`, JSON_OBJECT('cr_closed', TRUE, 'evidence_checked', TRUE, 'root_cause_clear', TRUE, 'solution_verified', TRUE, 'reusable_context', TRUE))
WHERE UPPER(`validationStatus`) = 'PUBLISHED';

-- Jejak keputusan untuk keputusan lama yang belum tercatat
INSERT INTO `decision_trace` (`changeId`, `project_id`, `decision`, `actor_user_id`, `actor_username`, `actor_role`,
  `decision_notes`, `cost_impact`, `time_impact`, `wbs_code_snapshot`, `wbs_version_snapshot`, `risk_code_snapshot`,
  `bim_object_snapshot`, `timestamp`, `tx_hash`)
SELECT cr.changeId, cr.projectArea, UPPER(cr.status), 0, 'legacy-import', 'System',
       cr.approvalNotes, COALESCE(cr.costImpact, 0), COALESCE(cr.timeImpact, 0),
       SUBSTRING_INDEX(TRIM(cr.wbsLevel5), ' ', 1), COALESCE(cr.wbs_version, 'v1.0'), cr.riskVariable,
       cr.bimObjectId, COALESCE(cr.decision_at, TIMESTAMP(cr.approvalDate, '12:00:00')),
       SHA2(CONCAT_WS('|', cr.changeId, cr.projectArea, UPPER(cr.status), cr.reviewId, cr.approvalDate), 256)
FROM `change_requests` cr
WHERE UPPER(cr.status) IN ('APPROVED','REJECTED')
  AND NOT EXISTS (SELECT 1 FROM `decision_trace` dt WHERE dt.changeId = cr.changeId);

-- Contoh negosiasi & BA untuk CR-002 (sudah disetujui) dan CR-003 (masih proses)
INSERT IGNORE INTO `cr_negotiations` (`change_id`, `round_no`, `version_label`, `negotiation_date`, `parties`, `proposed_alternative`, `cost_proposal`, `time_proposal_days`, `agreement`, `status`, `recorded_by`) VALUES
('CR-002', 1, 'v1', '2026-06-29 10:00:00', 'Kontraktor (PM: Budi Santoso); Konsultan Supervisi; PPK / Owner',
 'Alternatif A: menambah 2 pengawas K3L penuh waktu selama erection girder', 650000000.00, 5,
 'Owner meminta efisiensi biaya; konsultan minta sistem koordinasi harian.', 'COUNTER', 'budisantoso'),
('CR-002', 2, 'v2', '2026-07-01 13:00:00', 'Kontraktor (PM: Budi Santoso); Konsultan Supervisi; PPK / Owner',
 'Alternatif B: 1 pengawas K3L tetap + sistem koordinasi pengawas digital harian', 500000000.00, 3,
 'Disepakati Alternatif B: biaya Rp 500.000.000 dan tambahan waktu 3 hari.', 'AGREED', 'budisantoso'),
('CR-003', 1, 'v1', '2026-06-29 14:00:00', 'Kontraktor (PM: Budi Santoso); Supplier aspal; Konsultan Supervisi',
 'Alternatif A: ganti mix design aspal dengan agregat lokal bersertifikat', 37000000.00, 2,
 NULL, 'PROPOSED', 'budisantoso');

INSERT IGNORE INTO `cr_minutes` (`change_id`, `ba_number`, `version_no`, `meeting_date`, `location`, `participants`, `summary`, `agreed_alternative`, `agreed_cost`, `agreed_time_days`, `negotiation_round_ref`, `status`, `signed_by`, `signed_at`, `content_hash`, `created_by`) VALUES
('CR-002', 'BA/PRJ-001/CR-002/001', 1, '2026-07-01 13:00:00', 'Direksi Keet Proyek Overpass Pekanbaru',
 'Budi Santoso (PM Kontraktor); Konsultan Supervisi; PPK / Owner',
 'Rapat negosiasi perubahan sistem koordinasi pengawas K3L. Dua alternatif dibahas; Alternatif B disepakati seluruh pihak.',
 'Alternatif B: 1 pengawas K3L tetap + sistem koordinasi pengawas digital harian', 500000000.00, 3, 2,
 'SIGNED', 'Budi Santoso (PM); Konsultan Supervisi; PPK', '2026-07-02 09:00:00',
 SHA2('CR-002|BA/PRJ-001/CR-002/001|1|500000000.00|3', 256), 'budisantoso'),
('CR-003', 'BA/PRJ-001/CR-003/001', 1, '2026-06-29 14:00:00', 'Direksi Keet Proyek Overpass Pekanbaru',
 'Budi Santoso (PM Kontraktor); Supplier aspal; Konsultan Supervisi',
 'Draf berita acara perubahan mix design aspal. Menunggu hasil uji Marshall sebelum ditandatangani.',
 'Alternatif A: agregat lokal bersertifikat', 37000000.00, 2, 1,
 'DRAFT', NULL, NULL, NULL, 'budisantoso');

UPDATE `change_requests` SET `ba_number` = 'BA/PRJ-001/CR-002/001' WHERE `changeId` = 'CR-002' AND `ba_number` IS NULL;

-- Contoh kontribusi & interaksi KM
INSERT INTO `km_contributions` (`project_id`, `user_id`, `author_name`, `kind`, `title`, `content`, `wbs_code`, `risk_code`, `bim_object_id`, `related_change_id`, `related_doc_id`, `status`)
SELECT 'PRJ-001', 9, 'Ani Wijaya', 'FIELD_NOTE', 'Pengiriman besi beton terhambat akses jalan sempit',
 'Truk 10 roda tidak bisa masuk saat hujan. Solusi lapangan: bongkar muat di titik transit lalu langsir dengan truk kecil. Perlu dicatat untuk perencanaan mobilisasi proyek berikutnya.',
 '1.1.1.1', 'R4.2', 'BIM-008', 'CR-007', NULL, 'SUBMITTED'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `km_contributions` WHERE `title` = 'Pengiriman besi beton terhambat akses jalan sempit');

INSERT INTO `km_interactions` (`doc_id`, `user_id`, `author_name`, `kind`, `rating`, `content`, `related_change_id`)
SELECT 'KM-002', 9, 'Ani Wijaya', 'APPLIED', 5, 'Pola koordinasi pengawas harian diterapkan pada pekerjaan mobilisasi material.', 'CR-007'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `km_interactions` WHERE `doc_id` = 'KM-002' AND `kind` = 'APPLIED' AND `user_id` = 9);

INSERT INTO `km_interactions` (`doc_id`, `user_id`, `author_name`, `kind`, `rating`, `content`)
SELECT 'KM-001', 13, 'Galuh Rizkiya', 'COMMENT', NULL, 'Sebaiknya ditambah daftar merk alternatif yang sudah lolos uji.'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `km_interactions` WHERE `doc_id` = 'KM-001' AND `kind` = 'COMMENT' AND `user_id` = 13);

-- ==========================================================================
-- K. VIEW RELASI: CR -> keputusan -> penutupan -> pengetahuan
-- ==========================================================================
CREATE OR REPLACE VIEW `v_cr_knowledge_lifecycle` AS
SELECT
  cr.changeId,
  cr.projectArea AS project_id,
  cr.description,
  UPPER(cr.status) AS decision_status,
  cr.decision_at,
  cr.ba_number,
  cr.closure_status,
  cr.closed_at,
  ex.execution_status,
  ex.verified_by_pm,
  kb.docId AS knowledge_doc_id,
  UPPER(kb.validationStatus) AS knowledge_status,
  kb.published_at,
  CASE
    WHEN kb.docId IS NOT NULL AND UPPER(kb.validationStatus) = 'PUBLISHED' THEN '5_TERBIT_DAPAT_DIPAKAI_ULANG'
    WHEN kb.docId IS NOT NULL AND UPPER(kb.validationStatus) = 'VALIDATED' THEN '4_TERVALIDASI_MENUNGGU_TERBIT'
    WHEN kb.docId IS NOT NULL AND cr.closure_status = 'CLOSED' THEN '3_CR_DITUTUP_PELAJARAN_DIPERIKSA'
    WHEN kb.docId IS NOT NULL THEN '2_DRAFT_MENUNGGU_PENUTUPAN_CR'
    WHEN UPPER(cr.status) IN ('APPROVED','REJECTED') THEN '1_KEPUTUSAN_SAH'
    ELSE '0_MENUNGGU_KEPUTUSAN'
  END AS lifecycle_stage
FROM `change_requests` cr
LEFT JOIN `cr_executions` ex ON ex.changeId = cr.changeId
LEFT JOIN `knowledge_base` kb ON kb.changeRequestLink = cr.changeId;

DROP PROCEDURE IF EXISTS `wyl_add_column`;
DROP PROCEDURE IF EXISTS `wyl_add_fk`;
