<?php
$pdo = new PDO('sqlite:labs.db');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

$pdo->exec('CREATE TABLE IF NOT EXISTS labs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    building TEXT NOT NULL,
    capacity INTEGER NOT NULL,
    occupied INTEGER NOT NULL,
    accessible_seats INTEGER NOT NULL,
    equipment TEXT,
    updated_at TEXT,
    owner TEXT
)');

// Add the seed data only if the table is empty
$count = $pdo->query('SELECT COUNT(*) FROM labs')->fetchColumn();
echo $count;
if ($count == 0) {

    $labs = [
        [
            'name' => 'Lab B-204',
            'building' => 'Block B',
            'capacity' => 40,
            'occupied' => 32,
            'accessible_seats' => 2,
            'equipment' => ['GPU', 'Printer'],
            'updated_at' => date('Y-m-d H:i:s', strtotime('-5 minutes')),
        ],
        [
            'name' => 'Lab B-210',
            'building' => 'Block B',
            'capacity' => 30,
            'occupied' => 30,
            'accessible_seats' => 1,
            'equipment' => ['Printer'],
            'updated_at' => date('Y-m-d H:i:s', strtotime('-12 minutes')),
        ],
        [
            'name' => 'Lab C-101',
            'building' => 'Block C',
            'capacity' => 50,
            'occupied' => 18,
            'accessible_seats' => 3,
            'equipment' => ['GPU', 'Mac'],
            'updated_at' => date('Y-m-d H:i:s', strtotime('-45 minutes')),
        ],
        [
            'name' => 'Lab C-115',
            'building' => 'Block C',
            'capacity' => 24,
            'occupied' => 10,
            'accessible_seats' => 0,
            'equipment' => ['Mac'],
            'updated_at' => date('Y-m-d H:i:s', strtotime('-8 minutes')),
        ],
        [
            'name' => 'Lab D-302',
            'building' => 'Block D',
            'capacity' => 36,
            'occupied' => 25,
            'accessible_seats' => 2,
            'equipment' => ['GPU', 'Printer', 'Mac'],
            'updated_at' => date('Y-m-d H:i:s', strtotime('-20 minutes')),
        ],
        [
            'name' => 'Lab D-308',
            'building' => 'Block D',
            'capacity' => 20,
            'occupied' => 4,
            'accessible_seats' => 1,
            'equipment' => [],
            'updated_at' => date('Y-m-d H:i:s', strtotime('-90 minutes')),
        ],
    ];

    $statement = $pdo->prepare(
        'INSERT INTO labs (name, building, capacity, occupied, accessible_seats, equipment, updated_at, owner)
         VALUES (:name, :building, :capacity, :occupied, :accessible_seats, :equipment, :updated_at, :owner)'
    );

    foreach ($labs as $lab) {
        $statement->execute([
            ':name' => $lab['name'],
            ':building' => $lab['building'],
            ':capacity' => $lab['capacity'],
            ':occupied' => $lab['occupied'],
            ':accessible_seats' => $lab['accessible_seats'],
            ':equipment' => implode(',', $lab['equipment']),
            ':updated_at' => $lab['updated_at'],
            ':owner' => 'seed',
        ]);
    }
}