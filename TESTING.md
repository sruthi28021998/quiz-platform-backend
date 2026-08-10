# API Testing - Day 13

This document covers the **Testing** requirements from section 28 of the project spec, using a Postman collection with 50 requests across 9 folders, testing both valid and invalid/unauthorized cases for every major flow.

## Files

- `postman_collection.json` — the test collection (import into Postman)
- `postman_environment.json` — environment variables (baseUrl, tokens, IDs) used by the collection

## How to run

1. Make sure the backend is running locally (`npm run dev` in `quiz-platform-backend`, default `http://localhost:5000`)
2. Make sure you've run `npm run seed` at least once (the admin login tests depend on the seeded admin account: `admin@quizplatform.com` / `Admin@12345`)
3. Open **Postman**
4. Click **Import** → select both `postman_collection.json` and `postman_environment.json`
5. In the top-right environment dropdown, select **"Quiz Platform - Local"**
6. Open the collection, click the **"..."** menu → **Run collection**
7. Run folders **in order, top to bottom** (later requests depend on IDs/tokens saved by earlier ones — e.g. you must register/login before other folders will have a valid token)
8. Review the results — each request has automated `pm.test()` assertions checking status codes and key response fields, so the Collection Runner will show pass/fail for every request automatically

## Coverage — mapped to the spec's testing checklist

### Functional Testing

| Spec requirement | Covered by |
|---|---|
| Registration | Folder 1 — valid registration, missing password, duplicate email |
| Login | Folder 1 — valid login, wrong password, missing field |
| Admin login | Folder 1 — valid admin login, student credentials rejected on admin endpoint |
| Quiz creation | Folder 3 — valid creation, missing required field, student blocked from creating |
| Question creation | Folder 4 — valid single-answer question, valid multi-select question, no correct option marked, only 1 option provided, invalid quiz ID |
| Quiz publishing | Folder 3 & 5 — publish blocked with zero questions, publish succeeds after questions exist, invalid status value, invalid quiz ID |
| Quiz attempt | Folder 6 — start attempt, resume same attempt (idempotency check), invalid quiz ID, admin blocked from starting an attempt |
| Quiz submission | Folder 7 — valid submission, resubmission blocked, missing attempt_id, invalid attempt_id |
| Score calculation | Folder 7 — asserts response includes `percentage` and a `PASSED`/`FAILED` status computed server-side |
| Result generation | Folder 8 — full result + review retrieval, attempt history, invalid attempt ID, admin viewing any student's result |

### API Testing

| Spec requirement | Covered by |
|---|---|
| Valid requests | Every folder includes at least one "VALID" request per action |
| Invalid requests | Missing fields, bad enum values, malformed email, short password (Folders 1, 3, 4, 5, 7, 9) |
| Unauthorized requests | Student attempting admin-only actions, admin attempting student-only actions (Folder 2, plus scattered checks in Folders 3 and 6) |
| Expired authentication | "Get current user - UNAUTHORIZED (invalid/expired token)" in Folder 1, using a deliberately malformed JWT |
| Missing parameters | Missing password/email/duration/attempt_id across Folders 1, 3, 7 |
| Invalid IDs | Invalid quiz ID, question ID, attempt ID across Folders 4, 5, 6, 7, 8 |

### Timer

Not directly testable via Postman alone, since the countdown is time-based — but the collection's "Start quiz attempt" request asserts the response includes an `expires_at` field, confirming the backend issues an authoritative server-side expiry time (rather than trusting the frontend's timer) — see `attemptController.js`'s `startAttempt` and `scoreAndFinalizeAttempt` functions. To fully verify timer enforcement manually: start an attempt, wait past `duration_minutes`, then call `POST /attempts/:id/expire-check` and confirm it auto-submits with `status: "EXPIRED"` scoring based on whatever was answered before time ran out.

### Responsive Testing (Desktop, Laptop)

This is a manual visual check, not an API test. To verify:
1. Open the frontend in a browser
2. Open DevTools (F12) → toggle device toolbar
3. Check the app at common breakpoints: 1920×1080 (desktop), 1366×768 (laptop), and optionally a tablet size (768×1024)
4. Confirm the quiz-taking screen, dashboards, and tables remain usable and don't overflow/clip at each size

*(This project's frontend uses Tailwind's responsive utility classes, but no dedicated mobile-first layout was built — note this honestly if your mentor asks, since the original spec only required Desktop/Laptop testing, not full mobile responsiveness.)*

## Known limitations of this test suite

- This is a **Postman-based manual/semi-automated suite**, not a CI-integrated automated test suite (e.g. Jest + Supertest). It satisfies the spec's explicit instruction to "Use Postman or Insomnia," but it must be run manually via the Collection Runner — it isn't wired into a `npm test` script or GitHub Actions.
- Some requests depend on state from earlier requests in the same run (e.g. `categoryId`, `quizId`, `attemptId` are captured into environment variables) — running folders out of order, or re-running the whole collection without resetting the environment/database, may produce different results (e.g. "duplicate email" tests expecting 409 will get a different real error if the student account persists between runs).
- The "Exceed max_attempts" test in Folder 7 is written to accept either outcome (200/201 or 403) since its result depends on how many times you've already run the collection against the same database.