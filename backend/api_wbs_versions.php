<?php
// ==========================================================================
// WYLCORE — api_wbs_versions.php
// Endpoint riwayat & perbandingan versi WBS (Poin 1)
// ==========================================================================
header('Content-Type: application/json');
require_once __DIR__ . '/db_user.php';
require_once __DIR__ . '/auth_guard.php';
require_once __DIR__ . '/wbs_versioning.php';

$action = $_GET['action'] ?? 'list';
$projectId = trim($_GET['project_id'] ?? 'PRJ-001');

try {
    if ($action === 'diff') {
        $fromVer = trim($_GET['from'] ?? 'v1.0');
        $toVer = trim($_GET['to'] ?? '');
        if ($toVer === '') {
            $active = wbs_get_active_version($pdo, $projectId);
            $toVer = $active['version_label'] ?? 'v1.0';
        }
        echo json_encode([
            'status' => 'success',
            'data' => wbs_diff_versions($pdo, $projectId, $fromVer, $toVer)
        ]);
        exit;
    }

    if ($action === 'items') {
        $ver = trim($_GET['version'] ?? 'v1.0');
        $stmt = $pdo->prepare("
            SELECT wbs_code, wbs_level, parent_code, wbs_name, version, is_active, change_type, source_change_id, change_note
            FROM wbs_dictionary
            WHERE project_id = ? AND version = ?
            ORDER BY wbs_code
        ");
        $stmt->execute([$projectId, $ver]);
        echo json_encode([
            'status' => 'success',
            'project_id' => $projectId,
            'version' => $ver,
            'items' => $stmt->fetchAll(PDO::FETCH_ASSOC)
        ]);
        exit;
    }

    // Default: list versions
    $versions = wbs_get_versions($pdo, $projectId);
    echo json_encode([
        'status' => 'success',
        'project_id' => $projectId,
        'active_version' => $versions[0]['version_label'] ?? 'v1.0',
        'versions' => $versions
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}
