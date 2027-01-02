<?php
// ==========================================================================
// WYLCORE — api_km_hub.php
// Poin 5: Mengakomodasi seluruh dimensi Manajemen Pengetahuan (KM) di sisi
// Site Engineer (dan dibaca juga oleh PM / Admin):
//   1. Create / Capture (Eksternalisasi) — catatan lapangan & usulan pelajaran
//   2. Store / Organize                  — terstruktur per WBS, risiko, BIM
//   3. Share (Sosialisasi)               — komentar & tanda "bermanfaat"
//   4. Combine (Kombinasi)               — rekomendasi gabungan repository + KB terbit
//   5. Apply / Reuse (Internalisasi)     — penanda "sudah diterapkan" pada CR
//   6. Evaluate / Update                 — rating kegunaan & usulan revisi
// ==========================================================================
header('Content-Type: application/json');
require_once __DIR__ . '/db_user.php';
require_once __DIR__ . '/auth_guard.php';
require_once __DIR__ . '/wbs_validator.php';

$action = $_GET['action'] ?? $_POST['action'] ?? 'overview';

try {
    if ($action === 'suggestions') {
        $wbs = wbs_extract_code($_GET['wbs'] ?? '');
        $risk = trim($_GET['risk'] ?? '');

        $repo = [];
        if ($wbs !== '' || $risk !== '') {
            $rw = []; $rp = [];
            if ($wbs !== '') { $rw[] = 'wbs_kode = :w'; $rp['w'] = $wbs; }
            if ($risk !== '') { $rw[] = 'risk_kode = :r'; $rp['r'] = $risk; }
            $st = $pdo->prepare("SELECT id, wbs_kode, wbs_nama, risk_kode, risk_nama, insight, saran FROM knowledge_repository WHERE " . implode(' AND ', $rw) . " LIMIT 5");
            $st->execute($rp);
            $repo = $st->fetchAll(PDO::FETCH_ASSOC);
        }

        $lessons = [];
        $lw = ["UPPER(kb.validationStatus) IN ('PUBLISHED','VALIDATED')"];
        $lp = [];
        if ($wbs !== '') { $lw[] = '(kr.wbs_kode = :lw OR kb.description LIKE :lw2)'; $lp['lw'] = $wbs; $lp['lw2'] = '%' . $wbs . '%'; }
        if ($risk !== '') { $lw[] = '(kr.risk_kode = :lr OR kb.riskVariableLink = :lr2)'; $lp['lr'] = $risk; $lp['lr2'] = $risk; }
        $ls = $pdo->prepare("
            SELECT kb.docId, kb.documentName, kb.knowledgeCategory, kb.validationStatus,
                   kb.description, kb.applied_solution, kb.published_at,
                   kr.wbs_kode, kr.risk_kode,
                   (SELECT COUNT(*) FROM km_interactions i WHERE i.doc_id = kb.docId AND i.kind = 'HELPFUL') AS helpful_count,
                   (SELECT COUNT(*) FROM km_interactions i WHERE i.doc_id = kb.docId AND i.kind = 'APPLIED') AS applied_count
            FROM knowledge_base kb
            LEFT JOIN knowledge_repository kr ON kr.id = kb.repository_reference_id
            WHERE " . implode(' AND ', $lw) . "
            ORDER BY kb.published_at DESC, kb.docId DESC
            LIMIT 8
        ");
        $ls->execute($lp);
        $lessons = $ls->fetchAll(PDO::FETCH_ASSOC);

        echo json_encode([
            'status' => 'success',
            'wbs' => $wbs,
            'risk' => $risk,
            'repository' => $repo,
            'validated_lessons' => $lessons
        ]);
        exit;
    }

    if ($action === 'add_contribution') {
        $user = auth_require_role(['Site Engineer', 'Project Manager', 'Admin']);
        $kind = strtoupper(trim($_POST['kind'] ?? 'FIELD_NOTE'));
        if (!in_array($kind, ['FIELD_NOTE', 'LESSON_PROPOSAL', 'REVISION_PROPOSAL'], true)) $kind = 'FIELD_NOTE';
        $title = trim($_POST['title'] ?? '');
        $content = trim($_POST['content'] ?? '');
        $projectId = trim($_POST['project_id'] ?? 'PRJ-001');
        $wbs = wbs_extract_code($_POST['wbs_code'] ?? '');
        $risk = trim($_POST['risk_code'] ?? '');
        $bim = trim($_POST['bim_object_id'] ?? '');
        $relCr = trim($_POST['related_change_id'] ?? '');
        $relDoc = trim($_POST['related_doc_id'] ?? '');

        if ($title === '' || $content === '') {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Judul dan isi catatan wajib diisi.']);
            exit;
        }

        $ins = $pdo->prepare("
            INSERT INTO km_contributions (project_id, user_id, author_name, kind, title, content, wbs_code, risk_code, bim_object_id, related_change_id, related_doc_id, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED')
        ");
        $ins->execute([
            $projectId, $user['id'], $user['full_name'], $kind, $title, $content,
            $wbs ?: null, $risk ?: null, $bim ?: null, $relCr ?: null, $relDoc ?: null
        ]);
        echo json_encode([
            'status' => 'success',
            'id' => (int)$pdo->lastInsertId(),
            'message' => 'Kontribusi pengetahuan berhasil disimpan dan masuk antrean tinjauan kurator.'
        ]);
        exit;
    }

    if ($action === 'add_interaction') {
        $user = auth_require_role(['Site Engineer', 'Project Manager', 'Admin']);
        $docId = trim($_POST['doc_id'] ?? '');
        $kind = strtoupper(trim($_POST['kind'] ?? 'COMMENT'));
        if (!in_array($kind, ['COMMENT', 'HELPFUL', 'APPLIED', 'FEEDBACK'], true)) $kind = 'COMMENT';
        $rating = isset($_POST['rating']) && $_POST['rating'] !== '' ? max(1, min(5, (int)$_POST['rating'])) : null;
        $content = trim($_POST['content'] ?? '');
        $relCr = trim($_POST['related_change_id'] ?? '');

        if ($docId === '') {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Doc ID wajib diisi.']);
            exit;
        }
        if (in_array($kind, ['COMMENT', 'FEEDBACK'], true) && $content === '') {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Isi komentar/umpan balik wajib diisi.']);
            exit;
        }

        // Cegah duplikasi klik HELPFUL dari user yang sama pada dokumen yang sama
        if ($kind === 'HELPFUL') {
            $dup = $pdo->prepare("SELECT id FROM km_interactions WHERE doc_id = ? AND user_id = ? AND kind = 'HELPFUL' LIMIT 1");
            $dup->execute([$docId, $user['id']]);
            if ($dup->fetchColumn()) {
                echo json_encode(['status' => 'success', 'duplicate' => true, 'message' => 'Anda sudah menandai dokumen ini bermanfaat.']);
                exit;
            }
        }

        $ins = $pdo->prepare("
            INSERT INTO km_interactions (doc_id, user_id, author_name, kind, rating, content, related_change_id)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        $ins->execute([$docId, $user['id'], $user['full_name'], $kind, $rating, $content ?: null, $relCr ?: null]);
        echo json_encode(['status' => 'success', 'id' => (int)$pdo->lastInsertId(), 'message' => 'Interaksi pengetahuan tercatat.']);
        exit;
    }

    // Default: overview lengkap seluruh 6 dimensi KM
    $projectId = trim($_GET['project_id'] ?? '');
    $docsSql = "
        SELECT kb.docId, kb.documentName, kb.knowledgeCategory, kb.validationStatus, kb.submittedBy,
               kb.changeDate, kb.published_at, kb.description, kb.applied_solution, kb.changeRequestLink,
               kb.riskVariableLink, kb.project_id,
               kr.wbs_kode, kr.wbs_nama, kr.risk_nama,
               (SELECT COUNT(*) FROM km_interactions i WHERE i.doc_id = kb.docId AND i.kind = 'HELPFUL') AS helpful_count,
               (SELECT COUNT(*) FROM km_interactions i WHERE i.doc_id = kb.docId AND i.kind = 'COMMENT') AS comment_count,
               (SELECT COUNT(*) FROM km_interactions i WHERE i.doc_id = kb.docId AND i.kind = 'APPLIED') AS applied_count,
               (SELECT ROUND(AVG(i.rating),1) FROM km_interactions i WHERE i.doc_id = kb.docId AND i.rating IS NOT NULL) AS avg_rating
        FROM knowledge_base kb
        LEFT JOIN knowledge_repository kr ON kr.id = kb.repository_reference_id
        WHERE UPPER(kb.validationStatus) IN ('PUBLISHED','VALIDATED')
    ";
    $dp = [];
    if ($projectId !== '') {
        $docsSql .= " AND (kb.project_id = :pid OR kb.project_id IS NULL)";
        $dp['pid'] = $projectId;
    }
    $docsSql .= " ORDER BY kb.published_at DESC, kb.docId DESC";
    $ds = $pdo->prepare($docsSql);
    $ds->execute($dp);
    $docs = $ds->fetchAll(PDO::FETCH_ASSOC);

    $contribs = $pdo->query("SELECT * FROM km_contributions ORDER BY id DESC LIMIT 30")->fetchAll(PDO::FETCH_ASSOC);
    $interactions = $pdo->query("SELECT * FROM km_interactions ORDER BY id DESC LIMIT 40")->fetchAll(PDO::FETCH_ASSOC);
    $repoCount = (int)$pdo->query("SELECT COUNT(*) FROM knowledge_repository")->fetchColumn();
    $draftCount = (int)$pdo->query("SELECT COUNT(*) FROM knowledge_base WHERE UPPER(validationStatus) IN ('DRAFT','UNDER_REVIEW')")->fetchColumn();

    echo json_encode([
        'status' => 'success',
        'dimensions' => [
            'create_capture' => count($contribs),
            'store_organize' => count($docs) + $draftCount,
            'share' => count(array_filter($interactions, fn($x) => in_array($x['kind'], ['COMMENT', 'HELPFUL'], true))),
            'combine' => $repoCount,
            'apply_reuse' => count(array_filter($interactions, fn($x) => $x['kind'] === 'APPLIED')),
            'evaluate_update' => count(array_filter($interactions, fn($x) => $x['kind'] === 'FEEDBACK')) + count(array_filter($contribs, fn($x) => $x['kind'] === 'REVISION_PROPOSAL')),
        ],
        'published_docs' => $docs,
        'draft_count' => $draftCount,
        'contributions' => $contribs,
        'interactions' => $interactions,
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}
