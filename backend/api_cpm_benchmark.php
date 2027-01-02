<?php
// ==========================================================================
// WYLCORE — api_cpm_benchmark.php
// Poin 3:
//   - Memisahkan DURASI KEPUTUSAN (berkas lengkap -> keputusan sah)
//     dari DAMPAK JADWAL PROYEK (berdasarkan jalur kritis & float).
//   - Menghitung Critical Path Method (CPM) dari tabel schedule_activities.
//   - Perbandingan cara MANUAL vs DIGITAL pada kasus yang sama (CR-002).
// ==========================================================================
header('Content-Type: application/json');
require_once __DIR__ . '/db_user.php';
require_once __DIR__ . '/wbs_validator.php';

$projectId = trim($_GET['project_id'] ?? 'PRJ-001');
$caseId = trim($_GET['case_id'] ?? 'CR-002');

function cpm_compute(array $activities): array {
    $byCode = [];
    $succs = [];
    foreach ($activities as $a) {
        $code = $a['activity_code'];
        $preds = array_values(array_filter(array_map('trim', explode(',', (string)($a['predecessors'] ?? '')))));
        $byCode[$code] = [
            'activity_code' => $code,
            'activity_name' => $a['activity_name'],
            'wbs_prefixes' => array_values(array_filter(array_map('trim', explode(',', (string)$a['wbs_prefixes'])))),
            'duration_days' => (int)$a['duration_days'],
            'predecessors' => $preds,
            'es' => 0, 'ef' => 0, 'ls' => 0, 'lf' => 0,
            'total_float' => 0, 'is_critical' => false,
            'is_sample' => (int)($a['is_sample'] ?? 1) === 1,
        ];
        if (!isset($succs[$code])) $succs[$code] = [];
        foreach ($preds as $p) {
            $succs[$p][] = $code;
        }
    }

    // Topological order
    $order = [];
    $visited = [];
    $visit = function ($code) use (&$visit, &$visited, &$order, $byCode) {
        if (isset($visited[$code]) || !isset($byCode[$code])) return;
        $visited[$code] = true;
        foreach ($byCode[$code]['predecessors'] as $p) $visit($p);
        $order[] = $code;
    };
    foreach (array_keys($byCode) as $c) $visit($c);

    // Forward pass (ES, EF)
    $projectDuration = 0;
    foreach ($order as $c) {
        $es = 0;
        foreach ($byCode[$c]['predecessors'] as $p) {
            if (isset($byCode[$p]) && $byCode[$p]['ef'] > $es) $es = $byCode[$p]['ef'];
        }
        $byCode[$c]['es'] = $es;
        $byCode[$c]['ef'] = $es + $byCode[$c]['duration_days'];
        if ($byCode[$c]['ef'] > $projectDuration) $projectDuration = $byCode[$c]['ef'];
    }

    // Backward pass (LS, LF, Total Float)
    foreach (array_reverse($order) as $c) {
        $lf = $projectDuration;
        if (!empty($succs[$c])) {
            $minLs = null;
            foreach ($succs[$c] as $s) {
                if (isset($byCode[$s])) {
                    $minLs = $minLs === null ? $byCode[$s]['ls'] : min($minLs, $byCode[$s]['ls']);
                }
            }
            if ($minLs !== null) $lf = $minLs;
        }
        $byCode[$c]['lf'] = $lf;
        $byCode[$c]['ls'] = $lf - $byCode[$c]['duration_days'];
        $tf = $byCode[$c]['ls'] - $byCode[$c]['es'];
        $byCode[$c]['total_float'] = $tf;
        $byCode[$c]['is_critical'] = ($tf === 0);
    }

    $criticalPath = [];
    foreach ($order as $c) {
        if ($byCode[$c]['is_critical']) $criticalPath[] = $c;
    }

    return [
        'project_duration_days' => $projectDuration,
        'critical_path' => $criticalPath,
        'activities' => array_values($byCode),
    ];
}

function cpm_match_activity(array $activities, string $wbsCode): ?array {
    $best = null;
    $bestLen = 0;
    foreach ($activities as $a) {
        foreach ($a['wbs_prefixes'] as $pfx) {
            if ($pfx !== '' && strpos($wbsCode, $pfx) === 0 && strlen($pfx) > $bestLen) {
                $best = $a;
                $bestLen = strlen($pfx);
            }
        }
    }
    return $best;
}

try {
    // 1. CPM schedule
    $sStmt = $pdo->prepare("SELECT * FROM schedule_activities WHERE project_id = ? ORDER BY sort_order, activity_code");
    $sStmt->execute([$projectId]);
    $cpm = cpm_compute($sStmt->fetchAll(PDO::FETCH_ASSOC));

    // 2. Pisahkan waktu keputusan vs dampak jadwal untuk tiap CR
    $cStmt = $pdo->prepare("
        SELECT changeId, description, wbsLevel5, status, closure_status, risk,
               changeDate, submitted_at, dossier_complete_at, approvalDate, decision_at,
               timeImpact, costImpact
        FROM change_requests
        WHERE projectArea = ?
        ORDER BY changeId
    ");
    $cStmt->execute([$projectId]);
    $crRows = [];
    $decidedHours = [];

    foreach ($cStmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $wbsCode = wbs_extract_code($r['wbsLevel5'] ?? '');
        $act = cpm_match_activity($cpm['activities'], $wbsCode);

        $completeAt = $r['dossier_complete_at'] ?: $r['submitted_at'];
        $decisionAt = $r['decision_at'];
        $decisionHours = null;
        $decisionDays = null;
        if ($completeAt && $decisionAt) {
            $diffSec = max(0, strtotime($decisionAt) - strtotime($completeAt));
            $decisionHours = round($diffSec / 3600, 1);
            $decisionDays = round($diffSec / 86400, 2);
            $decidedHours[] = $decisionHours;
        }

        $actTimeImpact = $r['timeImpact'] !== null ? (int)$r['timeImpact'] : 0;
        $float = $act ? (int)$act['total_float'] : null;
        $projDelay = ($float !== null) ? max(0, $actTimeImpact - $float) : $actTimeImpact;

        $crRows[] = [
            'changeId' => $r['changeId'],
            'description' => $r['description'],
            'status' => strtoupper((string)$r['status']),
            'wbs_code' => $wbsCode,
            'dossier_complete_at' => $completeAt,
            'decision_at' => $decisionAt,
            'decision_duration_hours' => $decisionHours,
            'decision_duration_days' => $decisionDays,
            'activity_time_impact_days' => $actTimeImpact,
            'mapped_activity' => $act ? ($act['activity_code'] . ' — ' . $act['activity_name']) : 'Belum dipetakan',
            'is_on_critical_path' => $act ? $act['is_critical'] : false,
            'total_float_days' => $float,
            'project_schedule_delay_days' => $projDelay,
        ];
    }

    // 3. Benchmark manual vs digital pada kasus yang sama
    $bStmt = $pdo->prepare("SELECT * FROM process_benchmarks WHERE case_change_id = ? ORDER BY method, step_order");
    $bStmt->execute([$caseId]);
    $manual = [];
    $digital = [];
    $manualTotal = 0;
    $digitalTotal = 0;
    foreach ($bStmt->fetchAll(PDO::FETCH_ASSOC) as $b) {
        $item = [
            'step_order' => (int)$b['step_order'],
            'step_name' => $b['step_name'],
            'elapsed_hours' => (float)$b['elapsed_hours'],
            'elapsed_days' => round(((float)$b['elapsed_hours']) / 24, 2),
            'source_note' => $b['source_note'],
        ];
        if ($b['method'] === 'MANUAL') {
            $manual[] = $item;
            $manualTotal += $item['elapsed_hours'];
        } else {
            $digital[] = $item;
            $digitalTotal += $item['elapsed_hours'];
        }
    }

    $savingHours = round($manualTotal - $digitalTotal, 1);
    $savingPct = $manualTotal > 0 ? round(($savingHours / $manualTotal) * 100, 1) : 0;

    echo json_encode([
        'status' => 'success',
        'project_id' => $projectId,
        'summary' => [
            'avg_decision_hours' => count($decidedHours) ? round(array_sum($decidedHours) / count($decidedHours), 1) : null,
            'avg_decision_days' => count($decidedHours) ? round((array_sum($decidedHours) / count($decidedHours)) / 24, 2) : null,
            'project_duration_days' => $cpm['project_duration_days'],
            'critical_path_count' => count($cpm['critical_path']),
            'is_sample_schedule' => true,
        ],
        'cpm' => $cpm,
        'cr_timing' => $crRows,
        'benchmark' => [
            'case_change_id' => $caseId,
            'manual_steps' => $manual,
            'digital_steps' => $digital,
            'manual_total_hours' => round($manualTotal, 1),
            'manual_total_days' => round($manualTotal / 24, 2),
            'digital_total_hours' => round($digitalTotal, 1),
            'digital_total_days' => round($digitalTotal / 24, 2),
            'saving_hours' => $savingHours,
            'saving_days' => round($savingHours / 24, 2),
            'saving_percent' => $savingPct,
        ]
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}
