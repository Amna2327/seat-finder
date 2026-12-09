require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Lab = require('./models/Lab');

const minutesAgo = (m) => new Date(Date.now() - m * 60 * 1000);

const labs = [
  { name: 'Lab B-204', building: 'Block B', capacity: 40, occupied: 32, accessibleSeats: 2, equipment: ['GPU', 'Printer'], occupancyUpdatedAt: minutesAgo(5) },
  { name: 'Lab B-210', building: 'Block B', capacity: 30, occupied: 30, accessibleSeats: 1, equipment: ['Printer'], occupancyUpdatedAt: minutesAgo(12) },
  { name: 'Lab C-101', building: 'Block C', capacity: 50, occupied: 18, accessibleSeats: 3, equipment: ['GPU', 'Mac'], occupancyUpdatedAt: minutesAgo(45) },
  { name: 'Lab C-115', building: 'Block C', capacity: 24, occupied: 10, accessibleSeats: 0, equipment: ['Mac'], occupancyUpdatedAt: minutesAgo(8) },
  { name: 'Lab D-302', building: 'Block D', capacity: 36, occupied: 25, accessibleSeats: 2, equipment: ['GPU', 'Printer', 'Mac'], occupancyUpdatedAt: minutesAgo(20) },
  { name: 'Lab D-308', building: 'Block D', capacity: 20, occupied: 4, accessibleSeats: 1, equipment: [], occupancyUpdatedAt: minutesAgo(90) },
];

const users = [
  { name: 'Demo Admin', email: 'admin@seatfinder.test', password: 'Admin123!', role: 'admin' },
  { name: 'Demo Student', email: 'student@seatfinder.test', password: 'Student123!', role: 'student' },
];

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);

  await Lab.deleteMany({});
  await User.deleteMany({});

  for (const u of users) {
    await User.create({
      name: u.name,
      email: u.email,
      role: u.role,
      passwordHash: await bcrypt.hash(u.password, 10),
    });
  }
  await Lab.insertMany(labs);

  console.log(`Seeded ${users.length} users and ${labs.length} labs.`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seeding failed:', err.message);
  process.exit(1);
});