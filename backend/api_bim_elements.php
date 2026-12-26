<?php
// File: api_bim_elements.php
// API baca untuk BIM Viewer: elemen model + Change Request + WBS + Knowledge per proyek.
//   ?action=models                         daftar model yang boleh dibuka user
//   ?project_id=PRJ-001                    semua elemen proyek
//   ?project_id=PRJ-001&bim_object_id=...  satu elemen

session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require_once __DIR__ . '/db_user.php';
require_once __DIR__ . '/auth_guard.php';

function bim_reply(array $body, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function bim_fail(string $message, int $code): void
{
    bim_reply(['status' => 'error', 'message' => $message], $code);
}

function bim_rows(PDO $pdo, string $sql, array $params = []): array
{
    $stmt = $pdo->prepare($sql);
    $stmt->execute(array_values($params));
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

function bim_marks(array $values): string
{
    return implode(',', array_fill(0, count($values), '?'));
}

/** "7.2.6.3 Pemasangan ..." menjadi "7.2.6.3" */
function bim_wbs_code(?string $value): string
{
    return explode(' ', trim((string) $value), 2)[0];
}

function bim_wbs_name(?string $value): string
{
    return trim(explode(' ', trim((string) $value), 2)[1] ?? '');
}

function bim_cr_status(?string $value): string
{
    $status = strtoupper(trim((string) $value));
    return in_array($status, ['PENDING', 'APPROVED', 'REJECTED'], true) ? $status : 'PENDING';
}

function bim_object_status(array $changeRequests): string
{
    $result = 'Normal';
    foreach ($changeRequests as $cr) {
        if ($cr['status'] === 'PENDING') {
            if ($cr['risk'] >= 8) {
                return 'Clash';
            }
            $result = 'Affected';
        } elseif ($cr['status'] === 'APPROVED' && $result === 'Normal') {
            $result = 'Change';
        }
    }
    return $result;
}

function bim_model(array $row): array
{
    return [
        'model_id' => (int) $row['model_id'],
        'project_id' => $row['project_id'],
        'project_name' => $row['project_name'],
        'model_key' => $row['model_key'],
        'model_name' => $row['model_name'],
        'id_prefix' => $row['id_prefix'],
        'camera_pos' => json_decode((string) $row['camera_pos_json'], true),
        'camera_target' => json_decode((string) $row['camera_target_json'], true),
    ];
}

$currentUser = auth_require_role(['Admin', 'Project Manager', 'Site Engineer']);
$userId = $currentUser['id'];
$role = $currentUser['role'];

try {
    // Proyek yang boleh dibuka. null = semua (Admin).
    $allowed = null;
    if ($role !== 'Admin') {
        $allowed = array_column(bim_rows(
            $pdo,
            'SELECT DISTINCT project_id FROM project_assignments WHERE user_id = ? AND role_assigned = ?',
            [$userId, $role]
        ), 'project_id');
    }

    $modelSql = 'SELECT m.*, p.project_name FROM bim_models m JOIN projects p ON p.project_id = m.project_id WHERE m.is_active = 1';

    if (($_GET['action'] ?? '') === 'models') {
        $models = [];
        if ($allowed === null) {
            $models = bim_rows($pdo, $modelSql . ' ORDER BY m.project_id');
        } elseif ($allowed) {
            $models = bim_rows($pdo, $modelSql . ' AND m.project_id IN (' . bim_marks($allowed) . ') ORDER BY m.project_id', $allowed);
        }
        bim_reply(['status' => 'success', 'role' => $role, 'data' => array_map('bim_model', $models)]);
    }

    $projectId = trim((string) ($_GET['project_id'] ?? ''));
    $objectId = trim((string) ($_GET['bim_object_id'] ?? ''));
    if ($projectId === '') {
        bim_fail('project_id wajib diisi.', 400);
    }
    if ($allowed !== null && !in_array($projectId, $allowed, true)) {
        bim_fail('Anda tidak ter-assign ke proyek ini.', 403);
    }

    $model = bim_rows($pdo, $modelSql . ' AND m.project_id = ? ORDER BY m.model_id LIMIT 1', [$projectId])[0] ?? null;
    if (!$model) {
        bim_fail('Proyek ini belum punya model 3D.', 404);
    }

    $elementRows = bim_rows(
        $pdo,
        'SELECT * FROM bim_elements WHERE model_id = ? AND is_active = 1 ORDER BY sort_order, bim_object_id',
        [$model['model_id']]
    );
    $crRows = bim_rows(
        $pdo,
        'SELECT changeId, changeDate, submittedBy, wbsLevel4, wbsLevel5, wbsLevel6, priority, risk, bimObjectId,
                riskCategory, riskVariable, riskDescription, description, status, timeImpact, costImpact,
                associatedKnowledge, approvalDate, approvalNotes
         FROM change_requests WHERE projectArea = ? ORDER BY changeDate DESC, changeId DESC',
        [$projectId]
    );

    // submittedBy menyimpan nama, bukan user_id, jadi cocokkan dengan nama akun yang login.
    $me = bim_rows($pdo, 'SELECT full_name, username FROM users WHERE id = ?', [$userId])[0] ?? [];
    $myNames = array_filter(array_map('trim', array_values($me)));

    // Knowledge Base yang tertaut ke CR
    $kbByCr = [];
    $kbByDoc = [];
    $crIds = array_column($crRows, 'changeId');
    $docIds = array_values(array_filter(array_map('trim', array_map('strval', array_column($crRows, 'associatedKnowledge')))));
    if ($crIds) {
        $where = 'kb.changeRequestLink IN (' . bim_marks($crIds) . ')';
        if ($docIds) {
            $where .= ' OR kb.docId IN (' . bim_marks($docIds) . ')';
        }
        $kbRows = bim_rows(
            $pdo,
            "SELECT kb.docId, kb.documentName, kb.validationStatus, kb.knowledgeCategory, kb.changeRequestLink,
                    kb.actual_impact, kb.applied_solution, kr.wbs_kode, kr.wbs_nama, kr.risk_kode, kr.risk_nama, kr.insight, kr.saran
             FROM knowledge_base kb LEFT JOIN knowledge_repository kr ON kr.id = kb.repository_reference_id
             WHERE $where ORDER BY kb.docId",
            array_merge($crIds, $docIds)
        );
        foreach ($kbRows as $kb) {
            $entry = ['source' => 'knowledge_base'] + $kb;
            unset($entry['changeRequestLink']);
            $kbByCr[$kb['changeRequestLink']][] = $entry;
            $kbByDoc[$kb['docId']] = $entry;
        }
    }

    // Referensi dari knowledge_repository untuk pasangan WBS level 5 + variabel risiko
    $repo = [];
    $wbsCodes = array_values(array_unique(array_filter(array_map('bim_wbs_code', array_column($crRows, 'wbsLevel5')))));
    $riskCodes = array_values(array_unique(array_filter(array_map('trim', array_map('strval', array_column($crRows, 'riskVariable'))))));
    if ($wbsCodes && $riskCodes) {
        $repoRows = bim_rows(
            $pdo,
            'SELECT wbs_kode, wbs_nama, risk_kode, risk_nama, insight, saran FROM knowledge_repository
             WHERE wbs_kode IN (' . bim_marks($wbsCodes) . ') AND risk_kode IN (' . bim_marks($riskCodes) . ') ORDER BY id',
            array_merge($wbsCodes, $riskCodes)
        );
        foreach ($repoRows as $row) {
            $key = trim($row['wbs_kode']) . '|' . trim($row['risk_kode']);
            $repo[$key] = $repo[$key] ?? [
                'source' => 'knowledge_repository', 'docId' => null, 'documentName' => null,
                'validationStatus' => 'REFERENCE', 'knowledgeCategory' => null,
                'actual_impact' => null, 'applied_solution' => null,
            ] + $row;
        }
    }

    $known = array_flip(array_column($elementRows, 'bim_object_id'));
    $crByObject = [];
    $summary = ['total_elements' => count($elementRows), 'total_cr' => count($crRows), 'pending_cr' => 0, 'approved_cr' => 0, 'affected_objects' => 0, 'unlinked_cr' => 0];
    foreach ($crRows as $cr) {
        $cr['status'] = bim_cr_status($cr['status']);
        $cr['risk'] = (int) $cr['risk'];
        $summary['pending_cr'] += $cr['status'] === 'PENDING' ? 1 : 0;
        $summary['approved_cr'] += $cr['status'] === 'APPROVED' ? 1 : 0;
        $target = trim((string) $cr['bimObjectId']);
        if (isset($known[$target])) {
            $crByObject[$target][] = $cr;
        } else {
            $summary['unlinked_cr']++;
        }
    }

    $elements = [];
    foreach ($elementRows as $element) {
        $id = $element['bim_object_id'];
        $list = $crByObject[$id] ?? [];
        $status = bim_object_status($list);
        $summary['affected_objects'] += $status === 'Normal' ? 0 : 1;
        if ($objectId !== '' && $objectId !== $id) {
            continue;
        }

        // WBS mengikuti CR terbaru yang masih aktif; kalau tidak ada, pakai default elemen.
        $wbs = [
            'kode' => $element['default_wbs_kode'], 'nama' => $element['default_wbs_nama'],
            'wbsLevel4' => null, 'wbsLevel5' => null, 'wbsLevel6' => null,
            'source' => $element['default_wbs_kode'] ? 'default' : null,
        ];
        foreach ($list as $cr) {
            if ($cr['status'] !== 'REJECTED' && trim((string) $cr['wbsLevel5']) !== '') {
                $wbs = [
                    'kode' => bim_wbs_code($cr['wbsLevel5']), 'nama' => bim_wbs_name($cr['wbsLevel5']),
                    'wbsLevel4' => $cr['wbsLevel4'], 'wbsLevel5' => $cr['wbsLevel5'], 'wbsLevel6' => $cr['wbsLevel6'],
                    'source' => 'change_request',
                ];
                break;
            }
        }

        $changeRequests = [];
        $knowledge = [];
        foreach ($list as $cr) {
            $isMine = false;
            foreach ($myNames as $name) {
                $isMine = $isMine || strcasecmp($name, trim((string) $cr['submittedBy'])) === 0;
            }
            $changeRequests[] = [
                'changeId' => $cr['changeId'],
                'changeDate' => $cr['changeDate'],
                'status' => $cr['status'],
                'priority' => (int) $cr['priority'],
                'risk' => $cr['risk'],
                'riskVariable' => $cr['riskVariable'],
                'riskCategory' => $cr['riskCategory'],
                'riskDescription' => $cr['riskDescription'],
                'description' => $cr['description'],
                'wbsLevel4' => $cr['wbsLevel4'],
                'wbsLevel5' => $cr['wbsLevel5'],
                'wbsLevel6' => $cr['wbsLevel6'],
                'submittedBy' => $cr['submittedBy'],
                'isMine' => $isMine,
                'costImpact' => (float) $cr['costImpact'],
                'timeImpact' => (int) $cr['timeImpact'],
                'approvalDate' => $cr['approvalDate'],
                'approvalNotes' => $cr['approvalNotes'],
                'associatedKnowledge' => $cr['associatedKnowledge'],
            ];

            $found = $kbByCr[$cr['changeId']] ?? [];
            $doc = trim((string) $cr['associatedKnowledge']);
            if ($doc !== '' && isset($kbByDoc[$doc])) {
                $found[] = $kbByDoc[$doc];
            }
            if (!$found) {
                $key = bim_wbs_code($cr['wbsLevel5']) . '|' . trim((string) $cr['riskVariable']);
                $found = isset($repo[$key]) ? [$repo[$key]] : [];
            }
            foreach ($found as $entry) {
                $knowledge[$entry['docId'] ?? $entry['wbs_kode'] . '|' . $entry['risk_kode']] = $entry;
            }
        }

        $elements[$id] = [
            'bimObjectId' => $id,
            'elementName' => $element['element_name'],
            'category' => $element['category'],
            'parentGroup' => $element['parent_group'],
            'description' => $element['description'],
            'computedStatus' => $status,
            'defaultWbs' => $element['default_wbs_kode'],
            'wbs' => $wbs,
            'changeRequests' => $changeRequests,
            'knowledge' => array_values($knowledge),
        ];
    }

    if ($objectId !== '' && !$elements) {
        bim_fail('Elemen tidak ditemukan pada proyek ini.', 404);
    }

    bim_reply([
        'status' => 'success',
        'project_id' => $projectId,
        'model' => bim_model($model),
        'role' => $role,
        'summary' => $summary,
        'elements' => $elements ?: new stdClass(),
    ]);
} catch (Throwable $e) {
    error_log('api_bim_elements: ' . $e->getMessage());
    bim_fail('Data BIM gagal dimuat dari database.', 500);
}
