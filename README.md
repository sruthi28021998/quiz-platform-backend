# Quiz Management & Online Assessment Platform — Backend

A REST API for a full-stack quiz platform, built with **Node.js**, **Express**, and **PostgreSQL**. Supports two roles — **Admin** and **Student** — with JWT authentication, role-based authorization, quiz/question management, timed quiz attempts with backend-enforced scoring, negative marking, multi-select questions, per-attempt question randomization, analytics, and a leaderboard.

> This is the **backend** repository. The companion frontend repository is at: `quiz-platform-frontend` (React + Vite + Tailwind CSS).

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Available Scripts](#available-scripts)
- [API Documentation](#api-documentation)
- [Security](#security)
- [Screenshots](#screenshots)
- [Default Credentials](#default-credentials-after-seeding)

---

## Features

### Authentication & Authorization
- Student registration, login, logout
- Admin login (separate endpoint)
- Forgot / reset password flow (email fallback logs to console in dev)
- JWT-based authentication (access + refresh tokens)
- Passwords hashed with bcrypt
- Role-based middleware (`ADMIN`, `STUDENT`) protecting routes

### Admin Capabilities
- Dashboard with platform-wide statistics
- Manage students (search, activate/deactivate, delete, view profile & history)
- Manage categories (CRUD)
- Manage quizzes (create, edit, delete, publish/unpublish)
- Manage questions & options, including:
  - Single-answer (radio) and multi-select (checkbox) questions
  - Per-question marks and **negative marking**
  - Difficulty tagging (Beginner / Intermediate / Advanced)
- Analytics: attempts over time, registrations over time, most popular quizzes/categories, pass/fail ratio, average scores per quiz
- View all attempts platform-wide

### Student Capabilities
- Browse/search/filter quizzes by category, difficulty, popularity
- Take a quiz with a **backend-enforced countdown timer** (frontend timer is cosmetic only — the server independently validates expiry)
- **Per-attempt question randomization**: each attempt draws a fresh random order (and, depending on quiz config, a fresh random subset) from the question bank, so repeat attempts differ
- Answer single-select and multi-select questions
- Automatic scoring on submit or on timeout — **scoring always happens server-side**, never trusting client-submitted answers
- Negative marking support (configurable per question)
- Detailed result page with full answer review and explanations
- Attempt history
- Personal dashboard with stats and score trend
- Leaderboard (overall / monthly / weekly, ranked by average score / highest score / quizzes completed)

### Security
- `helmet` for secure HTTP headers
- Rate limiting (global + stricter limits on auth endpoints)
- Input validation via `express-validator` on all mutating endpoints
- SQL injection prevention via parameterized queries (no raw string interpolation)
- CORS restricted to the configured frontend origin
- Centralized error handling — no stack traces leaked to clients

### Extra Features (Beyond the Original Project Spec)

These were added during development, beyond what the original spec required:

- **Negative marking** — every question can deduct marks for a wrong answer (default: 0.25 per question), configurable per question by the admin. Unanswered questions are never penalized.
- **Multi-select ("select all that apply") questions** — in addition to standard single-answer (radio button) questions, a question can require selecting multiple correct options (checkboxes). Scoring requires an exact match of the full correct set — no partial credit.
- **Per-attempt question randomization** — instead of showing every student the same fixed question order, each attempt draws a fresh, deterministic-but-random order (and, for smaller `questions_per_attempt` values, a random subset) of the question bank. Two attempts by the same student will very likely see different questions or a different order.
- **Three difficulty tiers per topic** — each subject (HTML, CSS, JavaScript, React, Node.js, Python, Database) has separate Beginner/Intermediate and Advanced quizzes, each with its own 20-question bank.
- **Code-reading questions** — several "predict the output" / "find the bug" style questions with real multi-line code snippets are mixed into the JavaScript, React, Node.js, and Python question banks.
- **Configurable questions-per-attempt** — admins can control exactly how many questions (out of the full bank) are shown per attempt, from the quiz edit screen.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Framework | Express.js |
| Database | PostgreSQL |
| Auth | JWT (`jsonwebtoken`), `bcryptjs` |
| Validation | `express-validator` |
| Security | `helmet`, `express-rate-limit`, `cors` |
| Email | `nodemailer` (console fallback in dev) |
| Logging | `morgan` |

---

## Project Structure

```
quiz-platform-backend/
├── package.json
├── .env.example
├── .gitignore
├── README.md
└── src/
    ├── app.js                     # Express app setup, middleware, route mounting
    ├── server.js                  # Entry point
    ├── config/
    │   └── db.js                  # PostgreSQL connection pool
    ├── db/
    │   ├── schema.sql             # Full database schema
    │   ├── migrate.js             # Applies schema.sql
    │   ├── seed.js                # Seeds default admin + sample data
    │   └── seedTopicQuizzes.js    # Seeds full question banks per topic/difficulty
    ├── middleware/
    │   ├── auth.js                # requireAuth, requireRole, optionalAuth
    │   └── errorHandler.js        # Validation + centralized error handling
    ├── utils/
    │   ├── jwt.js                 # Token signing/verification
    │   ├── apiError.js            # Custom error class + async handler wrapper
    │   ├── mailer.js              # Email sending (console fallback)
    │   └── shuffle.js             # Deterministic seeded shuffle (question randomization)
    ├── controllers/
    │   ├── authController.js
    │   ├── userController.js
    │   ├── categoryController.js
    │   ├── quizController.js
    │   ├── questionController.js
    │   ├── attemptController.js
    │   ├── studentDashboardController.js
    │   ├── adminController.js
    │   └── leaderboardController.js
    └── routes/
        ├── authRoutes.js
        ├── userRoutes.js
        ├── categoryRoutes.js
        ├── quizRoutes.js
        ├── questionRoutes.js
        ├── attemptRoutes.js
        ├── studentDashboardRoutes.js
        ├── adminRoutes.js
        └── leaderboardRoutes.js
```

---

## Getting Started

### Prerequisites
- Node.js (v18 or later recommended)
- PostgreSQL (v13 or later recommended)
- npm

### Installation

```bash
git clone https://github.com/<your-username>/quiz-platform-backend.git
cd quiz-platform-backend
npm install
```

### Configure environment variables

Copy the example file and fill in your own values:

```bash
cp .env.example .env
```

See [Environment Variables](#environment-variables) below for what each value means.

### Set up the database

```bash
# Create the database (adjust user/password to match your local PostgreSQL setup)
psql -U postgres -c "CREATE DATABASE quiz_platform;"

# Apply the schema
npm run migrate

# Seed a default admin account + sample categories/quiz
npm run seed

# Seed full question banks (20 questions per topic, beginner/intermediate/advanced)
npm run seed:topics
```

### Run the server

```bash
npm run dev
```

The API will be available at `http://localhost:5000` (or whatever `PORT` you set in `.env`).

Verify it's running:
```bash
curl http://localhost:5000/api/health
```
Expected response:
```json
{"success":true,"message":"API is healthy."}
```

---

## Environment Variables

| Variable | Description | Example |
|---|---|---|
| `PORT` | Port the server listens on | `5000` |
| `NODE_ENV` | Environment mode | `development` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/quiz_platform` |
| `JWT_SECRET` | Secret for signing access tokens | *(long random string)* |
| `JWT_EXPIRES_IN` | Access token lifetime | `7d` |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens (must differ from `JWT_SECRET`) | *(long random string)* |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime | `30d` |
| `FRONTEND_URL` | Frontend origin, used for CORS and password reset links | `http://localhost:5173` |
| `SMTP_HOST` | SMTP server for sending real emails (optional — leave blank to log to console instead) | |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_USER` | SMTP username | |
| `SMTP_PASS` | SMTP password | |
| `SMTP_FROM` | "From" address for sent emails | `no-reply@quizplatform.com` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window in milliseconds | `900000` |
| `RATE_LIMIT_MAX` | Max requests per window per IP | `200` |

**Never commit your real `.env` file.** Only `.env.example` (with placeholder values) should be tracked in Git.

---

## Database Setup

The schema (`src/db/schema.sql`) defines the following tables:

| Table | Purpose |
|---|---|
| `users` | Admins and students, with role and active/inactive status |
| `password_reset_tokens` | Time-limited tokens for the forgot-password flow |
| `categories` | Quiz categories (e.g. JavaScript, React, Python) |
| `quizzes` | Quiz metadata: title, difficulty, duration, passing score, max attempts, questions-per-attempt, publish status |
| `questions` | Question text, marks, negative marks, explanation, difficulty, answer type (SINGLE/MULTIPLE) |
| `options` | Answer options per question, with `is_correct` flags |
| `attempts` | Each student's attempt at a quiz: score, timing, status |
| `answers` | Selected option(s) per question per attempt (supports both single and multi-select) |

Run `npm run migrate` any time the schema changes — it's idempotent and safe to re-run.

---

## Available Scripts

| Script | Description |
|---|---|
| `npm start` | Run the server in production mode |
| `npm run dev` | Run the server in development mode with auto-restart (nodemon) |
| `npm run migrate` | Apply/update the database schema |
| `npm run seed` | Seed a default admin account, categories, and one sample quiz |
| `npm run seed:topics` | Seed complete question banks (20 questions each) for every topic, at Beginner/Intermediate and Advanced difficulty |

---

## API Documentation

Base URL: `http://localhost:5000/api`

### Authentication
| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register a new student |
| POST | `/auth/login` | Public | Student/admin login |
| POST | `/auth/admin/login` | Public | Admin-only login |
| POST | `/auth/logout` | Authenticated | Logout |
| POST | `/auth/forgot-password` | Public | Request password reset link |
| POST | `/auth/reset-password` | Public | Reset password with token |
| GET | `/auth/me` | Authenticated | Get current user |

### Users (Admin only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/users` | List students (search, pagination) |
| GET | `/users/:id` | Get student profile + history |
| PUT | `/users/:id` | Update student info |
| DELETE | `/users/:id` | Delete student account |
| PATCH | `/users/:id/status` | Activate/deactivate a student |
| POST | `/users/admins` | Create another admin account |

### Categories
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/categories` | Public | List all categories |
| GET | `/categories/:id/quizzes` | Public | List quizzes in a category |
| POST | `/categories` | Admin | Create category |
| PUT | `/categories/:id` | Admin | Update category |
| DELETE | `/categories/:id` | Admin | Delete category |

### Quizzes
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/quizzes` | Public/Admin | List quizzes (published only for students; `?all=true` for admin) |
| GET | `/quizzes/:id` | Public/Admin | Quiz details |
| POST | `/quizzes` | Admin | Create quiz |
| PUT | `/quizzes/:id` | Admin | Update quiz |
| PATCH | `/quizzes/:id/publish` | Admin | Change publish status |
| DELETE | `/quizzes/:id` | Admin | Delete quiz |

### Questions (Admin only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/quizzes/:quizId/questions` | List questions (with correct answers) |
| POST | `/quizzes/:quizId/questions` | Add a question |
| PUT | `/questions/:id` | Update a question |
| DELETE | `/questions/:id` | Delete a question |

### Quiz Attempts (Student)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/quizzes/:quizId/start` | Start (or resume) an attempt — returns randomized question set |
| PUT | `/attempts/:id/answer` | Save/update selected option(s) for a question |
| POST | `/quizzes/submit` | Submit an attempt — backend computes the score |
| POST | `/attempts/:id/expire-check` | Auto-submits an attempt if its timer has expired |
| GET | `/attempts` | List the current student's attempt history |
| GET | `/attempts/:id` | Get detailed result + answer review (student's own, or any if admin) |

### Dashboards & Analytics
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/student/dashboard` | Student | Personal stats and score trend |
| GET | `/admin/dashboard` | Admin | Platform-wide stats |
| GET | `/admin/analytics` | Admin | Charts data (attempts over time, popular quizzes, pass/fail ratio, etc.) |
| GET | `/admin/attempts` | Admin | All attempts platform-wide |

### Leaderboard
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/leaderboard` | Public | Rankings — `?scope=overall\|monthly\|weekly&rank_by=average\|highest\|count` |

All authenticated requests require an `Authorization: Bearer <token>` header.

---

## Security

- **Scoring integrity**: the frontend never submits a "score" — only which option(s) were selected. The backend independently determines correctness by comparing selections against the database's `is_correct` flags.
- **Timer integrity**: the visual countdown on the frontend is cosmetic. The backend stores an authoritative `expires_at` timestamp per attempt and rejects/auto-submits based on server time, not client time.
- **Question randomization**: uses a deterministic seeded shuffle keyed to each attempt's unique ID — the same attempt always sees the same questions/order on refresh, but different attempts get different orders/subsets, without needing to persist the randomized set separately.
- **Passwords**: hashed with bcrypt (12 salt rounds), never stored or logged in plaintext.
- **Rate limiting**: auth endpoints are limited more strictly than the rest of the API to slow down brute-force attempts.

---

## Screenshots

> Add your own screenshots to the `screenshots/` folder in this repo, then reference them below using the same filenames. Suggested shots to capture (from Postman, curl, or your browser's dev tools Network tab):

| Screenshot | File to add |
|---|---|
| `GET /api/health` response | `screenshots/health-check.png` |
| Successful login response (Postman) | `screenshots/login-response.png` |
| Quiz list response | `screenshots/quiz-list-response.png` |
| Quiz attempt start response (showing randomized questions) | `screenshots/attempt-start-response.png` |
| Attempt submission / scored result response | `screenshots/attempt-result-response.png` |
| Admin analytics response | `screenshots/admin-analytics-response.png` |
| `pgAdmin` / `psql` view of the database tables | `screenshots/database-tables.png` |

Example of how to embed them once added:
```md
![Login response](screenshots/login-response.png)
```

---

## Default Credentials (after seeding)

```
Admin:
  Email: admin@quizplatform.com
  Password: Admin@12345
```

**Change this password immediately in any real/shared deployment.**

Students register their own accounts via `/api/auth/register` (or the frontend's registration page).

---

## Related Repository

Frontend: `quiz-platform-frontend` — React + Vite + Tailwind CSS client for this API.

## License

This project was built for educational purposes as part of an internship/training program.