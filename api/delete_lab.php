<?php
session_start();
$pdo = new PDO('sqlite:' . __DIR__ . '/../labs.db');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

header('Content-Type: application/json');
$sentToken = $_POST['csrf_token'] ?? '';
$storedToken = $_SESSION['csrf_token'] ?? '';

if ($storedToken === '' || !hash_equals($storedToken, $sentToken)) {
    http_response_code(403);
    echo json_encode(['error' => 'Invalid or missing security token. Refresh the page and try again.']);
    exit;
}
$labId = $_POST['lab_id'] ?? null;
$stmt = $pdo->prepare('SELECT owner FROM labs WHERE id = :id');
$stmt->execute([':id' => $labId]);
$lab = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$lab) {
    http_response_code(404);
    echo json_encode(['error' => 'Lab not found.']);
    exit;
}

if ($lab['owner'] !== session_id()) {
    http_response_code(403);
    echo json_encode(['error' => 'You can only delete labs you created.']);
    exit;
}

$stmt = $pdo->prepare('DELETE FROM labs WHERE id = :id');
$stmt->execute([':id' => $labId]);

echo json_encode(['ok' => true]);