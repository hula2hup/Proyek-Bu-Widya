<?php
// ==========================================================================
// WYLCORE — api_cr_negotiations.php
// Poin 7: Pencatatan versi negosiasi & Berita Acara (BA)
//         sebagai dasar sah persetujuan Change Request.
// Aturan ambang batas (system_settings):
//   - Risiko >= ba_required_min_risk (8) ATAU biaya >= ba_required_min_cost (100 jt)
//     -> wajib memiliki BA berstatus SIGNED sebelum CR boleh di-APPROVED.
// ==========================================================================
header('Content-Type: application/json');
require_once __DIR__ . '/db_user.php';
require_once __DIR__ . '/auth_guard.php';

function ba_get_thresholds(PDO $pdo): array {
    $out = ['min_risk' => 8, 'min_cost' => 100000000];
    try {
        foreach ($pdo->query("SELECT setting_key, setting_value FROM system_settings WHERE setting_key IN ('ba_required_min_risk','ba_required_min_cost')") as $r) {
            if ($r['setting_key'] === 'ba_required_min_risk') $out['min_risk'] = (float)$r['setting_value'];
            if ($r['setting_key'] === 'ba_required_min_cost') $out['min_cost'] = (float)$r['setting_value'];
        }
    } catch (Throwable $e) {
        // fallback defaults
    }
    return $out;
}

function ba_check_requirement(PDO $pdo, array $cr, ?float $overrideCost = null): array {
    $th = ba_get_thresholds($pdo);
    $risk = (float)($cr['risk'] ?? 0);
    $cost = $overrideCost !== null ? $overrideCost : (float)($cr['costImpact'] ?? 0);
    $required = ($risk >= $th['min_risk'] || $cost >= $th['min_cost']);

    $stmt = $pdo->prepare("SELECT * FROM cr_minutes WHERE change_id = ? AND status = 'SIGNED' ORDER BY version_no DESC, id DESC LIMIT 1");
    $stmt->execute([$cr['changeId']]);
    $signedBa = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;

    return [
        'required' => $required,
        'thresholds' => $th,
        'risk' => $risk,
        'cost' => $cost,
        'has_signed_ba' => $signedBa !== null,
        'signed_ba' => $signedBa,
        'allowed_to_approve' => (!$required || $signedBa !== null),
        'reason' => !$required
            ? 'Risiko & biaya di bawah ambang batas; BA bersifat opsional.'
            : ($signedBa
                ? "Dasar persetujuan sah tersedia: {$signedBa['ba_number']} (v{$signedBa['version_no']})."
                : "Wajib Berita Acara berstatus SIGNED (risiko ≥ {$th['min_risk']} atau biaya ≥ Rp " . number_format($th['min_cost'], 0, ',', '.') . ").")
    ];
}

// Hanya jalankan handler HTTP jika dipanggil langsung sebagai endpoint
if (realpath(__FILE__) === realpath($_SERVER['SCRIPT_FILENAME'] ?? '')) {
    $action = $_GET['action'] ?? $_POST['action'] ?? 'list';
    try {
        if ($action === 'list') {
            $changeId = trim($_GET['changeId'] ?? '');
            if ($changeId === '') {
                // Ringkasan semua CR yang punya negosiasi/BA atau wajib BA
                $th = ba_get_thresholds($pdo);
                $rows = $pdo->query("
                    SELECT cr.changeId, cr.projectArea, cr.description, cr.status, cr.risk, cr.costImpact, cr.timeImpact, cr.ba_number,
                           (SELECT COUNT(*) FROM cr_negotiations n WHERE n.change_id = cr.changeId) AS nego_count,
                           (SELECT COUNT(*) FROM cr_minutes m WHERE m.change_id = cr.changeId) AS ba_count,
                           (SELECT m.status FROM cr_minutes m WHERE m.change_id = cr.changeId ORDER BY (m.status='SIGNED') DESC, m.version_no DESC LIMIT 1) AS latest_ba_status
                    FROM change_requests cr
                    ORDER BY cr.changeId DESC
                ")->fetchAll(PDO::FETCH_ASSOC);
                foreach ($rows as &$r) {
                    $r['ba_required'] = ((float)$r['risk'] >= $th['min_risk'] || (float)$r['costImpact'] >= $th['min_cost']);
                }
                echo json_encode(['status' => 'success', 'thresholds' => $th, 'items' => $rows]);
                exit;
            }

            $crStmt = $pdo->prepare("SELECT * FROM change_requests WHERE changeId = ? LIMIT 1");
            $crStmt->execute([$changeId]);
            $cr = $crStmt->fetch(PDO::FETCH_ASSOC);
            if (!$cr) {
                http_response_code(404);
                echo json_encode(['status' => 'error', 'message' => "CR {$changeId} tidak ditemukan."]);
                exit;
            }
            $nStmt = $pdo->prepare("SELECT * FROM cr_negotiations WHERE change_id = ? ORDER BY round_no ASC");
            $nStmt->execute([$changeId]);
            $mStmt = $pdo->prepare("SELECT * FROM cr_minutes WHERE change_id = ? ORDER BY version_no DESC, id DESC");
            $mStmt->execute([$changeId]);
            echo json_encode([
                'status' => 'success',
                'changeId' => $changeId,
                'gate' => ba_check_requirement($pdo, $cr),
                'negotiations' => $nStmt->fetchAll(PDO::FETCH_ASSOC),
                'minutes' => $mStmt->fetchAll(PDO::FETCH_ASSOC),
            ]);
            exit;
        }

        if ($action === 'add_negotiation') {
            $user = auth_require_role(['Project Manager', 'Admin']);
            $changeId = trim($_POST['change_id'] ?? '');
            $parties = trim($_POST['parties'] ?? '');
            $alt = trim($_POST['proposed_alternative'] ?? '');
            $cost = isset($_POST['cost_proposal']) && $_POST['cost_proposal'] !== '' ? (float)$_POST['cost_proposal'] : null;
            $time = isset($_POST['time_proposal_days']) && $_POST['time_proposal_days'] !== '' ? (int)$_POST['time_proposal_days'] : null;
            $agreement = trim($_POST['agreement'] ?? '');
            $status = strtoupper(trim($_POST['status'] ?? 'PROPOSED'));
            $date = trim($_POST['negotiation_date'] ?? date('Y-m-d H:i:s'));

            if ($changeId === '' || $parties === '' || $alt === '') {
                http_response_code(400);
                echo json_encode(['status' => 'error', 'message' => 'CR, pihak terlibat, dan alternatif wajib diisi.']);
                exit;
            }
            if (!in_array($status, ['PROPOSED', 'COUNTER', 'AGREED', 'REJECTED'], true)) $status = 'PROPOSED';

            $rStmt = $pdo->prepare("SELECT COALESCE(MAX(round_no), 0) + 1 FROM cr_negotiations WHERE change_id = ?");
            $rStmt->execute([$changeId]);
            $roundNo = (int)$rStmt->fetchColumn();
            $verLabel = 'v' . $roundNo;

            $ins = $pdo->prepare("
                INSERT INTO cr_negotiations (change_id, round_no, version_label, negotiation_date, parties, proposed_alternative, cost_proposal, time_proposal_days, agreement, status, recorded_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");
            $ins->execute([$changeId, $roundNo, $verLabel, $date, $parties, $alt, $cost, $time, $agreement ?: null, $status, $user['username']]);
            echo json_encode(['status' => 'success', 'round_no' => $roundNo, 'version_label' => $verLabel, 'message' => "Putaran negosiasi {$verLabel} berhasil dicatat."]);
            exit;
        }

        if ($action === 'save_ba') {
            $user = auth_require_role(['Project Manager', 'Admin']);
            $changeId = trim($_POST['change_id'] ?? '');
            $participants = trim($_POST['participants'] ?? '');
            $summary = trim($_POST['summary'] ?? '');
            $alt = trim($_POST['agreed_alternative'] ?? '');
            $cost = isset($_POST['agreed_cost']) && $_POST['agreed_cost'] !== '' ? (float)$_POST['agreed_cost'] : null;
            $time = isset($_POST['agreed_time_days']) && $_POST['agreed_time_days'] !== '' ? (int)$_POST['agreed_time_days'] : null;
            $location = trim($_POST['location'] ?? 'Direksi Keet Proyek');
            $meetingDate = trim($_POST['meeting_date'] ?? date('Y-m-d H:i:s'));
            $roundRef = isset($_POST['negotiation_round_ref']) && $_POST['negotiation_round_ref'] !== '' ? (int)$_POST['negotiation_round_ref'] : null;

            if ($changeId === '' || $participants === '' || $summary === '') {
                http_response_code(400);
                echo json_encode(['status' => 'error', 'message' => 'CR, peserta, dan ringkasan berita acara wajib diisi.']);
                exit;
            }

            $crStmt = $pdo->prepare("SELECT projectArea FROM change_requests WHERE changeId = ? LIMIT 1");
            $crStmt->execute([$changeId]);
            $proj = $crStmt->fetchColumn() ?: 'PRJ-001';

            $baNumber = trim($_POST['ba_number'] ?? '');
            if ($baNumber === '') {
                $baNumber = "BA/{$proj}/{$changeId}/001";
            }

            $vStmt = $pdo->prepare("SELECT COALESCE(MAX(version_no), 0) + 1 FROM cr_minutes WHERE ba_number = ?");
            $vStmt->execute([$baNumber]);
            $verNo = (int)$vStmt->fetchColumn();

            $ins = $pdo->prepare("
                INSERT INTO cr_minutes (change_id, ba_number, version_no, meeting_date, location, participants, summary, agreed_alternative, agreed_cost, agreed_time_days, negotiation_round_ref, status, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT', ?)
            ");
            $ins->execute([$changeId, $baNumber, $verNo, $meetingDate, $location, $participants, $summary, $alt ?: null, $cost, $time, $roundRef, $user['username']]);
            echo json_encode(['status' => 'success', 'ba_id' => (int)$pdo->lastInsertId(), 'ba_number' => $baNumber, 'version_no' => $verNo, 'message' => "Draft Berita Acara {$baNumber} (v{$verNo}) disimpan."]);
            exit;
        }

        if ($action === 'sign_ba') {
            $user = auth_require_role(['Project Manager', 'Admin']);
            $baId = (int)($_POST['ba_id'] ?? 0);
            $signedBy = trim($_POST['signed_by'] ?? $user['full_name']);
            if ($baId <= 0) {
                http_response_code(400);
                echo json_encode(['status' => 'error', 'message' => 'ID Berita Acara tidak valid.']);
                exit;
            }

            $pdo->beginTransaction();
            $st = $pdo->prepare("SELECT * FROM cr_minutes WHERE id = ? FOR UPDATE");
            $st->execute([$baId]);
            $ba = $st->fetch(PDO::FETCH_ASSOC);
            if (!$ba) {
                $pdo->rollBack();
                http_response_code(404);
                echo json_encode(['status' => 'error', 'message' => 'Berita Acara tidak ditemukan.']);
                exit;
            }

            // Versi BA lama yang sebelumnya SIGNED diberi status SUPERSEDED
            $sup = $pdo->prepare("UPDATE cr_minutes SET status = 'SUPERSEDED' WHERE change_id = ? AND status = 'SIGNED' AND id <> ?");
            $sup->execute([$ba['change_id'], $baId]);

            $hash = hash('sha256', implode('|', [
                $ba['change_id'], $ba['ba_number'], $ba['version_no'],
                $ba['participants'], $ba['summary'], $ba['agreed_cost'], $ba['agreed_time_days'], $signedBy
            ]));
            $now = date('Y-m-d H:i:s');
            $upd = $pdo->prepare("UPDATE cr_minutes SET status = 'SIGNED', signed_by = ?, signed_at = ?, content_hash = ? WHERE id = ?");
            $upd->execute([$signedBy, $now, $hash, $baId]);

            $updCr = $pdo->prepare("UPDATE change_requests SET ba_number = ? WHERE changeId = ?");
            $updCr->execute([$ba['ba_number'], $ba['change_id']]);

            $pdo->commit();
            echo json_encode([
                'status' => 'success',
                'ba_number' => $ba['ba_number'],
                'version_no' => (int)$ba['version_no'],
                'content_hash' => $hash,
                'signed_at' => $now,
                'message' => "Berita Acara {$ba['ba_number']} (v{$ba['version_no']}) resmi DITANDATANGANI dan menjadi dasar persetujuan."
            ]);
            exit;
        }

        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Aksi tidak dikenal.']);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}
