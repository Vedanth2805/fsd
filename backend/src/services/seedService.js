const User = require('../models/User');
const Department = require('../models/Department');
const Token = require('../models/Token');
const QueueCounter = require('../models/QueueCounter');
const { getServiceDate } = require('./dateService');
const { ROLES, TOKEN_STATUS } = require('../utils/constants');

/**
 * Seeds sample departments, users (Admin, Staff, Visitors), and sample tokens.
 * Refuses to use fallback demo passwords when NODE_ENV === 'production'.
 */
async function seedDemoData() {
  if (
    process.env.NODE_ENV === 'production' &&
    (!process.env.SEED_ADMIN_PASSWORD || !process.env.SEED_DEMO_PASSWORD)
  ) {
    throw new Error('In production, SEED_ADMIN_PASSWORD and SEED_DEMO_PASSWORD must be provided.');
  }

  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';
  const demoPassword = process.env.SEED_DEMO_PASSWORD || 'Demo@123';

  await Promise.all([
    Token.deleteMany({}),
    QueueCounter.deleteMany({}),
    User.deleteMany({}),
    Department.deleteMany({}),
  ]);

  const departments = await Department.insertMany([
    {
      name: 'General Consultation',
      code: 'GEN',
      description: 'Primary consultation desk for general inquiries and outpatient check-ins.',
      counters: ['Counter 1', 'Counter 2'],
      defaultServiceMinutes: 8,
      isActive: true,
    },
    {
      name: 'Billing & Accounts',
      code: 'BIL',
      description: 'Fee payments, receipts, invoice verification and clearance.',
      counters: ['Counter 1'],
      defaultServiceMinutes: 5,
      isActive: true,
    },
    {
      name: 'Diagnostic Laboratory',
      code: 'LAB',
      description: 'Sample collection, test registration and lab report pickup.',
      counters: ['Lab Desk A'],
      defaultServiceMinutes: 10,
      isActive: true,
    },
    {
      name: 'Student Section',
      code: 'STU',
      description: 'Student ID cards, enrollment verification and academic forms.',
      counters: ['Window 1', 'Window 2'],
      defaultServiceMinutes: 6,
      isActive: true,
    },
    {
      name: 'Certificate Counter',
      code: 'CER',
      description: 'Bonafide certificates, transcripts and official document attestation.',
      counters: ['Counter 3'],
      defaultServiceMinutes: 7,
      isActive: true,
    },
  ]);

  const [genDept, bilDept, labDept, stuDept] = departments;

  const [adminHash, demoHash] = await Promise.all([
    User.hashPassword(adminPassword),
    User.hashPassword(demoPassword),
  ]);

  const users = await User.insertMany([
    {
      name: 'Dr. Priya Nair (Admin)',
      email: 'admin@queueless.local',
      passwordHash: adminHash,
      role: ROLES.ADMIN,
      assignedDepartments: [],
      isActive: true,
    },
    {
      name: 'Rohan Sharma (Staff)',
      email: 'staff.gen@queueless.local',
      passwordHash: demoHash,
      role: ROLES.STAFF,
      assignedDepartments: [genDept._id, bilDept._id],
      isActive: true,
    },
    {
      name: 'Meera Iyer (Staff)',
      email: 'staff.lab@queueless.local',
      passwordHash: demoHash,
      role: ROLES.STAFF,
      assignedDepartments: [labDept._id, stuDept._id],
      isActive: true,
    },
    {
      name: 'Aarav Patel',
      email: 'visitor@queueless.local',
      passwordHash: demoHash,
      role: ROLES.VISITOR,
      assignedDepartments: [],
      isActive: true,
    },
    {
      name: 'Sneha Verma',
      email: 'sneha@queueless.local',
      passwordHash: demoHash,
      role: ROLES.VISITOR,
      assignedDepartments: [],
      isActive: true,
    },
    {
      name: 'Kabir Menon',
      email: 'kabir@queueless.local',
      passwordHash: demoHash,
      role: ROLES.VISITOR,
      assignedDepartments: [],
      isActive: true,
    },
  ]);

  const staffGen = users[1];
  const visitor1 = users[3];
  const visitor2 = users[4];
  const visitor3 = users[5];
  const serviceDate = getServiceDate();
  const now = Date.now();

  await Token.insertMany([
    {
      tokenNumber: 'GEN-001',
      sequenceNumber: 1,
      user: visitor1._id,
      department: genDept._id,
      serviceDate,
      status: TOKEN_STATUS.SERVED,
      isActive: false,
      calledAt: new Date(now - 35 * 60000),
      completedAt: new Date(now - 29 * 60000),
      lastActionBy: staffGen._id,
    },
    {
      tokenNumber: 'GEN-002',
      sequenceNumber: 2,
      user: visitor2._id,
      department: genDept._id,
      serviceDate,
      status: TOKEN_STATUS.SERVED,
      isActive: false,
      calledAt: new Date(now - 28 * 60000),
      completedAt: new Date(now - 20 * 60000),
      lastActionBy: staffGen._id,
    },
    {
      tokenNumber: 'GEN-003',
      sequenceNumber: 3,
      user: visitor3._id,
      department: genDept._id,
      serviceDate,
      status: TOKEN_STATUS.SERVED,
      isActive: false,
      calledAt: new Date(now - 19 * 60000),
      completedAt: new Date(now - 9 * 60000),
      lastActionBy: staffGen._id,
    },
    {
      tokenNumber: 'GEN-004',
      sequenceNumber: 4,
      user: visitor2._id,
      department: genDept._id,
      serviceDate,
      // Two waiting tokens make the visitor's queue position and live estimate easy to demonstrate.
      status: TOKEN_STATUS.WAITING,
      isActive: true,
    },
    {
      tokenNumber: 'GEN-005',
      sequenceNumber: 5,
      user: visitor3._id,
      department: genDept._id,
      serviceDate,
      status: TOKEN_STATUS.WAITING,
      isActive: true,
    },
  ]);

  await QueueCounter.create({
    department: genDept._id,
    serviceDate,
    lastSequence: 5,
  });

  console.log('\n[Seed] QueueLess demo data seeded successfully!');
  console.log('------------------------------------------------');
  console.log(`Admin   : admin@queueless.local     / ${adminPassword}`);
  console.log(`Staff 1 : staff.gen@queueless.local / ${demoPassword} (GEN, BIL)`);
  console.log(`Staff 2 : staff.lab@queueless.local / ${demoPassword} (LAB, STU)`);
  console.log(`Visitor : visitor@queueless.local   / ${demoPassword}`);
  console.log('------------------------------------------------\n');
}

module.exports = { seedDemoData };
