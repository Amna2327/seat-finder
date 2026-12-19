# Computer Lab Seat Finder

**Assignment 3: Full-stack MERN application (MongoDB, Express, React, Node.js)**
**Student:** Amna Ahmed, CMS ID: 518985
**Assigned idea:** #34, Computer Lab Seat Finder
**Extra rule or data variant:** None assigned `[ ] confirm with the instructor and update this line if one arrives`

## Summary

Seat Finder helps a student find a free computer lab seat between classes. Labs show free seats, equipment, accessible seats, and how fresh the occupancy data is. The app has three roles with separate permissions: **admin** (manages labs and accounts), **lab engineer** (reports occupancy and maintains resources for their own labs), and **student** (read-only).

## Important: local demonstration

This app is run locally on your own computer. It needs a Node.js API and a MongoDB database, and GitHub Pages cannot run either of them. **No hosting or deployment was used**, so there is no live link.

## Requirements

- Node.js (LTS) and npm
- MongoDB Community Server running on `127.0.0.1:27017`
- A terminal (Command Prompt, PowerShell, or Terminal)

## Setup

Two terminals must run at the same time: one for the API and one for the client.

### 1. Server (API)

```bash
cd server
npm install
```

Create `server/.env` (copy `server/.env.example`) with:

```
MONGODB_URI=mongodb://127.0.0.1:27017/seatfinder
JWT_SECRET=a-long-random-string
PORT=5001
CLIENT_ORIGIN=http://localhost:5173
```

- Use your own long random string for `JWT_SECRET`. Never commit this file.
- `.env.example` shows `PORT=5000`, but the client calls port **5001** by default, so use 5001 (or set `VITE_API_URL` in the client if you use another port).

Then seed the database and start the API:

```bash
npm run seed
npm start
```

Running the seed again **resets** users, labs, and occupancy history to the demo data.

Check that `http://localhost:5001/api/health` returns `{"ok":true}`.

### 2. Client (React)

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. The client calls `http://localhost:5001` by default (see `client/src/api.js`).

## Running the tests

Run `npm test` in each folder.

| Folder | Command | What it covers |
|---|---|---|
| `server/` | `npm test` | API rules with `node:test` and supertest: public viewing, admin lab management, occupancy and resource updates, validation, role rules, unauthorized requests, account management, unique lab names. Uses a separate database, `seatfinder_test`, which it drops at the end. Needs MongoDB running. |
| `client/` | `npm test` | UI behaviour with Vitest, jsdom and Testing Library: the API helper, role-protected routes, navbar per role, lab cards and filters, Labs page states, Assigned labs, Add a lab, login, and Users. Does not need the server. |

Recorded results are in the write-up: server `[RECORD: tests passed / total]`, client `[RECORD: files and tests passed / total]`.

## Demo accounts

| Role | Email | Password | Assigned labs |
|---|---|---|---|
| Admin | admin@seatfinder.test | Admin123! | none (admins do not maintain labs) |
| Lab engineer A | engineer.a@seatfinder.test | Engineer123! | Lab B-204, Lab B-210, Lab C-101 |
| Lab engineer B | engineer.b@seatfinder.test | Engineer123! | Lab C-115, Lab D-302, Lab D-308 |
| Student | student@seatfinder.test | Student123! | none |

> **These passwords are for local demonstration only.** They are created by `npm run seed` and are visible in `server/src/seed.js`.

The seed creates six labs: B-204 (capacity 40), B-210 (30), C-101 (50), C-115 (24), D-302 (36), D-308 (20). Occupancy timestamps are set when the seed runs, so some labs show "Stale data" (older than 30 minutes) on a fresh seed.

## Roles and permissions

| Role | Can do | Cannot do |
|---|---|---|
| **Admin** | Create labs (with their starting values), edit a lab's name and building, delete labs. Assign one lab engineer per lab. Create student and engineer accounts. View history for all labs. | Report occupancy, or change capacity, accessible seats or equipment after a lab is created. The server refuses these. |
| **Lab engineer** | See all labs. Report occupancy and change resources (equipment, capacity, accessible seats) for the labs assigned to them only. View history for their own labs. | Create, delete, or rename labs. Change labs assigned to someone else. |
| **Student** | See all labs, search, filter, and check availability (read-only). | Change anything. Has no History or Manage pages. |

Public sign-up has been removed. Admins create every account.

## Features

- Search by lab name or building, with name suggestions
- Equipment filters (GPU, Printer, Mac) and an accessible-seats filter
- "Show fresh data only" toggle, remembered in the browser's local storage (ticked by default)
- Stale-data marker for occupancy older than 30 minutes
- Occupancy reporting by the assigned lab engineer
- Resource updates (capacity, accessible seats, equipment) by the assigned lab engineer
- Combined history of occupancy and resource changes (last 50 of each)
- Lab creation, editing of name and building, and deletion by admins
- Duplicate-name protection (case-insensitive, enforced by a unique database index)
- Engineer assignment by admins
- User creation by admins (students and engineers)
- Login with role-based pages, and loading, empty, success and error states on the main pages

## Project structure

```
seat-finder/
├── README.md
├── ASSIGNMENT_3_WRITEUP.md      Write-up for the assignment
├── SCREENSHOTS.md               List of screenshots and captions
├── screenshots/                 Screenshots used in the write-up
├── server/
│   ├── package.json             Scripts: start, dev, seed, test
│   ├── .env.example             Example settings (copy to .env)
│   ├── src/
│   │   ├── server.js            Connects to MongoDB and starts the API
│   │   ├── app.js               Express app, routes, central error handler
│   │   ├── seed.js              Creates demo users and six labs
│   │   ├── middleware/auth.js   Token check, role check, optional login
│   │   ├── models/
│   │   │   ├── User.js          Accounts and roles
│   │   │   ├── Lab.js           Labs, including the unique name index
│   │   │   ├── OccupancyLog.js  Occupancy history
│   │   │   └── ResourceLog.js   Resource change history
│   │   └── routes/
│   │       ├── auth.js          Login and current user
│   │       ├── users.js         Admin: list and create accounts
│   │       └── labs.js          Lab listing, admin management, occupancy, resources, history
│   └── tests/api.test.js        Server test suite
└── client/
    ├── package.json             Scripts: dev, build, lint, test
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx             React entry point
        ├── App.jsx              Routes and role protection
        ├── api.js               fetch helper that sends the login token
        ├── index.css, App.css   Styles (CSS variables)
        ├── components/
        │   ├── Navbar.jsx       Links shown per role, logout
        │   ├── RequireRole.jsx  Redirects users without the right role
        │   ├── LabCard.jsx      One lab with seats, equipment and stale label
        │   └── FilterBar.jsx    Search, suggestions, filters
        ├── pages/
        │   ├── LabsPage.jsx         Browse and filter labs
        │   ├── AuthPage.jsx         Login
        │   ├── AssignedLabsPage.jsx Engineer: occupancy and resource forms
        │   ├── HistoryPage.jsx      Combined history
        │   ├── ManageLabsPage.jsx   Admin: edit, assign engineers, delete
        │   ├── AddLabPage.jsx       Admin: create a lab
        │   └── UsersPage.jsx        Admin: create and list accounts
        ├── __tests__/           Client test files
        └── test/setup.js        Test setup
```

## API overview

| Method and path | Who | Purpose | Success | Errors |
|---|---|---|---|---|
| GET `/api/health` | Anyone | Health check | 200 | |
| POST `/api/auth/login` | Anyone | Login, returns token and user | 200 | 401 wrong credentials |
| GET `/api/auth/me` | Logged in | Current user | 200 | 401 |
| GET `/api/labs` | Anyone (more fields when logged in) | List labs with filters `q`, `equipment`, `accessible`, `fresh` and a summary | 200 | 400 unknown equipment |
| POST `/api/labs` | Admin | Create a lab | 201 | 401, 403, 409 duplicate name, 422 invalid |
| PATCH `/api/labs/:id` | Admin | Edit name and building (capacity, accessible seats and equipment are refused) | 200 | 401, 403, 404, 409 duplicate name, 422 |
| DELETE `/api/labs/:id` | Admin | Delete lab and its logs | 204 | 401, 403, 404 |
| PUT `/api/labs/:id/engineer` | Admin | Assign one engineer, or null to unassign | 200 | 401, 403, 404, 422 |
| PATCH `/api/labs/:id/occupancy` | Assigned engineer | Report occupied seats; writes an occupancy log | 200 | 401, 403 not assigned, 404, 422 |
| PATCH `/api/labs/:id/resources` | Assigned engineer | Change capacity, accessible seats, equipment; writes a resource log only if something changed | 200 | 401, 403, 404, 422 |
| GET `/api/labs/:id/history` | Admin or assigned engineer | Last 50 occupancy changes | 200 | 401, 403, 404 |
| GET `/api/labs/:id/resource-history` | Admin or assigned engineer | Last 50 resource changes | 200 | 401, 403, 404 |
| GET `/api/users` | Admin | List accounts, optional `role` filter | 200 | 401, 403 |
| POST `/api/users` | Admin | Create a student or engineer account (admin accounts cannot be created) | 201 | 401, 403, 409 duplicate email, 422 |
| `/api/auth/register` | Removed | Public sign-up no longer exists | 404 | |

Status codes used: 200, 201, 204, 400, 401, 403, 404, 409, 422, 500.

## Screenshots

All images are in the `screenshots/` folder. See `SCREENSHOTS.md` for the role and page of each.

| File | Description |
|---|---|
| `mobile.png` | Labs page at about 375px wide |
| `tablet.png` | Labs page at about 768px wide |
| `laptop.png` | Labs page at about 1366px wide |
| `desktop.png` | Labs page at about 1280px wide |
| `login.png` | Login page |
| `student-labs.png` | Labs as a student: read-only cards and a stale label |
| `search-suggestions.png` | Search with the suggestion list |
| `search-lab-b.png` | Searching "Lab B" narrows the list |
| `filters.png` | Equipment and accessible filters with results |
| `engineer-assigned.png` | Assigned labs as Engineer A, with occupancy and resource forms |
| `engineer-refused.png` | Refusal message under an engineer's form |
| `history-combined.png` | History for B-204 with occupancy and resource rows together |
| `admin-manage.png` | Manage labs with engineer dropdowns and delete buttons |
| `admin-add-lab.png` | Add a lab form |
| `duplicate-name.png` | Duplicate lab name message |
| `admin-users.png` | Users page with create form and account table |
| `navbar-roles.png` | Navbar for student, engineer and admin |
| `mobile-assigned.png`, `tablet-assigned.png` | Assigned labs (Engineer A) on a phone and a tablet |
| `mobile-manage.png`, `tablet-manage.png` | Manage labs (admin) on a phone and a tablet |
| `admin-labs.png`, `engineer-b-assigned.png` | Labs as admin; Assigned labs as Engineer B |
| `server-tests.png` | Server test summary |
| `client-tests.png` | Client test summary |
| `unique-index.png` | MongoDB Compass showing the unique `name_1` index |

## Branches and tags

- `main` holds the Assignment 3 submission.
- `assignment-1`, `assignment-2` and `assignment-3` hold the earlier stages and the Assignment 3 work.
- Tags: `a2-submission` (Assignment 2 state) and `a3-submission` (Assignment 3 state).

## Limitations

- The app runs locally only. No hosted deployment was made.
- The browser keeps the login token in `localStorage`. This is simple but exposed to scripts running on the page. A production app would use safer storage.
- There are no refresh tokens, password reset, or rate limiting. Tokens last 7 days.
- History shows the 50 most recent changes of each kind.
- Individual seats are not tracked. Accessible free seats are estimated as the smaller of accessible seats and free seats.
- Each lab has one engineer. There is no team or cover arrangement.
- Resource values are not checked against physical reality. The engineer is trusted to enter them correctly.
- The end-to-end flow (browser plus server) is tested by hand, not by an automated browser test.
- The seeded demo passwords are visible in `server/src/seed.js`. They are demonstration credentials only.
- Loading, empty, success and error states are on the main pages (Labs, Assigned labs, Manage labs, History, Users). The login and Add a lab pages show success and error messages but have no loading state.

## AI assistance and attribution

I used an AI assistant to explain PHP, PDO, MongoDB, Express, React, and testing concepts, and to draft some code and tests. I read every file, ran the server and client locally, fixed the errors I found, and wrote the test cases and the documentation myself. Design decisions (roles, ownership rules, history design) were made by me and checked against the brief. `[ ] adjust this wording so it is true for you`

No external code, fonts, images, or icons were reused. The project uses standard packages installed from npm (React, React Router, Express, Mongoose, jsonwebtoken, bcryptjs, cors, dotenv, Vite, Vitest, Testing Library, supertest).
