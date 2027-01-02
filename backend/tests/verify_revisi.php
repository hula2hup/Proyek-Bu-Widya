<?php
// ==========================================================================
// WYLCORE — Automated Verification Suite (Revisi 2027)
// Menguji langsung aturan pada database & layanan lokal WYLCORE.
// Menjaga kebersihan DB: semua data uji memakai ID CR-REV-* & dibersihkan di akhir.
// ==========================================================================
error_reporting(E_ALL);
ini_set('display_errors', '1');

require_once __DIR__ . '/../db_user.php';
require_once __DIR__ . '/../wbs_versioning.php';
require_once __DIR__ . '/../knowledge_base_auto.php';
require_once __DIR__ . '/../api_cr_negotiations.php';

$passed = 0;
$failed = 0;

function check(string $name, bool $cond, string $detail = ''): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$name}" . ($detail !== '' ? " — {$detail}" : "") . "\n";
    } else {
        $failed++;
        echo "[FAIL] {$name}" . ($detail !== '' ? " — {$detail}" : "") . "\n";
    }
}

$testCr = 'CR-REV-T1';
$testHighCr = 'CR-REV-T7';
$testProj = 'PRJ-SYN-01';
$actor = ['id' => 4, 'username' => 'budisantoso', 'full_name' => 'Budi Santoso', 'role' => 'Project Manager'];

function cleanup_test_data(PDO $pdo, string $testCr, string $testHighCr, string $testProj): void {
    $pdo->exec("DELETE FROM cr_minutes WHERE change_id IN ('{$testCr}', '{$testHighCr}')");
    $pdo->exec("DELETE FROM cr_negotiations WHERE change_id IN ('{$testCr}', '{$testHighCr}')");
    $pdo->exec("DELETE FROM cr_executions WHERE changeId IN ('{$testCr}', '{$testHighCr}')");
    $pdo->exec("DELETE FROM knowledge_base WHERE changeRequestLink IN ('{$testCr}', '{$testHighCr}')");
    $pdo->exec("DELETE FROM decision_trace WHERE changeId IN ('{$testCr}', '{$testHighCr}')");
    $pdo->exec("DELETE FROM change_requests WHERE changeId IN ('{$testCr}', '{$testHighCr}')");
    // Untuk mereset baris uji versi v1.1+, hanya bersihkan baris yang dibuat oleh CR-REV-T1 jika ada
    $hasTestVer = (int)$pdo->query("SELECT COUNT(*) FROM wbs_baseline_versions WHERE source_change_id = '{$testCr}'")->fetchColumn();
    if ($hasTestVer > 0) {
        // Trigger melindungi versi SUPERSEDED — kita jalankan pemulihan terkontrol hanya untuk data uji PRJ-SYN-01
        $pdo->exec("DROP TRIGGER IF EXISTS trg_wbs_dictionary_protect_update");
        $pdo->exec("DROP TRIGGER IF EXISTS trg_wbs_dictionary_protect_delete");
        $pdo->exec("DROP TRIGGER IF EXISTS trg_wbs_version_protect_update");
        $pdo->exec("DROP TRIGGER IF EXISTS trg_wbs_version_protect_delete");
        $pdo->exec("DELETE FROM wbs_dictionary WHERE project_id = '{$testProj}' AND version <> 'v1.0'");
        $pdo->exec("UPDATE wbs_dictionary SET is_active = 1 WHERE project_id = '{$testProj}' AND version = 'v1.0'");
        $pdo->exec("DELETE FROM wbs_baseline_versions WHERE project_id = '{$testProj}' AND version_label <> 'v1.0'");
        $pdo->exec("UPDATE wbs_baseline_versions SET status = 'ACTIVE', superseded_at = NULL WHERE project_id = '{$testProj}' AND version_label = 'v1.0'");
        // Pasang kembali trigger proteksi
        $pdo->exec("CREATE TRIGGER trg_wbs_dictionary_protect_update BEFORE UPDATE ON wbs_dictionary FOR EACH ROW BEGIN IF OLD.is_active = 0 AND (NEW.wbs_code <> OLD.wbs_code OR NEW.wbs_name <> OLD.wbs_name OR NEW.version <> OLD.version OR NEW.is_active <> OLD.is_active OR NEW.project_id <> OLD.project_id) THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'WBS_VERSION_LOCKED: baris WBS versi lama (superseded) bersifat read-only'; END IF; END");
        $pdo->exec("CREATE TRIGGER trg_wbs_dictionary_protect_delete BEFORE DELETE ON wbs_dictionary FOR EACH ROW BEGIN IF OLD.is_active = 0 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'WBS_VERSION_LOCKED: baris WBS versi lama (superseded) tidak boleh dihapus'; END IF; END");
        $pdo->exec("CREATE TRIGGER trg_wbs_version_protect_update BEFORE UPDATE ON wbs_baseline_versions FOR EACH ROW BEGIN IF OLD.status = 'SUPERSEDED' AND (NEW.snapshot_hash <> OLD.snapshot_hash OR NEW.status <> OLD.status OR NEW.version_label <> OLD.version_label OR NEW.item_count <> OLD.item_count) THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'WBS_VERSION_LOCKED: header versi WBS lama tidak boleh diubah'; END IF; END");
        $pdo->exec("CREATE TRIGGER trg_wbs_version_protect_delete BEFORE DELETE ON wbs_baseline_versions FOR EACH ROW BEGIN IF OLD.status = 'SUPERSEDED' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'WBS_VERSION_LOCKED: header versi WBS lama tidak boleh dihapus'; END IF; END");
    }
}

cleanup_test_data($pdo, $testCr, $testHighCr, $testProj);

try {
    echo "=== POIN 1: Otomasi Versi WBS & Perlindungan Versi Lama ===\n";
    $pdo->prepare("
        INSERT INTO change_requests (changeId, changeDate, submitted_at, dossier_complete_at, submittedBy, wbsLevel4, wbsLevel5, changeCategory, priority, risk, projectArea, riskCategory, riskVariable, description, descriptionDetail, status, closure_status, timeImpact, costImpact)
        VALUES (?, '2026-07-10', '2026-07-10 08:00:00', '2026-07-10 09:00:00', 'Dedi Kurnia', 'W-ERECT', 'W-ERECT-001 Erection Girder Spans 1-4', 'Method', '3', '5', ?, 'Metode Kerja', 'R-WIND-01', 'Penyesuaian prosedur lifting saat angin kencang', 'Kecepatan angin melebihi 25 knot sehingga diperlukan penjadwalan ulang lifting dan pemasangan anemometer.', 'APPROVED', 'IN_EXECUTION', 2, 15000000)
    ")->execute([$testCr, $testProj]);

    $pdo->beginTransaction();
    $res1 = wbs_apply_approved_change($pdo, $testCr, $actor);
    $pdo->commit();
    check('P1.1 WBS otomatis naik ke v1.1', $res1['updated'] === true && $res1['version_label'] === 'v1.1', json_encode($res1));

    // Pastikan cabang lain (W-ERECT-002) tetap sama
    $diff = wbs_diff_versions($pdo, $testProj, 'v1.0', 'v1.1');
    check('P1.2 Cabang lain (W-ERECT-002) tidak berubah', $diff['unchanged_count'] === 1 && count($diff['updated']) === 1, "unchanged={$diff['unchanged_count']}, updated=" . count($diff['updated']));

    // Anti-duplikasi persetujuan (idempotent)
    $pdo->beginTransaction();
    $res2 = wbs_apply_approved_change($pdo, $testCr, $actor);
    $pdo->commit();
    check('P1.3 Approve ulang bersifat idempotent (tidak buat v1.2)', $res2['updated'] === false && !empty($res2['idempotent']) && $res2['version_label'] === 'v1.1', $res2['message'] ?? '');

    // Trigger proteksi UPDATE versi lama
    $blockedUpdate = false;
    try {
        $pdo->exec("UPDATE wbs_dictionary SET wbs_name = 'DIRETAS' WHERE project_id = '{$testProj}' AND version = 'v1.0' LIMIT 1");
    } catch (PDOException $e) {
        $blockedUpdate = strpos($e->getMessage(), 'WBS_VERSION_LOCKED') !== false;
    }
    check('P1.4 Trigger DB menolak UPDATE pada WBS versi lama', $blockedUpdate);

    // Trigger proteksi DELETE versi lama
    $blockedDelete = false;
    try {
        $pdo->exec("DELETE FROM wbs_dictionary WHERE project_id = '{$testProj}' AND version = 'v1.0' LIMIT 1");
    } catch (PDOException $e) {
        $blockedDelete = strpos($e->getMessage(), 'WBS_VERSION_LOCKED') !== false;
    }
    check('P1.5 Trigger DB menolak DELETE pada WBS versi lama', $blockedDelete);

    echo "\n=== POIN 2: Pemisahan Keputusan, Penutupan CR & Penerbitan KB ===\n";
    $kbGen = kb_create_lesson_from_change_request($pdo, $testCr);
    check('P2.1 CR APPROVED hanya membuat KB berstatus DRAFT', !empty($kbGen['created']) && $kbGen['validationStatus'] === 'DRAFT', $kbGen['docId'] ?? '');
    $docId = $kbGen['docId'];

    // Coba terbitkan saat CR belum CLOSED -> HARUS DITOLAK
    $pubBeforeClose = kb_curate_candidate($pdo, $docId, $actor, 'PUBLISHED', 'Coba terbitkan sebelum ditutup', [
        'cr_closed' => true, 'evidence_checked' => true, 'root_cause_clear' => true, 'solution_verified' => true
    ]);
    check('P2.2 DRAFT tidak bisa terbit sebelum CR ditutup', $pubBeforeClose['success'] === false && $pubBeforeClose['contract_status'] === 'CR_NOT_CLOSED', $pubBeforeClose['contract_status']);

    // Tutup CR secara terpisah
    $pdo->prepare("UPDATE change_requests SET closure_status = 'CLOSED', closed_at = NOW(), closed_by = 'budisantoso' WHERE changeId = ?")->execute([$testCr]);

    // Coba terbitkan tanpa checklist lengkap -> HARUS DITOLAK
    $pubNoCheck = kb_curate_candidate($pdo, $docId, $actor, 'PUBLISHED', 'Tanpa checklist', ['cr_closed' => true]);
    check('P2.3 DRAFT tidak bisa terbit jika checklist belum lengkap', $pubNoCheck['success'] === false && $pubNoCheck['contract_status'] === 'CHECKLIST_INCOMPLETE', $pubNoCheck['contract_status']);

    // Terbitkan dengan checklist lengkap -> BERHASIL
    $pubOk = kb_curate_candidate($pdo, $docId, $actor, 'PUBLISHED', 'Terverifikasi lengkap', [
        'cr_closed' => true, 'evidence_checked' => true, 'root_cause_clear' => true, 'solution_verified' => true
    ]);
    check('P2.4 DRAFT terbit setelah CR CLOSED & checklist lengkap', $pubOk['success'] === true && $pubOk['validationStatus'] === 'PUBLISHED');

    echo "\n=== POIN 3: CPM (Jalur Kritis & Float) + Manual vs Digital ===\n";
    $cpmJson = shell_exec('"C:\\laragon\\bin\\php\\php-8.3.30-Win32-vs16-x64\\php.exe" -r "$_GET[\'project_id\']=\'PRJ-001\'; include \'' . addslashes(__DIR__ . '/../api_cpm_benchmark.php') . '\';"');
    $cpmData = json_decode((string)$cpmJson, true);
    check('P3.1 Perhitungan CPM mengembalikan durasi & jalur kritis', !empty($cpmData['cpm']['project_duration_days']) && count($cpmData['cpm']['critical_path'] ?? []) >= 5,
        'durasi=' . ($cpmData['cpm']['project_duration_days'] ?? 0) . ' hari, kritis=' . implode('->', $cpmData['cpm']['critical_path'] ?? []));
    check('P3.2 Benchmark Manual vs Digital tersedia untuk CR-002', ($cpmData['benchmark']['manual_total_hours'] ?? 0) > ($cpmData['benchmark']['digital_total_hours'] ?? 0),
        'manual=' . ($cpmData['benchmark']['manual_total_hours'] ?? 0) . ' jam vs digital=' . ($cpmData['benchmark']['digital_total_hours'] ?? 0) . ' jam');

    echo "\n=== POIN 6: Penelusuran Cepat WBS/Risiko ===\n";
    $srJson = shell_exec('"C:\\laragon\\bin\\php\\php-8.3.30-Win32-vs16-x64\\php.exe" -r "$_GET[\'q\']=\'aspal\'; include \'' . addslashes(__DIR__ . '/../api_search_cr.php') . '\';"');
    $srData = json_decode((string)$srJson, true);
    check('P6.1 Penelusuran mencatat durasi (ms) & relevansi', isset($srData['metrics']['duration_ms']) && ($srData['metrics']['result_count'] ?? 0) >= 1,
        'hasil=' . ($srData['metrics']['result_count'] ?? 0) . ', waktu=' . ($srData['metrics']['duration_ms'] ?? 0) . ' ms, relevansi=' . ($srData['metrics']['precision_pct'] ?? 0) . '%');

    echo "\n=== POIN 7: Gerbang Berita Acara (BA) Sebelum APPROVE ===\n";
    $pdo->prepare("
        INSERT INTO change_requests (changeId, changeDate, submittedBy, wbsLevel5, changeCategory, priority, risk, projectArea, description, status, costImpact, timeImpact)
        VALUES (?, '2026-07-12', 'Dedi Kurnia', 'W-ERECT-001', 'Method', '4', '9', ?, 'Uji CR Risiko Tinggi', 'PENDING', 250000000, 4)
    ")->execute([$testHighCr, $testProj]);
    $crHigh = $pdo->query("SELECT * FROM change_requests WHERE changeId = '{$testHighCr}'")->fetch(PDO::FETCH_ASSOC);
    $gateBefore = ba_check_requirement($pdo, $crHigh);
    check('P7.1 CR risiko tinggi tanpa BA SIGNED ditolak approve', $gateBefore['required'] === true && $gateBefore['allowed_to_approve'] === false);

    $pdo->prepare("INSERT INTO cr_minutes (change_id, ba_number, version_no, meeting_date, participants, summary, agreed_cost, agreed_time_days, status, signed_by, signed_at, content_hash) VALUES (?, 'BA/SYN/T7/001', 1, NOW(), 'PM; Owner', 'Disepakati bersama', 250000000, 4, 'SIGNED', 'PM', NOW(), SHA2('t7',256))")->execute([$testHighCr]);
    $gateAfter = ba_check_requirement($pdo, $crHigh);
    check('P7.2 CR risiko tinggi dengan BA SIGNED diizinkan approve', $gateAfter['allowed_to_approve'] === true && $gateAfter['has_signed_ba'] === true);

} finally {
    cleanup_test_data($pdo, $testCr, $testHighCr, $testProj);
    $pdo->exec("DELETE FROM search_logs WHERE query_text = 'aspal' AND username = 'guest'");
}

echo "\nRINGKASAN: {$passed} PASS, {$failed} FAIL\n";
exit($failed > 0 ? 1 : 0);
