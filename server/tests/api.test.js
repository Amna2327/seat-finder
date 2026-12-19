process.env.JWT_SECRET = 'test-secret';

const { describe, test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const User = require('../src/models/User');
const Lab = require('../src/models/Lab');
const OccupancyLog = require('../src/models/OccupancyLog');

const TEST_DB = process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/seatfinder_test';
const PASSWORD = 'Password123!';

let adminToken, engineerToken, otherEngineerToken, studentToken;
let labId, engineerId, studentId;

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function makeUser(name, email, role) {
  await User.create({
    name,
    email,
    role,
    passwordHash: await bcrypt.hash(PASSWORD, 4),
  });
  const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  return res.body.token;
}

before(async () => {
  await mongoose.connect(TEST_DB, { serverSelectionTimeoutMS: 10000 });
});

beforeEach(async () => {
  await OccupancyLog.deleteMany({});
  await Lab.deleteMany({});
  await User.deleteMany({});

  adminToken = await makeUser('Admin', 'admin@test.com', 'admin');
  engineerToken = await makeUser('Eve Engineer', 'eve@test.com', 'engineer');
  otherEngineerToken = await makeUser('Omar Engineer', 'omar@test.com', 'engineer');
  studentToken = await makeUser('Alice', 'alice@test.com', 'student');

  engineerId = String((await User.findOne({ email: 'eve@test.com' }))._id);
  studentId = String((await User.findOne({ email: 'alice@test.com' }))._id);

  const created = await request(app)
    .post('/api/labs')
    .set(auth(adminToken))
    .send({ name: 'Lab T-1', building: 'Block T', capacity: 20, accessibleSeats: 1, equipment: ['GPU'] });
  labId = created.body.id;

  await request(app)
    .put(`/api/labs/${labId}/engineer`)
    .set(auth(adminToken))
    .send({ engineerId });
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Public viewing', () => {
  test('anyone can list labs and gets a summary', async () => {
    const res = await request(app).get('/api/labs');
    assert.equal(res.status, 200);
    assert.equal(res.body.labs.length, 1);
    assert.equal(res.body.summary.totalFreeSeats, 20);
  });

  test('equipment filter works', async () => {
    const hit = await request(app).get('/api/labs?equipment=GPU');
    const miss = await request(app).get('/api/labs?equipment=Mac');
    assert.equal(hit.body.labs.length, 1);
    assert.equal(miss.body.labs.length, 0);
  });

  test('fresh filter hides labs whose occupancy data is old', async () => {
    await Lab.updateOne({ _id: labId }, { occupancyUpdatedAt: new Date(Date.now() - 60 * 60 * 1000) });
    const res = await request(app).get('/api/labs?fresh=true');
    assert.equal(res.body.labs.length, 0);
  });

  test('the lab shows its assigned engineer by name', async () => {
    const res = await request(app).get('/api/labs');
    assert.equal(res.body.labs[0].engineer.name, 'Eve Engineer');
  });
});

describe('Admin manages labs', () => {
  test('admin can create a lab', async () => {
    const res = await request(app)
      .post('/api/labs')
      .set(auth(adminToken))
      .send({ name: 'Lab T-2', building: 'Block T', capacity: 10 });
    assert.equal(res.status, 201);
    assert.equal(res.body.name, 'Lab T-2');
  });

  test('admin can edit lab details', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}`)
      .set(auth(adminToken))
      .send({ name: 'Lab T-1 renamed' });
    assert.equal(res.status, 200);
    assert.equal(res.body.name, 'Lab T-1 renamed');
  });

  test('admin can assign a lab engineer', async () => {
    const res = await request(app)
      .put(`/api/labs/${labId}/engineer`)
      .set(auth(adminToken))
      .send({ engineerId });
    assert.equal(res.status, 200);
    assert.equal(res.body.engineer.name, 'Eve Engineer');
  });

  test('admin can unassign a lab engineer', async () => {
    const res = await request(app)
      .put(`/api/labs/${labId}/engineer`)
      .set(auth(adminToken))
      .send({ engineerId: null });
    assert.equal(res.status, 200);
    assert.equal(res.body.engineer, null);
  });

  test('admin can delete a lab and its occupancy history', async () => {
    await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set(auth(engineerToken))
      .send({ occupied: 5 });

    const res = await request(app).delete(`/api/labs/${labId}`).set(auth(adminToken));
    assert.equal(res.status, 204);
    assert.equal(await OccupancyLog.countDocuments(), 0);
  });
});

describe('Lab engineer reports occupancy', () => {
  test('assigned engineer can report occupancy and it is logged', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set(auth(engineerToken))
      .send({ occupied: 7 });
    assert.equal(res.status, 200);
    assert.equal(res.body.freeSeats, 13);
    assert.equal(await OccupancyLog.countDocuments(), 1);
  });

  test('assigned engineer can view the history of their lab', async () => {
    await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set(auth(engineerToken))
      .send({ occupied: 7 });

    const res = await request(app).get(`/api/labs/${labId}/history`).set(auth(engineerToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.logs.length, 1);
    assert.equal(res.body.logs[0].newOccupied, 7);
  });
});

describe('Validation', () => {
  test('over-capacity occupancy is rejected with 422', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set(auth(engineerToken))
      .send({ occupied: 99 });
    assert.equal(res.status, 422);
  });

  test('negative occupancy is rejected with 422', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set(auth(engineerToken))
      .send({ occupied: -3 });
    assert.equal(res.status, 422);
  });

  test('creating a lab with capacity 0 is rejected with 422', async () => {
    const res = await request(app)
      .post('/api/labs')
      .set(auth(adminToken))
      .send({ name: 'Bad', building: 'X', capacity: 0 });
    assert.equal(res.status, 422);
  });

  test('accessible seats above capacity are rejected with 422', async () => {
    const res = await request(app)
      .post('/api/labs')
      .set(auth(adminToken))
      .send({ name: 'Bad', building: 'X', capacity: 5, accessibleSeats: 9 });
    assert.equal(res.status, 422);
  });

  test('unknown equipment filter returns 400', async () => {
    const res = await request(app).get('/api/labs?equipment=Toaster');
    assert.equal(res.status, 400);
  });

  test('unknown lab id returns 404', async () => {
    const res = await request(app)
      .delete('/api/labs/000000000000000000000000')
      .set(auth(adminToken));
    assert.equal(res.status, 404);
  });

  test('assigning a student as lab engineer is rejected with 422', async () => {
    const res = await request(app)
      .put(`/api/labs/${labId}/engineer`)
      .set(auth(adminToken))
      .send({ engineerId: studentId });
    assert.equal(res.status, 422);
  });

  test('assigning an invalid id as lab engineer is rejected with 422', async () => {
    const res = await request(app)
      .put(`/api/labs/${labId}/engineer`)
      .set(auth(adminToken))
      .send({ engineerId: 'nonsense' });
    assert.equal(res.status, 422);
  });
});

describe('Role rules', () => {
  test('an engineer not assigned to the lab cannot report occupancy (403)', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set(auth(otherEngineerToken))
      .send({ occupied: 3 });
    assert.equal(res.status, 403);
  });

  test('admin cannot override occupancy (403)', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set(auth(adminToken))
      .send({ occupied: 3 });
    assert.equal(res.status, 403);
  });

  test('a student cannot report occupancy (403)', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set(auth(studentToken))
      .send({ occupied: 3 });
    assert.equal(res.status, 403);
  });

  test('an engineer cannot create a lab (403)', async () => {
    const res = await request(app)
      .post('/api/labs')
      .set(auth(engineerToken))
      .send({ name: 'X', building: 'Y', capacity: 5 });
    assert.equal(res.status, 403);
  });

  test('a student cannot create a lab (403)', async () => {
    const res = await request(app)
      .post('/api/labs')
      .set(auth(studentToken))
      .send({ name: 'X', building: 'Y', capacity: 5 });
    assert.equal(res.status, 403);
  });

  test('a student cannot edit a lab (403) and the name is unchanged', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}`)
      .set(auth(studentToken))
      .send({ name: 'Hacked name' });
    assert.equal(res.status, 403);

    const check = await request(app).get('/api/labs');
    assert.equal(check.body.labs[0].name, 'Lab T-1');
  });

  test('an engineer cannot delete a lab (403)', async () => {
    const res = await request(app).delete(`/api/labs/${labId}`).set(auth(engineerToken));
    assert.equal(res.status, 403);
    assert.equal(await Lab.countDocuments(), 1);
  });

  test('a student cannot delete a lab (403) and the lab still exists', async () => {
    const res = await request(app).delete(`/api/labs/${labId}`).set(auth(studentToken));
    assert.equal(res.status, 403);
    assert.equal(await Lab.countDocuments(), 1);
  });

  test('an engineer not assigned to the lab cannot view its history (403)', async () => {
    const res = await request(app)
      .get(`/api/labs/${labId}/history`)
      .set(auth(otherEngineerToken));
    assert.equal(res.status, 403);
  });

  test('a student cannot view occupancy history (403)', async () => {
    const res = await request(app).get(`/api/labs/${labId}/history`).set(auth(studentToken));
    assert.equal(res.status, 403);
  });
});

describe('Unauthorized operations', () => {
  test('creating a lab without a token returns 401', async () => {
    const res = await request(app).post('/api/labs').send({ name: 'X', building: 'Y', capacity: 5 });
    assert.equal(res.status, 401);
  });

  test('reporting occupancy without a token returns 401', async () => {
    const res = await request(app).patch(`/api/labs/${labId}/occupancy`).send({ occupied: 1 });
    assert.equal(res.status, 401);
  });

  test('deleting without a token returns 401', async () => {
    const res = await request(app).delete(`/api/labs/${labId}`);
    assert.equal(res.status, 401);
  });

  test('a garbage token is rejected with 401', async () => {
    const res = await request(app).delete(`/api/labs/${labId}`).set(auth('nonsense'));
    assert.equal(res.status, 401);
  });

  test('wrong password returns 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@test.com', password: 'wrong' });
    assert.equal(res.status, 401);
  });
});

describe('Account management', () => {
  test('admin can create a lab engineer account', async () => {
    const res = await request(app)
      .post('/api/users')
      .set(auth(adminToken))
      .send({ name: 'New Engineer', email: 'new.eng@test.com', password: PASSWORD, role: 'engineer' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'engineer');
  });

  test('admin can create a student account', async () => {
    const res = await request(app)
      .post('/api/users')
      .set(auth(adminToken))
      .send({ name: 'New Student', email: 'new.student@test.com', password: PASSWORD, role: 'student' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'student');
  });

  test('admin cannot create another admin account (422)', async () => {
    const res = await request(app)
      .post('/api/users')
      .set(auth(adminToken))
      .send({ name: 'Second Admin', email: 'admin2@test.com', password: PASSWORD, role: 'admin' });
    assert.equal(res.status, 422);
  });

  test('a student cannot create accounts (403)', async () => {
    const res = await request(app)
      .post('/api/users')
      .set(auth(studentToken))
      .send({ name: 'Sneaky', email: 'sneaky@test.com', password: PASSWORD, role: 'student' });
    assert.equal(res.status, 403);
  });

  test('creating an account with a duplicate email returns 409', async () => {
    const res = await request(app)
      .post('/api/users')
      .set(auth(adminToken))
      .send({ name: 'Alice 2', email: 'alice@test.com', password: PASSWORD, role: 'student' });
    assert.equal(res.status, 409);
  });

  test('public sign-up is removed (register returns 404)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Eve', email: 'eve2@test.com', password: PASSWORD });
    assert.equal(res.status, 404);
  });
});

describe('Lab engineer updates resources', () => {
  beforeEach(async () => {
    const ResourceLog = require('../src/models/ResourceLog');
    await ResourceLog.deleteMany({});
  });

  test('assigned engineer can update equipment and capacity, and it is logged', async () => {
    const ResourceLog = require('../src/models/ResourceLog');
    const res = await request(app)
      .patch(`/api/labs/${labId}/resources`)
      .set(auth(engineerToken))
      .send({ capacity: 25, equipment: ['GPU', 'Printer'] });
    assert.equal(res.status, 200);
    assert.equal(res.body.capacity, 25);
    assert.deepEqual(res.body.equipment, ['GPU', 'Printer']);
    assert.equal(await ResourceLog.countDocuments(), 1);
  });

  test('saving with no real change creates no log entry', async () => {
    const ResourceLog = require('../src/models/ResourceLog');
    const res = await request(app)
      .patch(`/api/labs/${labId}/resources`)
      .set(auth(engineerToken))
      .send({ capacity: 20, accessibleSeats: 1, equipment: ['GPU'] });
    assert.equal(res.status, 200);
    assert.equal(await ResourceLog.countDocuments(), 0);
  });

  test('capacity below the current occupancy is rejected with 422', async () => {
    await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set(auth(engineerToken))
      .send({ occupied: 7 });

    const res = await request(app)
      .patch(`/api/labs/${labId}/resources`)
      .set(auth(engineerToken))
      .send({ capacity: 5 });
    assert.equal(res.status, 422);
  });

  test('accessible seats above capacity are rejected with 422', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/resources`)
      .set(auth(engineerToken))
      .send({ accessibleSeats: 50 });
    assert.equal(res.status, 422);
  });

  test('unknown equipment is rejected with 422', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/resources`)
      .set(auth(engineerToken))
      .send({ equipment: ['Toaster'] });
    assert.equal(res.status, 422);
  });

  test('an engineer not assigned to the lab cannot update its resources (403)', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/resources`)
      .set(auth(otherEngineerToken))
      .send({ capacity: 30 });
    assert.equal(res.status, 403);
  });

  test('admin cannot update lab resources (403)', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/resources`)
      .set(auth(adminToken))
      .send({ capacity: 30 });
    assert.equal(res.status, 403);
  });

  test('a student cannot update lab resources (403)', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/resources`)
      .set(auth(studentToken))
      .send({ capacity: 30 });
    assert.equal(res.status, 403);
  });

  test('assigned engineer can view resource history', async () => {
    await request(app)
      .patch(`/api/labs/${labId}/resources`)
      .set(auth(engineerToken))
      .send({ equipment: ['Mac'] });

    const res = await request(app)
      .get(`/api/labs/${labId}/resource-history`)
      .set(auth(engineerToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.logs.length, 1);
    assert.deepEqual(res.body.logs[0].changes.equipment.to, ['Mac']);
  });

  test('a student cannot view resource history (403)', async () => {
    const res = await request(app)
      .get(`/api/labs/${labId}/resource-history`)
      .set(auth(studentToken));
    assert.equal(res.status, 403);
  });
});

describe('Lab names are unique', () => {
  test('creating a lab with an existing name returns 409', async () => {
    const res = await request(app)
      .post('/api/labs')
      .set(auth(adminToken))
      .send({ name: 'Lab T-1', building: 'Block Z', capacity: 10 });
    assert.equal(res.status, 409);
  });

  test('a name differing only in capitals is also refused', async () => {
    const res = await request(app)
      .post('/api/labs')
      .set(auth(adminToken))
      .send({ name: 'lab t-1', building: 'Block Z', capacity: 10 });
    assert.equal(res.status, 409);
  });
});