# EventEase — Event Ticket Booking System

EventEase is a full-stack Event Ticket Booking System built with **TypeScript**, **Node.js / Express**, **MongoDB Atlas (Mongoose)**, **React**, **Vite**, and **Tailwind CSS** using a strict **Test-Driven Development (Red → Green → Refactor)** workflow.

It lets authenticated users browse and search upcoming events across Movies, Stand-up Comedy, Concerts, Theatre, Sports, and Conferences in INR (`₹`), reserve seats safely under concurrent booking requests via MongoDB transactions, review booking history, cancel confirmed bookings before an event starts, and provides role-protected admin tooling to create, edit, delete, upload posters for, and add seats to events.

---

## Main Features

### User Features
- **Authentication & Route Protection**: User registration (`POST /api/auth/register`) with bcrypt password hashing, JWT login (`POST /api/auth/login`), automatic post-signup sign-in, session expiry handling, and protected SPA routes.
- **Home Discovery (`/`)**: Editorial hero spotlight for the earliest upcoming bookable event, category cards with live event counts, horizontal shelves for **Now Showing — Movies**, **Stand-up Comedy**, **Concerts & Live Music**, and **Filling fast**, plus chronological upcoming listings.
- **Event Catalog & Combined Search (`/events`)**: Filter upcoming events (`GET /api/events` and `GET /api/events/search`) by event name, venue, category, date range (`startDate`, `endDate`), and INR price range (`minPrice`, `maxPrice`) with URL query synchronization and client-side validation.
- **Event Details & Ticket Booking (`/events/:id`)**: Live INR total calculation, integer ticket quantity validation (`1` to `seatsAvailable`), disabled booking for sold-out or started events, and atomic seat decrement inside a MongoDB transaction (`POST /api/events/:id/book`).
- **My Bookings & Cancellation (`/bookings`)**: View user-scoped bookings (`GET /api/bookings/me`) with event snapshots, historical total prices, booking timestamps, and owner-only pre-event cancellation (`POST /api/bookings/:id/cancel`) that atomically restores seats once.

### Admin Features
- **Role-Protected Admin Dashboard (`/admin`)**: Accessible only to authenticated users with the `admin` role (`AdminRoute` in the frontend and `authorize('admin')` middleware on the backend).
- **Event CRUD (`POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`)**: Unique `eventCode` enforcement, future `dateTime` validation, category selection, and edit-form pre-population.
- **Event Poster Upload (`POST /api/events/poster`)**: Drag-and-drop and file-browse image upload (`.jpg`, `.jpeg`, `.png`, `.webp`, max 5 MB) persisted to **Cloudinary** (`eventease/posters`) with `secure_url` stored in `posterUrl`.
- **Add Seats (`POST /api/events/:id/add-seats`)**: Positive-integer atomic `$inc` seat capacity expansion without disturbing existing bookings.
- **Safe CLI Provisioning & Seeding**: Explicit environment-driven scripts for DB connectivity verification (`verify:db`), idempotent admin creation (`seed:admin`), safe admin password reset (`reset:admin-password`), and idempotent fictional demo event seeding (`seed:demo`).

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Backend Runtime & API** | Node.js, TypeScript (`5.8.2`), Express (`4.21.2`), CORS (`2.8.5`), Multer (`2.5.0`), Cloudinary (`2.11.0`) |
| **Database & ODM** | MongoDB Atlas (replica set supporting multi-document transactions), Mongoose (`9.13.4`) |
| **Authentication & Security** | `jsonwebtoken` (`9.0.3`), `bcryptjs` (`3.0.3`), explicit `CORS_ORIGIN` allowlist |
| **Backend Testing** | Jest (`29.7.0`), `ts-jest` (`29.2.6`), Supertest (`7.0.0`), `tsx` (`4.19.3`) |
| **Frontend SPA** | React (`19.1.0`), TypeScript (`5.8.2`), React Router DOM (`7.18.7`), Vite (`6.2.2`), Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React (`1.90.0`) |
| **Frontend Testing** | Vitest (`5.1.2`), React Testing Library (`16.3.0`), `@testing-library/user-event` (`14.6.0`), `jest-dom` (`6.6.3`), `jsdom` (`26.1.0`) |

---

## System Architecture & Folder Structure

The backend follows a layered **Routes → Middleware → Controllers → Services → Models** architecture, paired with standalone input validators and centralized error mapping (`AppError` + `errorHandler`). The frontend uses a feature-organized **Pages → Components → Auth/Context → API Client** structure built on a shared `httpClient` that handles Bearer tokens and `401` session expiration.

```text
event-ticket-booking-system/
├── backend/
│   ├── src/
│   │   ├── config/          # MongoDB guards (db.ts), CORS allowlist (cors.ts), Cloudinary (cloudinary.ts)
│   │   ├── constants/       # Role & booking status constants
│   │   ├── controllers/     # Express request/response handlers (auth, events, bookings)
│   │   ├── errors/          # Typed AppError subclasses
│   │   ├── middlewares/     # JWT authenticate/authorize, Multer poster upload, errorHandler
│   │   ├── models/          # Mongoose schemas: User, Event, Booking
│   │   ├── routes/          # /api/auth, /api/events, /api/bookings routers
│   │   ├── scripts/         # verifyDb.ts, seedAdmin.ts, resetAdminPassword.ts, seedDemoEvents.ts
│   │   ├── services/        # Business logic & MongoDB transactions
│   │   ├── utils/           # asyncHandler, jwt helpers, mongoErrors, posterStorage
│   │   ├── validators/      # Strict request validation functions
│   │   ├── app.ts           # Express app factory, /api/health & API/legacy route wiring
│   │   └── server.ts        # Database connection & HTTP server entrypoint
│   ├── tests/
│   │   ├── integration/     # Supertest + MongoDB integration suites
│   │   └── setup/           # Isolated eventease_test database helpers (testDb.ts)
│   ├── .env.example
│   ├── jest.config.cjs
│   ├── package.json
│   ├── tsconfig.json
│   └── tsconfig.test.json
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── api/             # Authenticated fetch client, auth/events/bookings API modules
│   │   ├── assets/events/   # Local event and category fallback photography
│   │   ├── auth/            # AuthContext, localStorage session utilities, RouteGuards
│   │   ├── components/      # admin/, bookings/, branding/, events/, home/, layout/, ui/
│   │   ├── constants/       # Shared event categories & visual tokens (eventCategories.ts)
│   │   ├── pages/           # Home, Events, EventDetails, MyBookings, AdminDashboard, Login, Register
│   │   ├── styles/          # Design token verification tests
│   │   ├── types/           # Frontend TypeScript API DTO contracts
│   │   ├── utils/           # Formatters (INR), validators, curation & image helpers
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vercel.json          # Vercel SPA catch-all rewrite to /index.html
│   └── vite.config.ts
├── docs/
│   └── screenshots/         # Application UI screenshots referenced below
├── prompts/                 # AI session chat history exports (kept at repository root)
├── README.md
└── TEST_REPORT.md
```

---

## MongoDB Atlas Configuration

Both development and integration tests require **MongoDB Atlas** (or another replica-set MongoDB deployment) because ticket booking (`POST /api/events/:id/book`) and booking cancellation (`POST /api/bookings/:id/cancel`) execute inside **MongoDB multi-document transactions** (`session.withTransaction()`).

Database safety rules enforced in `backend/src/config/db.ts` and `backend/tests/setup/testDb.ts`:
- Development (`NODE_ENV !== 'test'`) reads **`MONGODB_URI`** and explicitly refuses to connect if `MONGODB_URI` equals `MONGODB_TEST_URI` or targets a database whose name ends with `_test`.
- Integration tests read **`MONGODB_TEST_URI`** exclusively, reject development URIs, and require the connected database name to be `eventease_test`.

Configure `backend/.env` by copying `backend/.env.example` and supplying your Atlas cluster connection strings for separate development (`eventease`) and test (`eventease_test`) databases.

### Backend Environment Variables (`backend/.env.example`)

| Variable | Description |
| --- | --- |
| `PORT` | HTTP port for the Express server (default `5000`). |
| `NODE_ENV` | Runtime environment (`development`, `production`, or `test` during Jest runs). |
| `MONGODB_URI` | MongoDB Atlas connection string for the development/production database (for example `eventease`). |
| `MONGODB_TEST_URI` | Separate MongoDB Atlas connection string targeting the `eventease_test` database for Jest integration tests. |
| `JWT_SECRET` | Long random secret key used to sign and verify JWT tokens. |
| `JWT_EXPIRES_IN` | Token lifetime (for example `1d`). |
| `CORS_ORIGIN` | Allowed frontend origin (or comma-separated origins), e.g., `http://localhost:5173`. In production, an empty `CORS_ORIGIN` fails closed instead of allowing all origins. |
| `ADMIN_NAME` | Full name used only when running `npm run seed:admin`. |
| `ADMIN_EMAIL` | Admin email used by `npm run seed:admin` (and optionally `npm run reset:admin-password`). |
| `ADMIN_PASSWORD` | Initial admin password used only when running `npm run seed:admin`. |
| `UPLOAD_DIR` | Optional legacy local directory fallback for previously uploaded `/uploads/posters` paths. |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name for persistent event poster uploads (`eventease/posters`). |
| `CLOUDINARY_API_KEY` | Cloudinary API key used by the backend uploader and cleanup service. |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret used by the backend uploader and cleanup service. |

*(Note: `npm run reset:admin-password` uses `ADMIN_EMAIL` and a temporary `ADMIN_NEW_PASSWORD` environment variable; set it inline for that one-time command rather than storing it permanently in `.env`.)*

### Frontend Environment Variables (`frontend/.env.example`)

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Base URL for backend API requests (e.g., `http://localhost:5000/api`). |

---

## Setup & Installation

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` using the variable names listed above, then verify your MongoDB Atlas connectivity:

```bash
npm run verify:db
```

#### Cloudinary Poster Storage Setup

Admin poster uploads (`POST /api/events/poster`) stream validated JPG, PNG, and WebP buffers (up to 5 MB, checked via magic bytes) directly to **Cloudinary** inside the `eventease/posters` folder and persist the resulting HTTPS `secure_url` on `Event` and `Booking.eventSnapshot` documents. Add your Cloudinary account credentials to `backend/.env` using the placeholder keys from `backend/.env.example`:

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

Never commit `backend/.env` or hardcode Cloudinary secrets in source files. Unused Cloudinary poster assets are deleted safely using validated `public_id` extraction restricted to `eventease/posters` only after confirming no `Event` or `Booking` snapshot references the URL.

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
```

Ensure `VITE_API_BASE_URL` in `frontend/.env` matches the running backend URL (default `http://localhost:5000/api`) and `CORS_ORIGIN` in `backend/.env` matches the Vite origin (default `http://localhost:5173`).

---

## Admin Provisioning & Demo Event Seeding

Registration via `POST /api/auth/register` always creates standard `user` accounts and ignores any client-supplied role. Use the backend CLI scripts (run from `backend/`) to provision an admin and optional demo events safely:

1. **Provision initial admin account** (idempotent; never promotes a normal user or overwrites an existing admin):
   ```bash
   cd backend
   npm run seed:admin
   ```
2. **Reset an existing admin password safely** (preserves existing email, role, events, and bookings):
   - In PowerShell:
     ```powershell
     $env:ADMIN_EMAIL="admin@example.com"; $env:ADMIN_NEW_PASSWORD="your_new_strong_password"; npm run reset:admin-password
     Remove-Item Env:ADMIN_NEW_PASSWORD
     ```
   - In bash/zsh:
     ```bash
     ADMIN_EMAIL="admin@example.com" ADMIN_NEW_PASSWORD="your_new_strong_password" npm run reset:admin-password
     ```
3. **Seed fictional demo Movies & Stand-up Comedy events** (idempotent via `$setOnInsert`; never modifies or deletes existing events, seat counts, users, or bookings, and refuses `NODE_ENV=test` or `_test` databases):
   ```bash
   cd backend
   npm run seed:demo
   ```

---

## Running the Application

### Development Mode

Start the backend API and frontend dev server in separate terminals:

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd backend
npm run dev
```

```bash
# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

### Production Build & Preview

```bash
# Backend build & start
cd backend
npm run build
npm start
```

```bash
# Frontend build & local preview
cd frontend
npm run build
npm run preview
```

#### Production Deployment Notes (Render & Vercel)

- **Backend Health Check (`GET /api/health`):** `backend/src/app.ts` exposes `GET /api/health`, returning HTTP `200` with `{ "status": "ok", "service": "eventease-api" }` and no sensitive environment or database details. Configure `/api/health` as the Render health check path.
- **Vercel SPA Routing (`frontend/vercel.json`):** `frontend/vercel.json` configures a catch-all rewrite (`/(.*)` → `/index.html`) so React Router routes (`/events`, `/events/:id`, `/bookings`, `/admin`, `/login`, `/register`) work on direct navigation and browser refresh. Set `VITE_API_BASE_URL` in Vercel and matching `CORS_ORIGIN` in Render.

---

## Running Tests & Type Checks

Run backend checks from `backend/`:

```bash
cd backend
npm run typecheck      # tsc -p tsconfig.test.json --noEmit
npm test               # Jest integration & unit suites against eventease_test
npm run test:coverage  # Optional coverage report
```

Run frontend checks from `frontend/`:

```bash
cd frontend
npm run typecheck      # tsc -b --noEmit
npm test               # Vitest component, API, auth & page tests (use -- --maxWorkers=2 on low-core machines)
npm run build          # Production TypeScript + Vite bundle check
npm run test:coverage  # Optional coverage report
```

See [TEST_REPORT.md](TEST_REPORT.md) for the complete executed test report and counts.

---

## Screenshots

All screenshots below were captured directly in headless Chrome from the **live running full-stack EventEase application** (Express API + React/Vite frontend) connected to the isolated `eventease_test` database using ephemeral test accounts and fictional demo event data, leaving development records and credentials untouched.

### Authentication (Registration & Login)

| Registration Page | Login Page |
| --- | --- |
| ![Registration Page](docs/screenshots/register.png) | ![Login Page](docs/screenshots/login.png) |

### Homepage & Event Discovery

![Homepage](docs/screenshots/homepage.png)

### Events Catalog & Search / Filtering

| Upcoming Events Catalog | Filtered Search (Mumbai + Stand-up Comedy) |
| --- | --- |
| ![Events Catalog](docs/screenshots/events-catalog.png) | ![Events Search and Filter](docs/screenshots/events-search.png) |

### Event Details & Ticket Booking

| Ticket Selection & Live INR Pricing | Booking Confirmation Receipt |
| --- | --- |
| ![Event Details and Ticket Selection](docs/screenshots/event-details-booking.png) | ![Booking Confirmed Receipt](docs/screenshots/booking-confirmed.png) |

### My Bookings & Cancellation Flow

| Active Confirmed Bookings | Pre-Event Cancellation & Seat Restoration |
| --- | --- |
| ![My Bookings](docs/screenshots/my-bookings.png) | ![Booking Cancellation](docs/screenshots/booking-cancellation.png) |

### Admin Event Management & Add Seats

![Admin Dashboard](docs/screenshots/admin-dashboard.png)

| Create Event & Poster Dropzone | Edit Existing Event |
| --- | --- |
| ![Admin Create Event](docs/screenshots/admin-create-event.png) | ![Admin Edit Event](docs/screenshots/admin-edit-event.png) |

![Admin Add Seats](docs/screenshots/admin-add-seats.png)

### Mobile Responsive Views (`393×852`)

| Mobile Homepage | Mobile Events Catalog | Mobile Event Details | Mobile My Bookings |
| --- | --- | --- | --- |
| ![Mobile Homepage](docs/screenshots/mobile-homepage.png) | ![Mobile Events Catalog](docs/screenshots/mobile-events-catalog.png) | ![Mobile Event Details](docs/screenshots/mobile-event-details.png) | ![Mobile My Bookings](docs/screenshots/mobile-my-bookings.png) |

---

## My AI Usage

### AI Tools Used
- **ChatGPT**: Used for initial assessment requirement breakdown, architectural planning across backend and frontend slices, security checklist review prompts, and drafting structured implementation phase instructions.
- **Antigravity / Gemini**: Used interactively inside the workspace as the coding and verification assistant across TDD implementation, refactoring, bug investigation, UI redesign iterations, and documentation preparation.

### How AI Was Used in Actual Workflows
1. **Strict Red → Green → Refactor Backend & Frontend TDD**:
   - Used AI to scaffold failing integration tests first (for authentication, event CRUD, search, transactional ticket booking, pre-event cancellation, add-seats, CORS, admin seeding/password reset, demo event seeding, and poster upload) and Vitest + React Testing Library specs for all SPA pages and guards before writing production modules.
   - Separated RED test commits, GREEN implementations, and REFACTOR passes cleanly across the Git history, including `Co-authored-by` trailers on AI-assisted commits.
2. **Concurrency, Validation & Security Hardening**:
   - Used AI to structure MongoDB `withTransaction()` flows for seat reservation and conditional `confirmed → cancelled` cancellation transitions, strict `MONGODB_URI` vs `MONGODB_TEST_URI` separation, non-promoting `seed:admin` logic, and `CORS_ORIGIN` validation.
3. **UI Design, Asset Generation & Mobile Responsive Debugging**:
   - Iterated with AI on moving from a minimal scaffold to a District-inspired light theme, generating local showcase photography stored in `frontend/src/assets/events/`, and diagnosing a real-device `393px` mobile horizontal overflow caused by `.sr-only` (`position: absolute`) elements inside horizontal carousels resolving to `<html>` rather than `<article>` / `[data-carousel-track]`.
4. **QA & Documentation**:
   - Used AI to run full Jest, Vitest, TypeScript, and Chromium CDP checks and compile `README.md`, `TEST_REPORT.md`, and real browser screenshots.

### Human Review & Corrections Applied
Every AI-generated plan, test suite, and implementation went through manual review and browser/API testing:
- Rejected premature module-existence stubs during frontend Phase 7 RED so Vitest tests asserted real HTTP headers, validation, redirects, and accessibility attributes.
- Audited `RegisterPage` and booking DTO contracts against actual Express controller responses (`{ user }` vs `{ token, user }`, `bookedAt`/`cancelledAt`, `POST` routes, and missing `GET /api/events/:id` route handling via router state + `GET /api/events` fallback).
- Stopped and fixed frontend UI mismatches when visual review showed stale routing (`/` redirecting instead of rendering `HomePage`), switched dark theme iterations back to a light theme inspired by District, added explicit admin password reset and poster upload workflows, and caught a false-positive JSDOM responsive pass by testing in real Chrome DevTools (`393px` iPhone 16) until zero right-side overflow was visually confirmed.

### Reflection
Using ChatGPT and Antigravity/Gemini accelerated boilerplate setup, edge-case test coverage, and root-cause debugging—especially for concurrent MongoDB transaction cases, Vitest mocking, and CSS containing-block inspection. The biggest lesson was that passing unit tests in JSDOM does not guarantee mobile layout correctness or real API alignment; explicit human verification in a live browser, contract audits against actual controllers, and small phase-by-phase checkpoints kept AI assistance fast without losing architectural control.
