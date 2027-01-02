<?php
// ==========================================================================
// WYLCORE — api_search_cr.php
// Poin 6: Penelusuran cepat CR, WBS, dan risiko dengan penyaringan konteks,
//         pengukuran waktu pencarian (ms), skor relevansi (%), dan log.
// ==========================================================================
header('Content-Type: application/json');
require_once __DIR__ . '/db_user.php';
require_once __DIR__ . '/auth_guard.php';

$action = $_GET['action'] ?? 'search';

try {
    if ($action === 'stats') {
        $agg = $pdo->query("
            SELECT COUNT(*) AS total_searches,
                   ROUND(AVG(duration_ms), 2) AS avg_ms,
                   ROUND(AVG(CASE WHEN result_count > 0 THEN relevant_count / result_count * 100 ELSE 100 END), 1) AS avg_precision_pct,
                   ROUND(AVG(top_score), 1) AS avg_top_score
            FROM search_logs
        ")->fetch(PDO::FETCH_ASSOC);

        $recent = $pdo->query("
            SELECT id, username, query_text, filters, result_count, relevant_count, top_score, duration_ms, created_at
            FROM search_logs
            ORDER BY id DESC
            LIMIT 8
        ")->fetchAll(PDO::FETCH_ASSOC);

        echo json_encode([
            'status' => 'success',
            'stats' => $agg,
            'comparison' => [
                'manual_estimate_minutes' => 18,
                'digital_avg_ms' => (float)($agg['avg_ms'] ?? 0),
                'note' => 'Waktu manual merujuk perkiraan penelusuran folder berkas/spreadsheet WBS, risiko, dan arsip CR secara terpisah.'
            ],
            'recent' => $recent
        ]);
        exit;
    }

    $t0 = microtime(true);

    $q        = trim($_GET['q'] ?? '');
    $project  = trim($_GET['project_id'] ?? '');
    $category = trim($_GET['category'] ?? '');
    $status   = strtoupper(trim($_GET['status'] ?? ''));
    $riskCode = trim($_GET['risk_code'] ?? '');
    $wbsPfx   = trim($_GET['wbs_prefix'] ?? '');
    $riskTier = strtolower(trim($_GET['risk_tier'] ?? '')); // low|medium|high
    $dateFrom = trim($_GET['date_from'] ?? '');
    $dateTo   = trim($_GET['date_to'] ?? '');

    $where = ['1=1'];
    $params = [];

    if ($project !== '') { $where[] = 'cr.projectArea = :project'; $params['project'] = $project; }
    if ($category !== '') { $where[] = 'cr.changeCategory = :category'; $params['category'] = $category; }
    if ($status !== '' && in_array($status, ['PENDING', 'APPROVED', 'REJECTED'], true)) {
        $where[] = 'UPPER(cr.status) = :status';
        $params['status'] = $status;
    }
    if ($riskCode !== '') { $where[] = 'cr.riskVariable = :riskCode'; $params['riskCode'] = $riskCode; }
    if ($wbsPfx !== '') { $where[] = '(cr.wbsLevel5 LIKE :wbs1 OR cr.wbsLevel4 LIKE :wbs2)'; $params['wbs1'] = $wbsPfx . '%'; $params['wbs2'] = $wbsPfx . '%'; }
    if ($riskTier === 'low') { $where[] = 'CAST(cr.risk AS DECIMAL) <= 4'; }
    elseif ($riskTier === 'medium') { $where[] = 'CAST(cr.risk AS DECIMAL) BETWEEN 5 AND 7'; }
    elseif ($riskTier === 'high') { $where[] = 'CAST(cr.risk AS DECIMAL) >= 8'; }
    if ($dateFrom !== '') { $where[] = 'cr.changeDate >= :dateFrom'; $params['dateFrom'] = $dateFrom; }
    if ($dateTo !== '') { $where[] = 'cr.changeDate <= :dateTo'; $params['dateTo'] = $dateTo; }

    $sql = "
        SELECT cr.changeId, cr.projectArea, cr.changeDate, cr.submittedBy, cr.wbsLevel4, cr.wbsLevel5,
               cr.changeCategory, cr.priority, cr.risk, cr.riskCategory, cr.riskVariable, cr.bimObjectId,
               cr.description, cr.descriptionDetail, cr.status, cr.closure_status, cr.timeImpact, cr.costImpact,
               cr.associatedKnowledge, cr.ba_number,
               kr.risk_nama, kr.saran
        FROM change_requests cr
        LEFT JOIN knowledge_repository kr
          ON kr.wbs_kode = SUBSTRING_INDEX(TRIM(cr.wbsLevel5), ' ', 1)
         AND kr.risk_kode = cr.riskVariable
        WHERE " . implode(' AND ', $where) . "
        GROUP BY cr.changeId
        ORDER BY cr.changeDate DESC, cr.changeId DESC
    ";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $candidates = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Hitung skor relevansi (0–100) berdasarkan kecocokan kata kunci + konteks
    $tokens = array_values(array_filter(preg_split('/[\s,]+/', strtolower($q))));
    $results = [];
    $relevantCount = 0;

    foreach ($candidates as $r) {
        $score = 0;
        $reasons = [];

        if (!empty($tokens)) {
            $haystack = strtolower(implode(' ', [
                $r['changeId'], $r['description'], $r['descriptionDetail'],
                $r['wbsLevel4'], $r['wbsLevel5'], $r['riskVariable'],
                $r['risk_nama'] ?? '', $r['riskCategory'], $r['bimObjectId'],
                $r['submittedBy'], $r['changeCategory']
            ]));
            $matched = 0;
            foreach ($tokens as $tok) {
                if (strpos($haystack, $tok) !== false) {
                    $matched++;
                    if (stripos((string)$r['wbsLevel5'], $tok) !== false) { $score += 25; $reasons[] = 'WBS cocok'; }
                    elseif (stripos((string)$r['riskVariable'] . ' ' . ($r['risk_nama'] ?? ''), $tok) !== false) { $score += 25; $reasons[] = 'Risiko cocok'; }
                    elseif (stripos((string)$r['changeId'], $tok) !== false || stripos((string)$r['bimObjectId'], $tok) !== false) { $score += 30; $reasons[] = 'ID/BIM cocok'; }
                    else { $score += 18; $reasons[] = 'Uraian cocok'; }
                }
            }
            if ($matched === 0) {
                continue; // tidak cocok kata kunci
            }
            if ($matched === count($tokens)) {
                $score += 35;
                $reasons[] = 'Semua kata kunci cocok';
            }
        } else {
            // Tanpa kata kunci, skor berdasar filter konteks yang aktif
            $score = 60;
            $reasons[] = 'Filter konteks aktif';
        }

        if ($wbsPfx !== '') { $score += 15; $reasons[] = 'Prefix WBS'; }
        if ($riskCode !== '') { $score += 15; $reasons[] = 'Kode Risiko'; }
        if ($category !== '') { $score += 10; $reasons[] = 'Kategori'; }
        if ($status !== '') { $score += 5; }
        if ((float)$r['risk'] >= 8) { $score += 5; $reasons[] = 'Prioritas risiko tinggi'; }
        $score = min(100, $score);

        if ($score >= 45) $relevantCount++;

        $r['relevance_score'] = $score;
        $r['match_reasons'] = array_values(array_unique($reasons));
        $results[] = $r;
    }

    usort($results, static function ($a, $b) {
        return $b['relevance_score'] <=> $a['relevance_score'];
    });

    // Referensi repositori WBS-Risiko yang cocok (membantu telaah cepat)
    $repoMatches = [];
    if ($q !== '' || $wbsPfx !== '' || $riskCode !== '') {
        $rw = [];
        $rp = [];
        if ($q !== '') {
            $rw[] = '(wbs_kode LIKE :rq1 OR wbs_nama LIKE :rq2 OR risk_kode LIKE :rq3 OR risk_nama LIKE :rq4)';
            $like = '%' . $q . '%';
            $rp['rq1'] = $like; $rp['rq2'] = $like; $rp['rq3'] = $like; $rp['rq4'] = $like;
        }
        if ($wbsPfx !== '') { $rw[] = 'wbs_kode LIKE :rw'; $rp['rw'] = $wbsPfx . '%'; }
        if ($riskCode !== '') { $rw[] = 'risk_kode = :rr'; $rp['rr'] = $riskCode; }
        $rStmt = $pdo->prepare("
            SELECT id, wbs_kode, wbs_nama, risk_kode, risk_nama, risk_kategori, insight, saran
            FROM knowledge_repository
            WHERE " . implode(' AND ', $rw) . "
            LIMIT 8
        ");
        $rStmt->execute($rp);
        $repoMatches = $rStmt->fetchAll(PDO::FETCH_ASSOC);
    }

    $durationMs = round((microtime(true) - $t0) * 1000, 2);
    $resultCount = count($results);
    $topScore = $resultCount > 0 ? $results[0]['relevance_score'] : null;
    $precisionPct = $resultCount > 0 ? round(($relevantCount / $resultCount) * 100, 1) : 100.0;

    // Catat ke search_logs
    $user = auth_get_user();
    $filtersJson = json_encode(array_filter([
        'project_id' => $project,
        'category' => $category,
        'status' => $status,
        'risk_code' => $riskCode,
        'wbs_prefix' => $wbsPfx,
        'risk_tier' => $riskTier,
        'date_from' => $dateFrom,
        'date_to' => $dateTo,
    ]), JSON_UNESCAPED_UNICODE);
    $log = $pdo->prepare("
        INSERT INTO search_logs (user_id, username, query_text, filters, result_count, relevant_count, top_score, duration_ms)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $log->execute([
        $user['id'] ?? null,
        $user['username'] ?? 'guest',
        $q ?: null,
        $filtersJson,
        $resultCount,
        $relevantCount,
        $topScore,
        $durationMs
    ]);

    echo json_encode([
        'status' => 'success',
        'metrics' => [
            'duration_ms' => $durationMs,
            'result_count' => $resultCount,
            'relevant_count' => $relevantCount,
            'precision_pct' => $precisionPct,
            'top_score' => $topScore,
            'repo_match_count' => count($repoMatches),
        ],
        'results' => $results,
        'repository_matches' => $repoMatches,
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}
