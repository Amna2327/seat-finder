require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Lab = require('./models/Lab');
const OccupancyLog = require('./models/OccupancyLog');

const minutesAgo = (m) => new Date(Date.now() - m * 60 * 1000);

// Demo accounts. Passwords are for local demonstration only.
const users = [
  { key: 'admin', name: 'Demo Admin', email: 'admin@seatfinder.test', password: 'Admin123!', role: 'admin' },
  { key: 'engineerA', name: 'Demo Engineer A', email: 'engineer.a@seatfinder.test', password: 'Engineer123!', role: 'engineer' },
  { key: 'engineerB', name: 'Demo Engineer B', email: 'engineer.b@seatfinder.test', password: 'Engineer123!', role: 'engineer' },
  { key: 'student', name: 'Demo Student', email: 'student@seatfinder.test', password: 'Student123!', role: 'student' },
];

// engineer: which demo engineer is assigned to the lab
const labs = [
  { name: 'Lab B-204', building: 'Block B', capacity: 40, occupied: 32, accessibleSeats: 2, equipment: ['GPU', 'Printer'], occupancyUpdatedAt: minutesAgo(5), engineer: 'engineerA' },
  { name: 'Lab B-210', building: 'Block B', capacity: 30, occupied: 30, accessibleSeats: 1, equipment: ['Printer'], occupancyUpdatedAt: minutesAgo(12), engineer: 'engineerA' },
  { name: 'Lab C-101', building: 'Block C', capacity: 50, occupied: 18, accessibleSeats: 3, equipment: ['GPU', 'Mac'], occupancyUpdatedAt: minutesAgo(45), engineer: 'engineerA' },
  { name: 'Lab C-115', building: 'Block C', capacity: 24, occupied: 10, accessibleSeats: 0, equipment: ['Mac'], occupancyUpdatedAt: minutesAgo(8), engineer: 'engineerB' },
  { name: 'Lab D-302', building: 'Block D', capacity: 36, occupied: 25, accessibleSeats: 2, equipment: ['GPU', 'Printer', 'Mac'], occupancyUpdatedAt: minutesAgo(20), engineer: 'engineerB' },
  { name: 'Lab D-308', building: 'Block D', capacity: 20, occupied: 4, accessibleSeats: 1, equipment: [], occupancyUpdatedAt: minutesAgo(90), engineer: 'engineerB' },
];

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);

  await OccupancyLog.deleteMany({});
  await Lab.deleteMany({});
  await User.deleteMany({});

  const idByKey = {};
  for (const u of users) {
    const created = await User.create({
      name: u.name,
      email: u.email,
      role: u.role,
      passwordHash: await bcrypt.hash(u.password, 10),
    });
    idByKey[u.key] = created._id;
  }

  await Lab.insertMany(
    labs.map(({ engineer, ...lab }) => ({ ...lab, engineer: idByKey[engineer] }))
  );

  console.log(`Seeded ${users.length} users and ${labs.length} labs.`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seeding failed:', err.message);
  process.exit(1);
});