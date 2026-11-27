<?php
session_start();
$pdo = new PDO('sqlite:' . __DIR__ . '/../labs.db');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

header('Content-Type: application/json');
$statement = $pdo->query('SELECT * FROM labs');
$labs = $statement->fetchAll(PDO::FETCH_ASSOC);


foreach ($labs as &$lab) {
    $lab['equipment'] = $lab['equipment'] ? explode(',', $lab['equipment']) : [];
    $lab['updated_at'] = date('c', strtotime($lab['updated_at']));
}
unset($lab);

foreach ($labs as &$lab) {
    $lab['is_mine'] = $lab['owner'] === session_id();
}
unset($lab);

echo json_encode($labs);