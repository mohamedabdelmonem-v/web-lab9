# Full-Stack Reading List with MongoDB & Mongoose (Assignment 10)

> **Database Note:** A free **MongoDB Atlas** cluster was used for development and testing instead of a local Docker container. `compose.yaml` is retained in the repository root as required, and the Atlas connection string is configured privately via `MONGODB_URI` in `server/.env` (excluded from Git).


## How to Install and Run
### 1. Database (Docker Compose)
1. From the repository root, start MongoDB 8: `docker compose up -d`.
2. To inspect data directly: `docker compose exec mongodb mongosh readinglist`.

### 2. Server
1. Navigate to `server/` and run `npm install`.
2. Copy `server/.env.example` to `server/.env` (`PORT=3000`, `CLIENT_ORIGIN=http://localhost:5173`, `MONGODB_URI=mongodb://127.0.0.1:27017/readinglist`).
3. Seed the database: `npm run seed`.
4. Start the server: `npm run dev` (auto-restart) or `npm start`.

### 3. Client
1. Navigate to `client/` and run `npm install`.
2. Copy `client/.env.example` to `client/.env` (`VITE_API_URL=http://localhost:3000`).
3. Start the Vite dev server: `npm run dev`.

## File Organization
- `compose.yaml`: Defines the local MongoDB 8 service with named volume persistence bound to `127.0.0.1:27017`.
- `server/models/Author.js`: Mongoose schema for authors with case-insensitive unique name index and shared `toJSON` transform.
- `server/models/Book.js`: Mongoose schema for books with `ObjectId` author reference, embedded `tags`, rating validation, and compound unique index.
- `server/seed.js`: Standalone script clearing collections and inserting 5 authors and 8 books.
- `server/server.js`: Express 5 REST API with CRUD routes for authors and books, query filtering/pagination (`X-Total-Count`), aggregation stats, and centralized DB error translation.
- `client/src/api/request.js`, `authors.js`, `books.js`: Modular Fetch API client with `AbortSignal` support and validation detail extraction.
- `client/src/components/AuthorManager.jsx`, `BookForm.jsx`, `BookItem.jsx`, `StatsPanel.jsx`: UI components for author management, tag editing, pagination, and live statistics.

## Sorting Behavior for Unrated Books
When sorting by `rating` ascending (`?sort=rating&order=asc`), MongoDB BSON type comparison places `null` values **first** (before numeric `1`–`5`), whereas sorting descending (`?sort=rating&order=desc`) places numeric ratings `5` down to `1` first and `null` values **last**.

## Testing Evidence (Section 7)
### curl --include Outputs
curl.exe --include "http://localhost:3000/api/books?genre=fantasy&sort=year"

HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
X-Total-Count: 2
Content-Type: application/json; charset=utf-8
Content-Length: 569
ETag: W/"239-758hHfhvGSdQGdK7nYXC4gDX1ik"
Date: Mon, 30 Nov 2026 06:30:25 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"title":"The Hobbit","author":{"id":"6b0d15d0ba87c19a58335749","name":"J.R.R. Tolkien"},"year":1937,"genre":"fantasy","read":true,"rating":5,"tags":["adventure","dragons"],"createdAt":"2026-11-30T06:21:04.299Z","updatedAt":"2026-11-30T06:21:04.299Z","id":"6b0d15d0ba87c19a58335750"},{"title":"The Silmarillion","author":{"id":"6b0d15d0ba87c19a58335749","name":"J.R.R. Tolkien"},"year":1977,"genre":"fantasy","read":false,"rating":null,"tags":["mythology"],"createdAt":"2026-11-30T06:21:04.299Z","updatedAt":"2026-11-30T06:21:04.299Z","id":"6b0d15d0ba87c19a58335751"}]


curl.exe --include "http://localhost:3000/api/books/6b0d15d0ba87c19a58335750"

HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 283
ETag: W/"11b-DvLhyUlqDgvZ4CBK876nb8YFt34"
Date: Mon, 30 Nov 2026 06:39:12 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"The Hobbit","author":{"id":"6b0d15d0ba87c19a58335749","name":"J.R.R. Tolkien"},"year":1937,"genre":"fantasy","read":true,"rating":5,"tags":["adventure","dragons"],"createdAt":"2026-11-30T06:21:04.299Z","updatedAt":"2026-11-30T06:21:04.299Z","id":"6b0d15d0ba87c19a58335750"}



curl.exe --include "http://localhost:3000/api/books/not-an-id"

HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-X+FxL8gMSKQsSJe9Spv9Jc1ZbgA"
Date: Mon, 30 Nov 2026 06:32:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid book ID format."}




curl.exe --include "http://localhost:3000/api/books/000000000000000000000000"

HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 27
ETag: W/"1b-z2XdT0RBVuOwsYq0WL+e3NUScIM"
Date: Mon, 30 Nov 2026 06:32:01 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found."}






curl.exe --% --include -X POST "http://localhost:3000/api/books" -H "Content-Type: application/json" -d "{\"title\":\"The Lord of the Rings\",\"author\":\"6b0d15d0ba87c19a58335749\",\"year\":1954,\"genre\":\"fantasy\",\"read\":true,\"rating\":5,\"tags\":[\"epic\",\"classic\"]}"
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Location: /api/books/6b0d1aaccba19a55814d3660
Content-Type: application/json; charset=utf-8
Content-Length: 289
ETag: W/"121-eZ/7D9B02bLiDksE8lvGReVEI+Q"
Date: Mon, 30 Nov 2026 06:41:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"The Lord of the Rings","author":{"id":"6b0d15d0ba87c19a58335749","name":"J.R.R. Tolkien"},"year":1954,"genre":"fantasy","read":true,"rating":5,"tags":["epic","classic"],"createdAt":"2026-11-30T06:41:48.830Z","updatedAt":"2026-11-30T06:41:48.830Z","id":"6b0d1aaccba19a55814d3660"}






 curl.exe --% --include -X POST "http://localhost:3000/api/books" -H "Content-Type: application/json" -d "{\"title\":\"\",\"author\":\"6b0d15d0ba87c19a58335749\",\"year\":3000}"
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 117
ETag: W/"75-oUeQsVlGOm3RmXz+QGVvDw5GTgw"
Date: Mon, 30 Nov 2026 06:42:49 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed.","details":["Book title is required.","Year must be an integer between 1000 and 2026."]}






 curl.exe --% --include -X POST "http://localhost:3000/api/books" -H "Content-Type: application/json" -d "{\"title\":\"Unread Book\",\"author\":\"6b0d15d0ba87c19a58335749\",\"year\":2020,\"read\":false,\"rating\":4}"
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 88
ETag: W/"58-2PMsPrKnAwqtV5f+0C3c8eVoUJM"
Date: Mon, 30 Nov 2026 06:42:58 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed.","details":["A rating is allowed only when read is true."]}





 curl.exe --% --include -X POST "http://localhost:3000/api/books" -H "Content-Type: application/json" -d "{\"title\":\"Ghost Author\",\"author\":\"000000000000000000000000\",\"year\":2020}"
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 45
ETag: W/"2d-FNBcBnUVpASyUpVRjgb04PfvFtw"
Date: Mon, 30 Nov 2026 06:44:12 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Referenced author does not exist."}




curl.exe --% --include -X POST "http://localhost:3000/api/books" -H "Content-Type: application/json" -d "{\"title\":\"the hobbit\",\"author\":\"6b0d15d0ba87c19a58335749\",\"year\":1937}"
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 46
ETag: W/"2e-LJL30fJoTAwHSdLG/ReUQymrBJI"
Date: Mon, 30 Nov 2026 06:44:20 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Duplicate resource already exists."}

 curl.exe --include -X DELETE "http://localhost:3000/api/authors/6b0d15d0ba87c19a58335749"
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 53
ETag: W/"35-NXv5RgE7ISTMn9DtSlmityyDYD0"
Date: Mon, 30 Nov 2026 06:48:21 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete author who still has books."}





 curl.exe --include "http://localhost:3000/api/stats"
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 128
ETag: W/"80-AFu19SfVb65TkCY7ZgCefVWSC3c"
Date: Mon, 30 Nov 2026 06:48:39 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":9,"read":6,"unread":3,"averageRating":4.67,"byGenre":{"history":2,"fantasy":3,"science":2,"fiction":1,"non-fiction":1}}




 curl.exe --include -X DELETE "http://localhost:3000/api/books/6b0d15d0ba87c19a58335751"
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Date: Mon, 30 Nov 2026 06:48:51 GMT
Connection: keep-alive
Keep-Alive: timeout=5



 curl.exe --include -X DELETE "http://localhost:3000/api/books/6b0d15d0ba87c19a58335751"
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 27
ETag: W/"1b-z2XdT0RBVuOwsYq0WL+e3NUScIM"
Date: Mon, 30 Nov 2026 06:49:01 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found."}




 curl.exe --include "http://localhost:3000/api/stats"
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 128
ETag: W/"80-7l5IETzungnOpBUzZPJG4e2iCWQ"
Date: Mon, 30 Nov 2026 06:49:10 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":6,"unread":2,"averageRating":4.67,"byGenre":{"fantasy":2,"fiction":1,"science":2,"non-fiction":1,"history":2}}

### mongosh Inspection Outputs
 readinglist> db.books.findOne()
{
  _id: ObjectId('6b0d15d0ba87c19a5833574e'),
  title: 'Dune',
  author: ObjectId('6b0d15d0ba87c19a58335748'),
  year: 1965,
  genre: 'science',
  read: true,
  rating: 5,
  tags: [ 'sci-fi', 'classic', 'desert' ],
  __v: 0,
  createdAt: ISODate('2026-11-30T06:21:04.298Z'),
  updatedAt: ISODate('2026-11-30T06:21:04.298Z')
}





 readinglist> db.authors.findOne()
{
  _id: ObjectId('6b0d15d0ba87c19a58335748'),
  name: 'Frank Herbert',
  born: 1920,
  __v: 0,
  createdAt: ISODate('2026-11-30T06:21:04.214Z'),
  updatedAt: ISODate('2026-11-30T06:21:04.214Z')
}






readinglist> db.books.getIndexes()
[
  { v: 2, key: { _id: 1 }, name: '_id_' },
  {
    v: 2,
    key: { title: 1, author: 1 },
    name: 'title_1_author_1',
    background: true,
    unique: true,
    collation: {
      locale: 'en',
      caseLevel: false,
      caseFirst: 'off',
      strength: 2,
      numericOrdering: false,
      alternate: 'non-ignorable',
      maxVariable: 'punct',
      normalization: false,
      backwards: false,
      version: '57.1'
    }
  }
]

**Explanation of `mongosh` Output:**
- In `db.books.findOne()`, the `author` field is stored natively as a BSON `ObjectId('6b0d15d0ba87c19a58335748')` referencing the document in the `authors` collection, while `tags` is stored directly as an embedded array of strings.
- In `db.books.getIndexes()`, the compound unique index `title_1_author_1` (`unique: true`) is visible with case-insensitive English collation (`strength: 2`), preventing duplicate books by the same author regardless of letter casing.


## Reasoning Questions (Section 8)
1. **Persistence**: Restarting only the Node server keeps all database records intact because data lives in MongoDB rather than Node's RAM. Running `docker compose down` followed by `docker compose up -d` also preserves the data because the named volume (`mongo_data`) persists independently of the container lifecycle, whereas `docker compose down -v` deletes the named volume and wipes the database clean.
2. **Unique Index**: Creating the same book twice throws a `MongoServerError` with code `11000` (`E11000 duplicate key error`). `unique: true` is an index creation option rather than a Mongoose schema validator, so our `handleDbError` helper explicitly checks `err.code === 11000` and translates it into an HTTP `409 Conflict` response.
3. **Update Validators**: Running `findByIdAndUpdate` with no options bypasses schema validators and allows saving an invalid future year, whereas `{ runValidators: true }` runs field validators but still lacks full document context (`this`) for cross-field rules like checking `this.read` when updating `rating`. Using `findById` → mutate document → `save()` ensures Mongoose runs full-document validation with complete access to all fields.
4. **Not Found vs. Invalid**: A malformed ID (e.g., `123`) is not a valid 24-character hex ObjectId, causing Mongoose to throw a `CastError` (or fail `isObjectIdOrHexString`), which our API translates to `400 Bad Request`. A well-formed 24-hex ObjectId that matches no document causes `findById` to resolve to `null`, which our API answers with `404 Not Found`.
5. **Embedding vs. Referencing**: Tags are small, book-specific strings with a strict maximum of 5 items, making embedding ideal for single-query reads, whereas authors have independent metadata and are shared across multiple books, making referencing cleaner without duplicating author data. If authors needed rich profiles with independent biographies or if tags grew into global categories with descriptions and followers, we would model tags as a separate referenced collection instead.
6. **Integrity and Populate**: Without our pre-delete check, deleting an author leaves orphaned `ObjectId` references on their books, causing `populate('author')` to resolve `author` to `null`. When requesting a list of ten books, Mongoose does **not** run 10 separate queries; instead, it collects all unique author IDs and sends **one** batched `$in` query (`Author.find({ _id: { $in: [...] } })`) to join them in memory.
7. **Secrets and Configuration**: Only `server/.env` (and `client/.env`) contains the active connection string, while `.gitignore` prevents `.env` from ever being committed; only `.env.example` with safe placeholder values is tracked in Git. A classmate or cloud host supplies their own MongoDB URI by creating a local `.env` file or setting the `MONGODB_URI` environment variable without modifying any source code.

## Self-Study Notes
- **Case-Insensitive Uniqueness**: Applied a MongoDB collation `{ locale: 'en', strength: 2 }` on both the `Author` `name` unique index and the `Book` compound `{ title: 1, author: 1 }` unique index so differences in letter casing (e.g., `"Dune"` vs `"dune"`) are rejected at the database level with error `11000`.
- **Statistics with Aggregation Pipeline**: Used `Book.aggregate()` with `$group`, `$cond`, and `$avg` inside `GET /api/stats` so MongoDB computes totals, read counts, average ratings, and genre breakdowns directly in the database rather than loading all documents into Node.js memory.
- **ObjectId Validation (`isObjectIdOrHexString`)**: Researched Mongoose ObjectId helpers and used `mongoose.isObjectIdOrHexString(id)` because `mongoose.isValidObjectId()` returns `true` for any 12-character string (such as `"abcdefghijkl"`), whereas `isObjectIdOrHexString` strictly requires a 24-character hexadecimal string.
- **Query Logging & `populate`**: Tested `mongoose.set('debug', true)` during development and confirmed that `Book.find().populate('author', 'name')` executes exactly two queries: one `books.find` query and one batched `authors.find` query using `_id: { $in: [...] }`.
- **Effect of `lean()` on `toJSON`**: Researched Mongoose's `.lean()` option and avoided using it on API responses because `.lean()` returns plain JavaScript objects instead of Mongoose documents, bypassing our `toJSON` transform and exposing raw `_id` and `__v` fields to the client.
- **Container Logs**: Used `docker compose logs mongodb` to inspect MongoDB startup diagnostics and verify index creation messages.

## Challenges Faced
1. **Exposing Custom Headers Across CORS**: Browsers block JavaScript from reading `X-Total-Count` on cross-origin responses by default; resolved this by adding `exposedHeaders: ['X-Total-Count']` to the `cors()` configuration in `server.js`.
2. **Handling Empty Pages After Deletion**: Ensuring the React client automatically steps back one page (`setPage(p => p - 1)`) when the final remaining book on a paginated page is deleted so the user is never stranded on an empty page.