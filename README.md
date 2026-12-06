# QueueLess — Smart Queue and Appointment Management System

QueueLess is a full-stack web application built with **React (Vite)**, **Node.js + Express.js**, and **MongoDB (Mongoose)** to replace crowded physical waiting lines with digital tokens, transparent live queue tracking, role-based staff/admin controls, and **dynamic waiting-time estimation**.

> **Academic Scope Note:** QueueLess is an FSD laboratory prototype. It does not diagnose patients, perform clinical decisions, or replace emergency triage.

---

## Folder Structure

```text
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── scripts/
│   │   └── seed.js                   # Idempotent demo dataset seeder
│   ├── tests/
│   │   └── api.test.js               # End-to-end API, RBAC, concurrency & estimation tests
│   └── src/
│       ├── app.js                    # Express app, middleware & route mounting
│       ├── server.js                 # HTTP server & MongoDB startup/shutdown
│       ├── config/
│       │   ├── db.js                 # Mongoose connection (+ optional local dev runner)
│       │   ├── env.js                # Environment variables loader
│       │   └── mongoMemoryHelper.js  # Local MongoMemoryServer helper for tests/demo
│       ├── controllers/              # auth, department, token, staff, admin controllers
│       ├── middleware/               # JWT auth, role/department RBAC, validator, logger, errors
│       ├── models/                   # User, Department, Token, QueueCounter
│       ├── routes/                   # Modular Express routers
│       ├── services/                 # queueService.js, dateService.js
│       ├── utils/                    # ApiError.js, constants.js
│       └── validators/               # express-validator schemas
├── frontend/
│   ├── index.html
│   ├── vite.config.js                # Proxies /api to http://localhost:5000
│   └── src/
│       ├── api/client.js             # Fetch API wrapper with JWT header injection
│       ├── context/AuthContext.jsx   # Session state & login/register/logout
│       ├── components/               # Navbar, ProtectedRoute, StatusBadge, AlertBanner
│       └── pages/
│           ├── LandingPage.jsx, LoginPage.jsx, RegisterPage.jsx
│           ├── visitor/              # Dashboard, DepartmentDetail, MyTokens, TokenTracking
│           ├── staff/                # StaffDashboard, StaffQueuePage, StaffHistoryPage
│           └── admin/                # AdminDashboard, AdminDepartments, AdminStaff, AdminTokens
└── postman/
    └── QueueLess.postman_collection.json
```

---

## Setup & Running Locally

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Configure Environment Variables

Copy `backend/.env.example` to `backend/.env` and update values as needed:

```bash
cp backend/.env.example backend/.env
```

- **With a standard MongoDB server (local `mongod` or MongoDB Atlas):**
  Set `MONGO_URI` in `backend/.env` and keep `USE_IN_MEMORY_DB=false`.
- **Without installing MongoDB locally (for quick local dev/demo):**
  Run `npm run dev:backend:memory` (uses `mongodb-memory-server` internally). Note that in-memory data resets when the backend stops.

### 3. Seed Demo Data (when using a persistent MongoDB URI)

```bash
npm run seed
```

This creates sample departments (`GEN`, `BIL`, `LAB`, `STU`, `CER`), demo users for all three roles (`ADMIN`, `STAFF`, `VISITOR`), and sample tokens with recorded service durations. (In `NODE_ENV=production`, `SEED_ADMIN_PASSWORD` and `SEED_DEMO_PASSWORD` must be explicitly provided via environment variables.)

### 4. Start Backend and Frontend

In two terminals:

```bash
# Terminal 1: Backend API (http://localhost:5000)
npm run dev:backend
# Or without an external MongoDB daemon:
# npm run dev:backend:memory

# Terminal 2: Frontend Vite Dev Server (http://localhost:5173)
npm run dev:frontend
```

### 5. Run Automated API Tests

```bash
npm test
```

---

## Core Architecture & Innovation

### Concurrency-Safe Token Generation
- Each `(department, serviceDate)` maintains a `QueueCounter` document with a unique compound index.
- Token numbers (`GEN-001`, `GEN-002`, ...) are allocated server-side using an atomic `$inc` update (`findOneAndUpdate` with `upsert: true` and duplicate-key retry on simultaneous first-of-day creation).
- A partial unique index on `Token` (`{ user, department, serviceDate }` where `isActive: true`) prevents duplicate active tokens for the same visitor in the same department on the same day, even under concurrent requests.

### Dynamic Waiting-Time Estimation
1. When staff call a token (`WAITING -> SERVING`), `calledAt` is stored.
2. When staff mark a token served (`SERVING -> SERVED`), `completedAt` is stored.
3. Service duration is computed as `(completedAt - calledAt) / 60000` minutes.
4. `getDepartmentServiceTimeStats()` averages the **most recent 10 completed tokens** for that department on the current `serviceDate`, falling back to `department.defaultServiceMinutes` when no completed samples exist yet.
5. `estimatedWaitMinutes = waitingAhead × averageServiceMinutes`, recalculated dynamically as tokens advance or are cancelled.

---

## API Overview

| Group | Endpoints | Access |
|---|---|---|
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | Public / Authenticated |
| **Departments** | `GET /api/departments`, `GET /api/departments/:id`, `POST /api/departments`, `PUT /api/departments/:id`, `PATCH /api/departments/:id/status` | Public read / Admin write |
| **Tokens** | `POST /api/tokens`, `GET /api/tokens/my`, `GET /api/tokens/:id`, `GET /api/tokens/:id/status`, `PATCH /api/tokens/:id/cancel` | Visitor / Owner / Assigned Staff / Admin |
| **Staff** | `GET /api/staff/queue/:departmentId`, `POST /api/staff/queue/:departmentId/call-next`, `PATCH /api/staff/tokens/:id/served`, `PATCH /api/staff/tokens/:id/absent`, `GET /api/staff/history/:departmentId` | Assigned Staff only |
| **Admin** | `GET /api/admin/dashboard`, `GET /api/admin/users`, `POST /api/admin/staff`, `PATCH /api/admin/staff/:id`, `GET /api/admin/tokens`, `/api/admin/departments/*` | Admin only |

Import [QueueLess.postman_collection.json](./postman/QueueLess.postman_collection.json) into Postman to test every role and edge case.
