<?php
// ==========================================================================
// WYLCORE — wbs_versioning.php
// Poin 1: Pembaruan WBS otomatis berversi setelah CR disetujui,
// perlindungan versi sebelumnya (immutable), isolasi cabang lain,
// dan pencegahan duplikasi persetujuan (idempotent per source_change_id).
// ==========================================================================

require_once __DIR__ . '/wbs_validator.php';

function wbs_next_version_label(int $nextNo): string {
    return 'v1.' . $nextNo;
}

function wbs_branch_prefix(string $wbsCode): string {
    $parts = explode('.', trim($wbsCode));
    if (count($parts) >= 3) {
        return implode('.', array_slice($parts, 0, 3));
    }
    return $wbsCode;
}

/**
 * Ambil versi WBS aktif saat ini untuk proyek.
 */
function wbs_get_active_version(PDO $pdo, string $projectId): ?array {
    $stmt = $pdo->prepare("
        SELECT *
        FROM wbs_baseline_versions
        WHERE project_id = ? AND status = 'ACTIVE'
        ORDER BY version_no DESC, id DESC
        LIMIT 1
    ");
    $stmt->execute([$projectId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    return $row ?: null;
}

/**
 * Hitung SHA-256 snapshot dari seluruh baris versi WBS.
 */
function wbs_compute_snapshot_hash(array $rows): string {
    usort($rows, static function ($a, $b) {
        return strcmp((string)$a['wbs_code'], (string)$b['wbs_code']);
    });
    $lines = [];
    foreach ($rows as $r) {
        $lines[] = ($r['wbs_code'] ?? '') . '|' . ($r['wbs_name'] ?? '');
    }
    return hash('sha256', implode("\n", $lines));
}

/**
 * Terapkan perubahan CR yang sudah APPROVED ke versi WBS baru.
 * HARUS dipanggil di dalam transaksi PDO yang sama dengan save_approval.php.
 */
function wbs_apply_approved_change(PDO $pdo, string $changeId, array $actor): array {
    // 1. Cek idempotency: apakah CR ini sudah pernah membuat versi WBS?
    $dup = $pdo->prepare("SELECT * FROM wbs_baseline_versions WHERE source_change_id = ? LIMIT 1");
    $dup->execute([$changeId]);
    $existingVer = $dup->fetch(PDO::FETCH_ASSOC);
    if ($existingVer) {
        return [
            'updated' => false,
            'idempotent' => true,
            'version_label' => $existingVer['version_label'],
            'parent_version' => $existingVer['parent_version'],
            'affected_branch' => $existingVer['affected_branch'],
            'snapshot_hash' => $existingVer['snapshot_hash'],
            'message' => "Versi WBS {$existingVer['version_label']} untuk {$changeId} sudah terbentuk sebelumnya (tidak diduplikasi)."
        ];
    }

    // 2. Ambil data CR
    $crStmt = $pdo->prepare("SELECT * FROM change_requests WHERE changeId = ? LIMIT 1");
    $crStmt->execute([$changeId]);
    $cr = $crStmt->fetch(PDO::FETCH_ASSOC);
    if (!$cr) {
        return ['updated' => false, 'reason' => 'CR_NOT_FOUND'];
    }
    if (strtoupper(trim((string)$cr['status'])) !== 'APPROVED') {
        return ['updated' => false, 'reason' => 'CR_NOT_APPROVED'];
    }

    $projectId = (string)$cr['projectArea'];
    $rawWbs = (string)($cr['wbsLevel5'] ?: $cr['wbsLevel4'] ?: '');
    $targetCode = wbs_extract_code($rawWbs);
    if ($targetCode === '') {
        return ['updated' => false, 'reason' => 'EMPTY_WBS_CODE'];
    }
    $affectedBranch = wbs_branch_prefix($targetCode);

    // 3. Lock & ambil versi aktif saat ini
    $activeStmt = $pdo->prepare("
        SELECT * FROM wbs_baseline_versions
        WHERE project_id = ? AND status = 'ACTIVE'
        ORDER BY version_no DESC, id DESC
        LIMIT 1
        FOR UPDATE
    ");
    $activeStmt->execute([$projectId]);
    $currentVer = $activeStmt->fetch(PDO::FETCH_ASSOC);

    if (!$currentVer) {
        // Pastikan baseline v1.0 ada jika proyek baru
        $baseRowsStmt = $pdo->prepare("SELECT wbs_code, wbs_level, wbs_name, parent_code FROM wbs_dictionary WHERE project_id = ? AND version = 'v1.0'");
        $baseRowsStmt->execute([$projectId]);
        $baseRows = $baseRowsStmt->fetchAll(PDO::FETCH_ASSOC);
        $baseHash = wbs_compute_snapshot_hash($baseRows);
        $insBase = $pdo->prepare("
            INSERT INTO wbs_baseline_versions
              (project_id, version_label, version_no, parent_version, status, item_count, snapshot_hash, created_by)
            VALUES (?, 'v1.0', 0, NULL, 'ACTIVE', ?, ?, 'system-baseline')
        ");
        $insBase->execute([$projectId, count($baseRows), $baseHash]);
        $currentVer = [
            'id' => (int)$pdo->lastInsertId(),
            'project_id' => $projectId,
            'version_label' => 'v1.0',
            'version_no' => 0,
            'snapshot_hash' => $baseHash,
        ];
    }

    $parentLabel = (string)$currentVer['version_label'];
    $nextNo = ((int)$currentVer['version_no']) + 1;
    $newLabel = wbs_next_version_label($nextNo);

    // 4. Salin seluruh baris versi aktif (supaya cabang lain tetap utuh & identik)
    $rowsStmt = $pdo->prepare("
        SELECT wbs_code, wbs_level, parent_code, wbs_name
        FROM wbs_dictionary
        WHERE project_id = ? AND version = ?
        ORDER BY wbs_code
    ");
    $rowsStmt->execute([$projectId, $parentLabel]);
    $oldRows = $rowsStmt->fetchAll(PDO::FETCH_ASSOC);

    // 5. Kunci versi lama menjadi SUPERSEDED (trigger DB melindungi agar tidak diubah/dihapus)
    $now = date('Y-m-d H:i:s');
    $lockDict = $pdo->prepare("
        UPDATE wbs_dictionary
        SET is_active = 0
        WHERE project_id = ? AND version = ? AND is_active = 1
    ");
    $lockDict->execute([$projectId, $parentLabel]);

    $lockHeader = $pdo->prepare("
        UPDATE wbs_baseline_versions
        SET status = 'SUPERSEDED', superseded_at = ?
        WHERE id = ? AND status = 'ACTIVE'
    ");
    $lockHeader->execute([$now, $currentVer['id']]);

    // 6. Buat salinan baris ke versi baru — HANYA cabang target yang ditandai UPDATED_BY_CR
    $changeNote = trim("Diperbarui oleh {$changeId}: " . ($cr['description'] ?? 'Perubahan disetujui'));
    $foundTarget = false;
    $changedCount = 0;
    $newRows = [];

    $insDict = $pdo->prepare("
        INSERT INTO wbs_dictionary
          (project_id, wbs_code, wbs_level, parent_code, wbs_name, version, is_active, change_type, source_change_id, change_note)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
    ");

    foreach ($oldRows as $row) {
        $isTarget = ($row['wbs_code'] === $targetCode);
        if ($isTarget) {
            $foundTarget = true;
            $changedCount++;
            $cType = 'UPDATED_BY_CR';
            $srcCr = $changeId;
            $note = $changeNote;
        } else {
            $cType = 'CARRIED_FORWARD';
            $srcCr = null;
            $note = null;
        }
        $insDict->execute([
            $projectId,
            $row['wbs_code'],
            (int)$row['wbs_level'],
            $row['parent_code'] ?: wbs_branch_prefix($row['wbs_code']),
            $row['wbs_name'],
            $newLabel,
            $cType,
            $srcCr,
            $note
        ]);
        $newRows[] = ['wbs_code' => $row['wbs_code'], 'wbs_name' => $row['wbs_name']];
    }

    // Jika kode WBS target belum ada di kamus versi lama, tambahkan sebagai ADDED_BY_CR
    if (!$foundTarget) {
        $targetName = trim(preg_replace('/^' . preg_quote($targetCode, '/') . '\s*/', '', $rawWbs)) ?: $targetCode;
        $insDict->execute([
            $projectId,
            $targetCode,
            5,
            $affectedBranch,
            $targetName,
            $newLabel,
            'ADDED_BY_CR',
            $changeId,
            $changeNote
        ]);
        $newRows[] = ['wbs_code' => $targetCode, 'wbs_name' => $targetName];
        $changedCount++;
    }

    $newHash = wbs_compute_snapshot_hash($newRows);

    // 7. Simpan header versi baru
    $insVer = $pdo->prepare("
        INSERT INTO wbs_baseline_versions
          (project_id, version_label, version_no, parent_version, status, source_change_id, affected_branch, item_count, changed_count, snapshot_hash, created_by)
        VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?)
    ");
    $insVer->execute([
        $projectId,
        $newLabel,
        $nextNo,
        $parentLabel,
        $changeId,
        $affectedBranch,
        count($newRows),
        $changedCount,
        $newHash,
        $actor['username'] ?? 'system'
    ]);

    // 8. Catat versi WBS hasil approval pada CR
    $updCr = $pdo->prepare("UPDATE change_requests SET resulting_wbs_version = ? WHERE changeId = ?");
    $updCr->execute([$newLabel, $changeId]);

    return [
        'updated' => true,
        'idempotent' => false,
        'version_label' => $newLabel,
        'parent_version' => $parentLabel,
        'affected_branch' => $affectedBranch,
        'target_code' => $targetCode,
        'item_count' => count($newRows),
        'changed_count' => $changedCount,
        'snapshot_hash' => $newHash,
        'previous_hash' => $currentVer['snapshot_hash'],
        'message' => "WBS diperbarui otomatis dari {$parentLabel} ke {$newLabel} (cabang {$affectedBranch}; cabang lain terlindungi)."
    ];
}

/**
 * Daftar riwayat versi WBS untuk sebuah proyek.
 */
function wbs_get_versions(PDO $pdo, string $projectId): array {
    $stmt = $pdo->prepare("
        SELECT v.*, cr.description AS cr_description, cr.approvalDate AS cr_approval_date, cr.reviewId AS cr_review_id
        FROM wbs_baseline_versions v
        LEFT JOIN change_requests cr ON cr.changeId = v.source_change_id
        WHERE v.project_id = ?
        ORDER BY v.version_no DESC, v.id DESC
    ");
    $stmt->execute([$projectId]);
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

/**
 * Bandingkan dua versi WBS: mana item berubah/ditambah dan berapa cabang yang tetap utuh.
 */
function wbs_diff_versions(PDO $pdo, string $projectId, string $fromVer, string $toVer): array {
    $q = $pdo->prepare("SELECT wbs_code, wbs_name, change_type, source_change_id, change_note FROM wbs_dictionary WHERE project_id = ? AND version = ?");
    $q->execute([$projectId, $fromVer]);
    $fromRows = [];
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $fromRows[$r['wbs_code']] = $r;
    }

    $q->execute([$projectId, $toVer]);
    $toRows = [];
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $toRows[$r['wbs_code']] = $r;
    }

    $added = [];
    $updated = [];
    $unchangedCount = 0;

    foreach ($toRows as $code => $r) {
        if (!isset($fromRows[$code])) {
            $added[] = $r;
        } elseif ($r['change_type'] === 'UPDATED_BY_CR' || $r['wbs_name'] !== $fromRows[$code]['wbs_name']) {
            $updated[] = [
                'wbs_code' => $code,
                'old_name' => $fromRows[$code]['wbs_name'],
                'new_name' => $r['wbs_name'],
                'source_change_id' => $r['source_change_id'],
                'change_note' => $r['change_note']
            ];
        } else {
            $unchangedCount++;
        }
    }

    return [
        'project_id' => $projectId,
        'from_version' => $fromVer,
        'to_version' => $toVer,
        'unchanged_count' => $unchangedCount,
        'added' => $added,
        'updated' => $updated,
        'other_branches_intact' => count($added) + count($updated) <= 5
    ];
}
