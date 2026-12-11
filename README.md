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
│   │   └── seed.js                   # Resets and creates the demo dataset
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

## Quick classroom demo

### 1. Install dependencies (first setup only)

```bash
npm run install:all
```

### 2. Choose MongoDB

Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI` to a local MongoDB or MongoDB Atlas database:

```bash
cp backend/.env.example backend/.env
```

Keep `USE_IN_MEMORY_DB=false` for the fastest repeat starts. The optional in-memory mode downloads a MongoDB binary on its first run and can take several minutes; its data resets when the backend stops.

### 3. Seed the demo data

```bash
npm run seed
```

This resets the selected QueueLess database and creates sample departments, demo users for all three roles, and a ready-to-process queue. **Use a dedicated demo database:** seeding deletes existing users, departments, tokens, and queue counters in that database. In General Consultation, two tokens are waiting and three completed tokens give an 8-minute average service duration. A new visitor token starts third in line (about 16 minutes estimated); as staff call the two people ahead, its position and estimate decrease without any real waiting.

Demo logins (also available as prefill buttons on the login page):

| Role | Email | Password |
|---|---|---|
| Visitor | `visitor@queueless.local` | `Demo@123` |
| Staff | `staff.gen@queueless.local` | `Demo@123` |
| Admin | `admin@queueless.local` | `Admin@123` |

### 4. Start the two servers

In two terminals:

```bash
# Terminal 1: Backend API (http://localhost:5000)
npm run dev:backend
# Or without an external MongoDB daemon:
# npm run dev:backend:memory

# Terminal 2: Frontend Vite Dev Server (http://localhost:5173)
npm run dev:frontend
```

### 5. Present the main flow

1. Open `http://localhost:5173` and introduce the service counters and current queue snapshot.
2. Sign in as the visitor, create a General Consultation token, and point out the token number, queue position, and estimate (about 16 minutes).
3. Sign out and sign in as staff. Open General Consultation and click **Call Next**. Return to the visitor tracker; after its five-second refresh, point out the estimate has dropped to about 8 minutes.
4. As staff, mark the called token served, call and serve the next token, then call the visitor's token. Show the visitor tracker updating to **Serving**. No real-time waiting is involved.
5. If asked about administration, sign in as admin and show department, staff, and token management.

The estimate (such as 8 minutes) is calculated data, not a delay. You can call and serve tokens straight away. If the site sits on a loading screen, check that the backend reports MongoDB connected before reloading the page.

### 6. Run automated API tests (optional)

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
