process.env.JWT_SECRET = 'test-secret';

const { describe, test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const User = require('../src/models/User');
const Lab = require('../src/models/Lab');

const TEST_DB = process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/seatfinder_test';

let adminToken, aliceToken, bobToken, labId;

async function makeUser(name, email, role) {
  await User.create({
    name,
    email,
    role,
    passwordHash: await bcrypt.hash('Password123!', 4),
  });
  const res = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
  return res.body.token;
}

before(async () => {
  await mongoose.connect(TEST_DB, { serverSelectionTimeoutMS: 10000 });
});

beforeEach(async () => {
  await User.deleteMany({});
  await Lab.deleteMany({});
  adminToken = await makeUser('Admin', 'admin@test.com', 'admin');
  aliceToken = await makeUser('Alice', 'alice@test.com', 'student');
  bobToken = await makeUser('Bob', 'bob@test.com', 'student');

  const created = await request(app)
    .post('/api/labs')
    .set('Authorization', `Bearer ${aliceToken}`)
    .send({ name: 'Lab T-1', building: 'Block T', capacity: 20, accessibleSeats: 1, equipment: ['GPU'] });
  labId = created.body.id;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Normal operations', () => {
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

  test('logged-in user can create a lab and becomes its owner', async () => {
    const res = await request(app)
      .post('/api/labs')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ name: 'Lab T-2', building: 'Block T', capacity: 10 });
    assert.equal(res.status, 201);
    assert.equal(res.body.isMine, true);
  });

  test('occupancy report is saved', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ occupied: 7 });
    assert.equal(res.status, 200);
    assert.equal(res.body.freeSeats, 13);
  });

    test('owner can edit their own lab', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'Lab T-1 renamed' });
    assert.equal(res.status, 200);
    assert.equal(res.body.name, 'Lab T-1 renamed');
  });

  test('owner can delete their own lab', async () => {
    const res = await request(app)
      .delete(`/api/labs/${labId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    assert.equal(res.status, 204);
  });

  test('admin can delete any lab', async () => {
    const res = await request(app)
      .delete(`/api/labs/${labId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(res.status, 204);
  });
});

describe('Validation', () => {
  test('over-capacity occupancy is rejected with 422', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ occupied: 99 });
    assert.equal(res.status, 422);
  });

  test('negative occupancy is rejected with 422', async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}/occupancy`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ occupied: -3 });
    assert.equal(res.status, 422);
  });

  test('creating a lab with capacity 0 is rejected with 422', async () => {
    const res = await request(app)
      .post('/api/labs')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ name: 'Bad', building: 'X', capacity: 0 });
    assert.equal(res.status, 422);
  });

  test('unknown equipment filter returns 400', async () => {
    const res = await request(app).get('/api/labs?equipment=Toaster');
    assert.equal(res.status, 400);
  });

  test('unknown lab id returns 404', async () => {
    const res = await request(app)
      .delete('/api/labs/000000000000000000000000')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(res.status, 404);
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

  test("a student cannot delete another student's lab (403)", async () => {
    const res = await request(app)
      .delete(`/api/labs/${labId}`)
      .set('Authorization', `Bearer ${bobToken}`);
    assert.equal(res.status, 403);
    assert.equal(await Lab.countDocuments(), 1);
  });

    test("a student cannot edit another student's lab (403)", async () => {
    const res = await request(app)
      .patch(`/api/labs/${labId}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ name: 'Hacked name' });
    assert.equal(res.status, 403);

    const check = await request(app).get('/api/labs');
    assert.equal(check.body.labs[0].name, 'Lab T-1');
  });

  test('a garbage token is rejected with 401', async () => {
    const res = await request(app).delete(`/api/labs/${labId}`).set('Authorization', 'Bearer nonsense');
    assert.equal(res.status, 401);
  });

  test('wrong password returns 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@test.com', password: 'wrong' });
    assert.equal(res.status, 401);
  });

  test('registering a duplicate email returns 409', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice 2', email: 'alice@test.com', password: 'Password123!' });
    assert.equal(res.status, 409);
  });

  test('register cannot create an admin', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Eve', email: 'eve@test.com', password: 'Password123!', role: 'admin' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'student');
  });
});