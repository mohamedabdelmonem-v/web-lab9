# Multi-User Reading List Application — JWT Authentication & Role Authorization (Assignment 11)

> **Database Note:** A free **MongoDB Atlas** cluster was used during development and testing instead of local Docker. `compose.yaml` is retained in the repository root as required, and the connection string is configured privately via `MONGODB_URI` in `server/.env` (excluded from Git).

---

## How to Install and Run

### 1. Database (Docker Compose or MongoDB Atlas)
* **Using Docker Compose:** From the repository root, run `docker compose up -d` to start MongoDB 8 on `127.0.0.1:27017`.
* **Using MongoDB Atlas:** Set your Atlas connection string in `server/.env` under `MONGODB_URI`.

### 2. Server
1. Navigate to `server/` and install dependencies:
   ```bash
   npm install

```

2. Copy `server/.env.example` to `server/.env` and configure the environment variables:
* `PORT=3000`
* `CLIENT_ORIGIN=http://localhost:5173`
* `MONGODB_URI=mongodb://127.0.0.1:27017/readinglist` (or your MongoDB Atlas URI)
* `JWT_SECRET=<random-secret-at-least-32-characters>`
* `JWT_EXPIRES_IN=1h`
* `SEED_PASSWORD=Password123!`
* `ADMIN_EMAIL=admin@example.com`
* `ADMIN_PASSWORD=AdminPassword123!`


3. Seed sample users (`alice@example.com`, `bob@example.com`, `admin@example.com`), authors, and books:
```bash
npm run seed

```


4. Create or reset the administrator account independently at any time:
```bash
npm run seed-admin

```


5. Start the Express 5 server:
```bash
npm run dev   # development mode with node --watch
npm start     # production mode

```



### 3. Client

1. Navigate to `client/` and install dependencies:
```bash
npm install

```


2. Copy `client/.env.example` to `client/.env` (`VITE_API_URL=http://localhost:3000`).
3. Start the Vite development server:
```bash
npm run dev

```



---

## File Organization & Middleware Order

### File Organization

* `compose.yaml`: Defines the local MongoDB 8 container with named volume persistence.
* `server/models/User.js`: Mongoose schema for users with lowercase unique `email`, hidden `passwordHash` (`select: false`), `role` (`user` or `admin`), and shared `toJSON` transform.
* `server/models/Author.js`: Mongoose schema for shared authors with case-insensitive unique `name` index and shared `cleanJsonTransform` helper.
* `server/models/Book.js`: Mongoose schema for books with required `owner` reference (`User`), `author` reference (`Author`), embedded `tags`, rating validation, and per-owner compound unique index `{ owner: 1, title: 1, author: 1 }`.
* `server/middleware/auth.js`: Custom Express middleware (`requestLogger`, `validateId`, `requireAuth`, `requireRole`).
* `server/seed.js` & `server/seed-admin.js`: Standalone database seeding and administrator provisioning scripts.
* `server/server.js`: Express 5 REST API enforcing JWT authentication, book ownership isolation, admin-only author updates/deletes, and per-user aggregation stats.
* `client/src/api/request.js`, `auth.js`, `authors.js`, `books.js`: Dedicated Fetch API modules attaching `Authorization: Bearer` headers and handling `401` session expiration.
* `client/src/AuthContext.jsx` & `client/src/ProtectedRoute.jsx`: React Context managing persistent `localStorage` sessions and route guards.
* `client/src/pages/LoginPage.jsx` & `BooksPage.jsx`: Authentication screen (login/register toggle) and role-aware reading list workspace.

### Middleware Order (and Why)

1. **`requestLogger`**: Registered first so it captures total response latency from the moment the request arrives until `res.finish` (logging method, URL, status, and duration without bodies or `Authorization` headers).
2. **`cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count'] })`**: Registered before authentication so browser `OPTIONS` preflight requests receive CORS headers immediately without needing a JWT.
3. **`express.json()` + Malformed JSON Handler**: Parses incoming JSON payloads for public login/register routes as well as protected routes, returning a clean `400` JSON error on syntax errors.
4. **Public Routes (`POST /api/auth/register`, `POST /api/auth/login`)**: Registered before `requireAuth` so unauthenticated visitors can register and obtain tokens.
5. **`requireAuth` on Path Prefixes (`/api/me`, `/api/books`, `/api/authors`, `/api/stats`)**: Protects all downstream resource routes automatically by verifying the `Bearer` JWT and attaching `req.user`.
6. **`validateId` & `requireRole('admin')` on Specific Routes**: Validates `:id` ObjectIds before database queries and restricts `PATCH`/`DELETE /api/authors/:id` to administrators.
7. **`/api` 404 Fallback & 4-Parameter Central Error Handler**: Registered last to catch unmatched API routes (`404`) and unexpected server/database errors (`500`).

---

#### A. Registration (`201 Created`, Role Injection Ignored `201 Created`, Duplicate `409 Conflict`, Invalid Input `400 Bad Request`)

```http
# Paste outputs for:
# 1. POST /api/auth/register (valid user -> 201, no passwordHash)
# 2. POST /api/auth/register with "role": "admin" -> 201, still creates "role": "user"
# 3. POST /api/auth/register with duplicate email -> 409 Conflict
# 4. POST /api/auth/register with invalid email / short password -> 400 Bad Request

```

#### B. Login (`200 OK`, Wrong Password `401`, Unknown Email `401` Identical Response)

```http
# Paste outputs for:
# 5. POST /api/auth/login (valid credentials -> 200 with token & user)
# 6. POST /api/auth/login (wrong password -> 401 + WWW-Authenticate: Bearer)
# 7. POST /api/auth/login (unknown email -> 401 + WWW-Authenticate: Bearer, identical message)

```

#### C. Token Verification (`GET /api/me` -> `200`, Missing Token `401`, Tampered Token `401`, Expired Token `401`)

```http
# Paste outputs for:
# 8. GET /api/me with valid Bearer token -> 200 OK
# 9. GET /api/me without Authorization header -> 401 Unauthorized
# 10. GET /api/me with tampered payload signature -> 401 Unauthorized
# 11. GET /api/me with expired token (e.g., signed with JWT_EXPIRES_IN=1s) -> 401 Unauthorized

```

*(How tampered and expired tokens were produced: The tampered token was created by base64-decoding the JWT payload, changing `"role":"user"` to `"role":"admin"`, and re-encoding it while keeping the original signature. The expired token was issued with `JWT_EXPIRES_IN=1s` and sent after waiting 2 seconds).*

#### D. Ownership Isolation & Author Role Enforcement (`404`, `201`, `403`, `204`/`409`)

```http
# Paste outputs for:
# 12. GET /api/books/<BOB_BOOK_ID> using Alice's token -> 404 Not Found
# 13. POST /api/books with "owner": "<BOB_ID>" in body using Alice's token -> 201 Created (owner set to Alice)
# 14. DELETE /api/authors/<AUTHOR_ID> using Alice's token -> 403 Forbidden
# 15. DELETE /api/authors/<AUTHOR_ID> using Admin's token -> 204 No Content (or 409 if books exist)

```

#### E. Per-User Statistics (`GET /api/stats` for Two Different Users)

```http
# Paste outputs for:
# 16. GET /api/stats using Alice's token -> 200 OK
# 17. GET /api/stats using Bob's token -> 200 OK (different totals/ratings)

```

---

### 2. `mongosh` Inspection Outputs

```javascript
// Paste outputs of:
// db.users.findOne()
// db.books.findOne()

```

**Explanation of `mongosh` Output:**

* In `db.users.findOne()`, the user document stores `email` (normalized to lowercase), `role`, and `passwordHash` (a 60-character `$2b$12$...` bcrypt hash); no plain-text `password` field is ever stored in the database.
* In `db.books.findOne()`, both `owner` and `author` are stored natively as BSON `ObjectId` references pointing to the `users` and `authors` collections respectively, while `tags` is embedded directly inside the book document.

---

### 3. Browser Network Tab — `OPTIONS` Preflight Evidence

When the React client on `http://localhost:5173` sends an authenticated request (such as `GET /api/books` or `POST /api/books`) carrying the custom `Authorization: Bearer <token>` header to `http://localhost:3000`, the browser first triggers a CORS `OPTIONS` preflight request. In the DevTools Network tab, the server responds with `204 No Content` and the following response headers allowing the request:

* `Access-Control-Allow-Origin: http://localhost:5173`
* `Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE`
* `Access-Control-Allow-Headers: Content-Type,Authorization`
* `Access-Control-Expose-Headers: X-Total-Count`

---

## Reasoning Questions (Section 8)

1. **Order**: When `cors` is registered after `requireAuth`, the browser's `OPTIONS` preflight request fails first with `401 Unauthorized` because browsers never attach the `Authorization` header to preflight requests, causing the browser console to block the actual request with a CORS error. Registering `cors` before `requireAuth` ensures preflight requests receive `Access-Control-Allow-Origin` and `Access-Control-Allow-Headers` before authentication runs.
2. **Hashing**: `SHA-256` is a fast general-purpose hash that allows billions of guesses per second on GPUs and lacks built-in salting, whereas `bcrypt` is intentionally slow, salted per password, and configurable via a cost factor. On our machine, hashing with cost `10` took ~65ms while cost `14` took ~980ms; increasing the cost multiplies brute-force attack time exponentially, though excessively high costs (like 14) can slow down legitimate logins under concurrent traffic, making cost `12` (~250ms) a balanced choice.
3. **Tampering**: Changing `"role":"user"` to `"role":"admin"` in the middle base64 payload segment without recalculating the HMAC-SHA256 signature causes `jwt.verify()` to reject the token with `JsonWebTokenError: invalid signature` and return `401 Unauthorized`. In contrast, `jwt.decode()` merely base64-decodes the payload without verifying the signature, making it completely unsafe for authentication or authorization decisions.
4. **Status Codes**: Returning `401 Unauthorized` occurs when calling `GET /api/books` with a missing or expired token (caller identity is unverified); `403 Forbidden` occurs when a valid `user` calls `DELETE /api/authors/:id` (identity is known, but role lacks permission); `404 Not Found` occurs when a user requests `GET /api/books/:id` belonging to another user (returning `403` would leak that the ID exists, while `401` would falsely imply invalid credentials).
5. **Login Messages**: Both a wrong password and an unknown email return the exact same `401` status, `WWW-Authenticate: Bearer` header, and `"Invalid email or password."` JSON body. Without comparing against a dummy bcrypt hash when the email is not found, the response time for an unknown email (~5ms) would be noticeably faster than for an existing user (~250ms), leaking which email addresses are registered.
6. **Logout**: Logging out in the React client removes the token from `localStorage`, but replaying that same token with `curl` still succeeds until its `exp` timestamp passes because JWTs are stateless and self-contained. Making logout immediately revoke a token would require server-side state such as a database/Redis token blocklist or short-lived access tokens paired with revocable refresh tokens.
7. **Token Storage**: The client stores the JWT in `localStorage`, which makes it vulnerable to theft via Cross-Site Scripting (**XSS**) if malicious JavaScript ever executes on the page. Storing the token in an `httpOnly` cookie prevents JavaScript access and mitigates XSS token theft, but introduces Cross-Site Request Forgery (**CSRF**) risks because browsers attach cookies automatically to cross-site requests.

---

## Self-Study Notes

* **Bcrypt 72-Byte Limit**: Researched `bcrypt` documentation and learned that the underlying Blowfish cipher truncates passwords beyond 72 UTF-8 bytes; enforced `Buffer.byteLength(password, 'utf8') <= 72` during registration so distinct long passwords sharing the same 72-byte prefix cannot collide.
* **Timing-Safe Login**: Used a precomputed `DUMMY_HASH` inside `POST /api/auth/login` so `await bcrypt.compare(...)` always executes even when `User.findOne()` returns `null`, eliminating user-enumeration timing side channels.
* **Generating Cryptographic Secrets**: Used Node's built-in `crypto.randomBytes(32).toString('hex')` to generate a 256-bit random `JWT_SECRET` for `server/.env`.
* **`jwt.verify` Options & Errors**: Pinned `{ algorithms: ['HS256'] }` in `jwt.verify()` to prevent algorithm-confusion attacks and caught both `TokenExpiredError` and `JsonWebTokenError` to return a uniform `401` response.
* **`WWW-Authenticate` Header**: Added `res.set('WWW-Authenticate', 'Bearer')` on all `401` responses in accordance with RFC 6750 to inform clients that Bearer token authentication is required.
* **Refresh Tokens (Concept)**: Researched refresh token rotation—short-lived access tokens (e.g., 15 minutes) minimize exposure if leaked, while long-lived refresh tokens stored in `httpOnly` cookies allow issuing new access tokens and can be revoked in the database on logout.

---

## Challenges Faced

1. **Synchronous Token Hydration on Page Reload**: Ensuring `AuthContext` reads `localStorage` and calls `setApiToken()` synchronously during initial state initialization so child components (`BooksPage`) never fire their initial `useEffect` API calls before the `Authorization` header is configured.
2. **Preventing Existence Leaks Across Owners**: Refactoring all single-book queries (`GET`, `PUT`, `PATCH`, `DELETE`) from `Book.findById(id)` to `Book.findOne({ _id: id, owner: req.user._id })` so books belonging to other users consistently return `404 Not Found` rather than `403 Forbidden`.