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

$name = trim($_POST['name'] ?? '');
$building = trim($_POST['building'] ?? '');
$capacity = $_POST['capacity'] ?? '';
$accessibleSeats = $_POST['accessible_seats'] ?? '';
$allowedEquipment = ['GPU', 'Printer', 'Mac'];
$equipmentList = array_filter(array_map('trim', explode(',', $_POST['equipment'] ?? '')));

foreach ($equipmentList as $item) {
    if (!in_array($item, $allowedEquipment, true)) {
        http_response_code(422);
        echo json_encode(['error' => "Unknown equipment: $item"]);
        exit;
    }
}

if ($name === '' || $building === '') {
    http_response_code(422);
    echo json_encode(['error' => 'Name and building are required.']);
    exit;
}

if (!ctype_digit((string) $capacity) || (int) $capacity < 1) {
    http_response_code(422);
    echo json_encode(['error' => 'Capacity must be a whole number greater than 0.']);
    exit;
}

$stmt = $pdo->prepare(
    'INSERT INTO labs (name, building, capacity, occupied, accessible_seats, equipment, updated_at, owner)
     VALUES (:name, :building, :capacity, 0, :accessible_seats, :equipment, :updated_at, :owner)'
);
$stmt->execute([
    ':name' => $name,
    ':building' => $building,
    ':capacity' => (int) $capacity,
    ':accessible_seats' => (int) $accessibleSeats,
    ':equipment' => implode(',', $equipmentList),
    ':updated_at' => date('Y-m-d H:i:s'),
    ':owner' => session_id(),
]);

echo json_encode(['ok' => true, 'id' => $pdo->lastInsertId()]);