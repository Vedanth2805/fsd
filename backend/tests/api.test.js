const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { createLocalMongoServer } = require('../src/config/mongoMemoryHelper');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_queueless';

const app = require('../src/app');
const User = require('../src/models/User');
const Department = require('../src/models/Department');
const Token = require('../src/models/Token');
const QueueCounter = require('../src/models/QueueCounter');
const { getServiceDate } = require('../src/services/dateService');
const { ROLES, TOKEN_STATUS } = require('../src/utils/constants');

let mongoServer;
let adminToken;
let staffAToken;
let visitor1Token;
let visitor2Token;
let deptA;
let deptB;

test.before(async () => {
  mongoServer = await createLocalMongoServer();
  await mongoose.connect(mongoServer.getUri('queueless_test'));

  // Sync indexes so partial unique indexes are active during tests
  await Promise.all([
    User.syncIndexes(),
    Department.syncIndexes(),
    Token.syncIndexes(),
    QueueCounter.syncIndexes(),
  ]);

  const adminPasswordHash = await User.hashPassword('AdminPass123!');
  await User.create({
    name: 'System Admin',
    email: 'admin@queueless.test',
    passwordHash: adminPasswordHash,
    role: ROLES.ADMIN,
  });

  const adminLogin = await request(app).post('/api/auth/login').send({
    email: 'admin@queueless.test',
    password: 'AdminPass123!',
  });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.body.token;
});

test.after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

test('1. Auth: registration, validation, role injection prevention, and login', async () => {
  // Reject public registration supplying a role
  const roleInjectRes = await request(app).post('/api/auth/register').send({
    name: 'Attacker',
    email: 'attacker@queueless.test',
    password: 'Password123!',
    role: 'ADMIN',
  });
  assert.equal(roleInjectRes.status, 400);

  // Reject invalid email / short password
  const badInputRes = await request(app).post('/api/auth/register').send({
    name: 'A',
    email: 'not-an-email',
    password: '123',
  });
  assert.equal(badInputRes.status, 400);

  // Register Visitor 1
  const v1Res = await request(app).post('/api/auth/register').send({
    name: 'Visitor One',
    email: 'visitor1@queueless.test',
    password: 'Password123!',
  });
  assert.equal(v1Res.status, 201);
  assert.equal(v1Res.body.user.role, ROLES.VISITOR);
  assert.equal(v1Res.body.user.passwordHash, undefined);
  visitor1Token = v1Res.body.token;

  // Register Visitor 2
  const v2Res = await request(app).post('/api/auth/register').send({
    name: 'Visitor Two',
    email: 'visitor2@queueless.test',
    password: 'Password123!',
  });
  assert.equal(v2Res.status, 201);
  visitor2Token = v2Res.body.token;

  // Duplicate email rejected
  const dupRes = await request(app).post('/api/auth/register').send({
    name: 'Visitor One Dup',
    email: 'visitor1@queueless.test',
    password: 'Password123!',
  });
  assert.equal(dupRes.status, 409);

  // Wrong password rejected
  const badLogin = await request(app).post('/api/auth/login').send({
    email: 'visitor1@queueless.test',
    password: 'WrongPassword',
  });
  assert.equal(badLogin.status, 401);

  // Protected /me requires JWT
  const unauthMe = await request(app).get('/api/auth/me');
  assert.equal(unauthMe.status, 401);

  const authMe = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${visitor1Token}`);
  assert.equal(authMe.status, 200);
  assert.equal(authMe.body.user.email, 'visitor1@queueless.test');
});

test('2. Admin: department CRUD, deactivation, and staff creation/assignment', async () => {
  // Visitor cannot create department
  const forbiddenCreate = await request(app)
    .post('/api/departments')
    .set('Authorization', `Bearer ${visitor1Token}`)
    .send({ name: 'Hack Dept', code: 'HACK', defaultServiceMinutes: 5 });
  assert.equal(forbiddenCreate.status, 403);

  // Admin creates Dept A (General Consultation) and Dept B (Billing)
  const createA = await request(app)
    .post('/api/departments')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      name: 'General Consultation',
      code: 'GEN',
      description: 'General outpatient desk',
      counters: ['Counter 1', 'Counter 2'],
      defaultServiceMinutes: 8,
    });
  assert.equal(createA.status, 201);
  deptA = createA.body.department;

  const createB = await request(app)
    .post('/api/departments')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      name: 'Billing Counter',
      code: 'BIL',
      defaultServiceMinutes: 5,
    });
  assert.equal(createB.status, 201);
  deptB = createB.body.department;

  // Admin updates Dept A
  const updateA = await request(app)
    .put(`/api/departments/${deptA._id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ description: 'Primary general consultation queue' });
  assert.equal(updateA.status, 200);
  assert.equal(updateA.body.department.description, 'Primary general consultation queue');

  // Admin deactivates Dept B
  const deactivateB = await request(app)
    .patch(`/api/departments/${deptB._id}/status`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ isActive: false });
  assert.equal(deactivateB.status, 200);
  assert.equal(deactivateB.body.department.isActive, false);

  // Public department list excludes inactive Dept B
  const listPublic = await request(app).get('/api/departments');
  assert.equal(listPublic.status, 200);
  assert.equal(listPublic.body.departments.length, 1);
  assert.equal(listPublic.body.departments[0].code, 'GEN');

  // Admin creates Staff assigned only to Dept A
  const staffRes = await request(app)
    .post('/api/admin/staff')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      name: 'Staff Alpha',
      email: 'staff.alpha@queueless.test',
      password: 'StaffPass123!',
      assignedDepartments: [deptA._id],
    });
  assert.equal(staffRes.status, 201);
  assert.equal(staffRes.body.user.role, ROLES.STAFF);

  const staffLogin = await request(app).post('/api/auth/login').send({
    email: 'staff.alpha@queueless.test',
    password: 'StaffPass123!',
  });
  assert.equal(staffLogin.status, 200);
  staffAToken = staffLogin.body.token;
});

test('3. Visitor tokens: generation, duplicate prevention, concurrency, ownership, cancellation', async () => {
  // Cannot generate token for inactive department
  const inactiveRes = await request(app)
    .post('/api/tokens')
    .set('Authorization', `Bearer ${visitor1Token}`)
    .send({ departmentId: deptB._id });
  assert.equal(inactiveRes.status, 400);

  // Visitor 1 generates GEN-001
  const t1Res = await request(app)
    .post('/api/tokens')
    .set('Authorization', `Bearer ${visitor1Token}`)
    .send({ departmentId: deptA._id });
  assert.equal(t1Res.status, 201);
  assert.equal(t1Res.body.token.tokenNumber, 'GEN-001');
  assert.equal(t1Res.body.waitingAhead, 0);
  assert.equal(t1Res.body.queuePosition, 1);
  assert.equal(t1Res.body.estimateSource, 'DEPARTMENT_DEFAULT');
  assert.equal(t1Res.body.averageServiceMinutes, 8);
  const t1Id = t1Res.body.token._id;

  // Visitor 1 cannot generate duplicate active token for Dept A today
  const dupTokenRes = await request(app)
    .post('/api/tokens')
    .set('Authorization', `Bearer ${visitor1Token}`)
    .send({ departmentId: deptA._id });
  assert.equal(dupTokenRes.status, 409);

  // Visitor 2 cannot view or cancel Visitor 1's token
  const forbiddenView = await request(app)
    .get(`/api/tokens/${t1Id}/status`)
    .set('Authorization', `Bearer ${visitor2Token}`);
  assert.equal(forbiddenView.status, 403);

  const forbiddenCancel = await request(app)
    .patch(`/api/tokens/${t1Id}/cancel`)
    .set('Authorization', `Bearer ${visitor2Token}`);
  assert.equal(forbiddenCancel.status, 403);

  // Concurrent token requests from 3 new visitors allocate distinct sequential numbers
  const concurrentUsers = [];
  for (let i = 3; i <= 5; i++) {
    const reg = await request(app).post('/api/auth/register').send({
      name: `Visitor ${i}`,
      email: `visitor${i}@queueless.test`,
      password: 'Password123!',
    });
    concurrentUsers.push(reg.body.token);
  }

  const concurrentResults = await Promise.all(
    concurrentUsers.map((jwtToken) =>
      request(app)
        .post('/api/tokens')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send({ departmentId: deptA._id })
    )
  );
  assert.ok(concurrentResults.every((r) => r.status === 201));
  const generatedNumbers = concurrentResults.map((r) => r.body.token.tokenNumber).sort();
  assert.deepEqual(generatedNumbers, ['GEN-002', 'GEN-003', 'GEN-004']);

  // Visitor 2 creates GEN-005 then cancels it, then creates GEN-006
  const v2TokenRes = await request(app)
    .post('/api/tokens')
    .set('Authorization', `Bearer ${visitor2Token}`)
    .send({ departmentId: deptA._id });
  assert.equal(v2TokenRes.status, 201);
  assert.equal(v2TokenRes.body.token.tokenNumber, 'GEN-005');

  const cancelRes = await request(app)
    .patch(`/api/tokens/${v2TokenRes.body.token._id}/cancel`)
    .set('Authorization', `Bearer ${visitor2Token}`);
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.token.status, TOKEN_STATUS.CANCELLED);

  const v2RebookRes = await request(app)
    .post('/api/tokens')
    .set('Authorization', `Bearer ${visitor2Token}`)
    .send({ departmentId: deptA._id });
  assert.equal(v2RebookRes.status, 201);
  assert.equal(v2RebookRes.body.token.tokenNumber, 'GEN-006');
});

test('4. Staff queue controls, department scoping, and invalid state transitions', async () => {
  // Staff Alpha cannot access unassigned Dept B
  const unauthDept = await request(app)
    .get(`/api/staff/queue/${deptB._id}`)
    .set('Authorization', `Bearer ${staffAToken}`);
  assert.equal(unauthDept.status, 403);

  // Staff Alpha views Dept A queue
  const queueRes = await request(app)
    .get(`/api/staff/queue/${deptA._id}`)
    .set('Authorization', `Bearer ${staffAToken}`);
  assert.equal(queueRes.status, 200);
  assert.equal(queueRes.body.counts.waiting, 5); // GEN-001,002,003,004,006

  // Call next -> GEN-001 becomes SERVING
  const callRes = await request(app)
    .post(`/api/staff/queue/${deptA._id}/call-next`)
    .set('Authorization', `Bearer ${staffAToken}`);
  assert.equal(callRes.status, 200);
  assert.equal(callRes.body.token.tokenNumber, 'GEN-001');
  assert.equal(callRes.body.token.status, TOKEN_STATUS.SERVING);
  const servingId = callRes.body.token._id;

  // Cannot call next while GEN-001 is still SERVING
  const callBlocked = await request(app)
    .post(`/api/staff/queue/${deptA._id}/call-next`)
    .set('Authorization', `Bearer ${staffAToken}`);
  assert.equal(callBlocked.status, 409);

  // Visitor cannot cancel a SERVING token
  const cancelServing = await request(app)
    .patch(`/api/tokens/${servingId}/cancel`)
    .set('Authorization', `Bearer ${visitor1Token}`);
  assert.equal(cancelServing.status, 400);

  // Mark GEN-001 as SERVED
  const serveRes = await request(app)
    .patch(`/api/staff/tokens/${servingId}/served`)
    .set('Authorization', `Bearer ${staffAToken}`);
  assert.equal(serveRes.status, 200);
  assert.equal(serveRes.body.token.status, TOKEN_STATUS.SERVED);

  // Terminal status cannot transition again
  const reServe = await request(app)
    .patch(`/api/staff/tokens/${servingId}/served`)
    .set('Authorization', `Bearer ${staffAToken}`);
  assert.equal(reServe.status, 400);

  const absentAfterServed = await request(app)
    .patch(`/api/staff/tokens/${servingId}/absent`)
    .set('Authorization', `Bearer ${staffAToken}`);
  assert.equal(absentAfterServed.status, 400);

  // Call next (GEN-002) and mark ABSENT
  const call2 = await request(app)
    .post(`/api/staff/queue/${deptA._id}/call-next`)
    .set('Authorization', `Bearer ${staffAToken}`);
  assert.equal(call2.status, 200);
  assert.equal(call2.body.token.tokenNumber, 'GEN-002');

  const absentRes = await request(app)
    .patch(`/api/staff/tokens/${call2.body.token._id}/absent`)
    .set('Authorization', `Bearer ${staffAToken}`);
  assert.equal(absentRes.status, 200);
  assert.equal(absentRes.body.token.status, TOKEN_STATUS.ABSENT);

  // History includes SERVED, CANCELLED, and ABSENT
  const historyRes = await request(app)
    .get(`/api/staff/history/${deptA._id}`)
    .set('Authorization', `Bearer ${staffAToken}`);
  assert.equal(historyRes.status, 200);
  assert.ok(historyRes.body.history.length >= 3);
});

test('5. Innovation: dynamic waiting-time estimation from recent completed tokens', async () => {
  // Reactivate Dept B and create clean test tokens for deterministic duration math
  await request(app)
    .patch(`/api/departments/${deptB._id}/status`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ isActive: true });

  const serviceDate = getServiceDate();
  const visitor = await User.findOne({ email: 'visitor1@queueless.test' });
  const now = Date.now();

  // Insert 1 older completed token (100 mins) + 10 recent completed tokens:
  // wait: let's test exact spec example first with 3 tokens of 6, 8, 10 minutes
  const durations = [6, 8, 10];
  for (let i = 0; i < durations.length; i++) {
    const mins = durations[i];
    const completedAt = new Date(now - (3 - i) * 60000);
    const calledAt = new Date(completedAt.getTime() - mins * 60000);
    await Token.create({
      tokenNumber: `BIL-${String(i + 1).padStart(3, '0')}`,
      sequenceNumber: i + 1,
      user: visitor._id,
      department: deptB._id,
      serviceDate,
      status: TOKEN_STATUS.SERVED,
      calledAt,
      completedAt,
    });
  }

  // Advance QueueCounter past 3 so new tokens start at 4
  await QueueCounter.findOneAndUpdate(
    { department: deptB._id, serviceDate },
    { $set: { lastSequence: 3 } },
    { upsert: true }
  );

  // Create 5 waiting tokens (sequences 4..8) so the 5th waiting token has 4 ahead
  const waitingIds = [];
  for (let i = 1; i <= 5; i++) {
    const u = await User.findOne({ email: `visitor${i}@queueless.test` });
    const t = await Token.create({
      tokenNumber: `BIL-${String(i + 3).padStart(3, '0')}`,
      sequenceNumber: i + 3,
      user: u._id,
      department: deptB._id,
      serviceDate,
      status: TOKEN_STATUS.WAITING,
    });
    waitingIds.push(t._id);
  }

  // Check 5th waiting token (visitor5): 4 ahead * 8 min average = 32 minutes
  const v5Login = await request(app).post('/api/auth/login').send({
    email: 'visitor5@queueless.test',
    password: 'Password123!',
  });
  const v5Status = await request(app)
    .get(`/api/tokens/${waitingIds[4]}/status`)
    .set('Authorization', `Bearer ${v5Login.body.token}`);
  assert.equal(v5Status.status, 200);
  assert.equal(v5Status.body.waitingAhead, 4);
  assert.equal(v5Status.body.averageServiceMinutes, 8);
  assert.equal(v5Status.body.estimateSource, 'RECENT_AVERAGE');
  assert.equal(v5Status.body.completedSampleCount, 3);
  assert.equal(v5Status.body.estimatedWaitMinutes, 32);

  // Cancel 1st waiting token (visitor1) -> waitingAhead drops to 3, estimate becomes 24
  await request(app)
    .patch(`/api/tokens/${waitingIds[0]}/cancel`)
    .set('Authorization', `Bearer ${visitor1Token}`);

  const v5Updated = await request(app)
    .get(`/api/tokens/${waitingIds[4]}/status`)
    .set('Authorization', `Bearer ${v5Login.body.token}`);
  assert.equal(v5Updated.status, 200);
  assert.equal(v5Updated.body.waitingAhead, 3);
  assert.equal(v5Updated.body.estimatedWaitMinutes, 24);

  // Admin dashboard & token search work
  const adminDash = await request(app)
    .get('/api/admin/dashboard')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminDash.status, 200);
  assert.ok(adminDash.body.summary.totalTokens >= 10);

  const adminTokens = await request(app)
    .get(`/api/admin/tokens?departmentId=${deptB._id}&status=SERVED`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminTokens.status, 200);
  assert.equal(adminTokens.body.count, 3);
});
