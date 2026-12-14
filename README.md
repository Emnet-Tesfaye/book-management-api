# Book Management API

## About the Project

A small community library in Addis Ababa keeps a list of books. Searching and updating that list by hand takes time. This API lets another program list, find, add, replace, edit, and remove books through HTTP requests.

The server loads at least three books from `books.json` when it starts. After that, all changes stay in memory. This is a beginner backend project: there is no database, login system, browser interface, or deployment.

## Features

- List, find, filter, create, replace, edit, and delete books.
- Filter books by genre (`GET /books?genre=Fiction`), ignoring letter case.
- Check that the server is running with `GET /health`.
- Return clear validation errors (400) and missing-book or missing-route errors (404) as JSON.
- Trim spaces from text fields and reject unsupported fields (including a client-supplied `id`).
- Show a clear startup error when `books.json` is missing or contains invalid JSON.

## Technologies Used

- JavaScript and Node.js 22.9 or later
- Express
- Node built-in `fs/promises`, `path`, and `process.env`
- ES modules and npm

## How to Run

1. Install Node.js 22.9 or later. Check it with `node -v`.
2. Install the dependencies:
   ```bash
   npm ci
   ```
3. Start the server:
   ```bash
   npm start
   ```
   For development, `npm run dev` restarts the server when a file changes.
4. Open <http://localhost:3000/health>. You should see `{"status":"ok"}`. If you changed the port, use your port instead.
5. **Optional: choose a different port with `.env`.**
   - Copy the example file:
     - macOS / Linux / Git Bash: `cp .env.example .env`
     - Windows Command Prompt: `copy .env.example .env`
   - Open `.env` and change the number, for example `PORT=4000`.
   - Run `npm start` again.

The project also starts without a `.env` file. In that case Node prints a note that `.env` was not found, and the server uses port 3000. The `.env` file is ignored by Git. Only `.env.example` is committed.

## API Routes

| Method | Path | Purpose | Request body | Success status |
| --- | --- | --- | --- | --- |
| GET | `/health` | Check that the server is running | none | 200 |
| GET | `/books` | List all books | none | 200 |
| GET | `/books?genre=Fiction` | List books of one genre (case-insensitive, empty array if none) | none | 200 |
| GET | `/books/:id` | Get one book | none | 200 |
| POST | `/books` | Create a book (the server assigns the id) | `title`, `author`, `genre` (all required) | 201 + `Location` header |
| PUT | `/books/:id` | Replace all three editable fields | `title`, `author`, `genre` (all required) | 200 |
| PATCH | `/books/:id` | Change only the fields you send | at least one of `title`, `author`, `genre` | 200 |
| DELETE | `/books/:id` | Remove a book | none | 204 (no body) |

**Error responses** always look like `{ "error": "message" }`:

| Status | When it happens |
| --- | --- |
| 400 | Invalid id, invalid body, empty genre filter, or malformed JSON |
| 404 | Unknown book or unknown route |
| 500 | Unexpected server problem (a safe message is sent, never a stack trace) |

**Validation rules for POST, PUT, and PATCH**

- Every supplied field must be a non-empty string after trimming spaces. The trimmed text is saved.
- Only `title`, `author`, and `genre` are accepted. Any other field, including `id`, gives a 400 error.
- IDs are numbers that start at 1. New IDs always increase and are never reused after a delete.

## Example Requests and Responses

The examples assume the three starting books have IDs 1, 2, and 3. The file `requests.http` has all of them ready to run with the VS Code REST Client extension.

**POST /books**

```http
POST /books
Content-Type: application/json

{"title":"Things Fall Apart","author":"Chinua Achebe","genre":"Fiction"}
```

```
Status: 201 Created
Location: /books/4

{"id":4,"title":"Things Fall Apart","author":"Chinua Achebe","genre":"Fiction"}
```

**PUT /books/4** (send all three fields)

```http
PUT /books/4
Content-Type: application/json

{"title":"Things Fall Apart","author":"Chinua Achebe","genre":"Novel"}
```

```
Status: 200 OK

{"id":4,"title":"Things Fall Apart","author":"Chinua Achebe","genre":"Novel"}
```

**PATCH /books/4** (send only what changes)

```http
PATCH /books/4
Content-Type: application/json

{"genre":"Classic Fiction"}
```

```
Status: 200 OK

{"id":4,"title":"Things Fall Apart","author":"Chinua Achebe","genre":"Classic Fiction"}
```

**DELETE /books/4**

```
Status: 204 No Content
(empty body)
```

**400 error: missing field**

```http
POST /books
Content-Type: application/json

{"title":"Half of a Yellow Sun","author":"Chimamanda Ngozi Adichie"}
```

```
Status: 400 Bad Request

{"error":"genre is required"}
```

**404 error: unknown book**

```
GET /books/999

Status: 404 Not Found

{"error":"Book not found"}
```

## Week 3 Concepts Demonstrated

### Node.js runtime and the event loop

Node runs JavaScript outside the browser. Reading a file is slow compared with running code, so `fs.readFile` is asynchronous. Node asks the operating system to read the file and keeps the event loop free. The event loop does not sit in a busy loop. When the read is finished, Node continues the code that was waiting. With `await`, only that one function waits. The rest of the program can still run.

A long synchronous loop is different. JavaScript runs on one main thread, so a loop that never gives control back blocks everything. Incoming requests would have to wait until the loop ends. Also, when several independent I/O operations are started, they do not always finish in the same order.

The code is in `app.js` (`loadBooks` uses `await fs.readFile`) and `server.js` (`await loadBooks()` before the server starts listening).

### Browser JavaScript versus Node

- A browser-only API: the DOM (`document`, `window`).
- Two Node APIs used here: `node:fs/promises` and `node:path` (also `process.env`).
- This API server has no web page to draw. It only receives HTTP requests and sends JSON, so it does not use the DOM.

### Globals and `process`

`process.env.PORT` is read in `server.js` (`getPort`). It is converted to a number and checked. If it is missing, the port is 3000.

`process.cwd()` is the folder where the terminal command was started. That can change from run to run. For example, running `node book-management-api/server.js` from a parent folder gives a different `process.cwd()`. A path built from the module location (`import.meta.dirname`) always points to the folder that contains the file. That is why `app.js` builds the path to `books.json` with `path.join(import.meta.dirname, 'books.json')`.

### ES modules

`package.json` has `"type": "module"`, so files use `import` and `export` with local `.js` extensions. `server.js` imports `app` and `loadBooks` from `app.js`.

The project has two JavaScript files. Each file is divided into clearly labelled parts:

| File | Part | Responsibility |
| --- | --- | --- |
| `app.js` | Part 1: Validation | Check ids, the genre filter, and request bodies |
| `app.js` | Part 2: Book data | Load `books.json`, keep the array in memory, create/read/update/delete (no HTTP code) |
| `app.js` | Part 3: Express app | Middleware, routes, and JSON error responses (does not start the server) |
| `server.js` | Entry file | Read and check `process.env.PORT`, load the data, then start listening |

### npm and `package.json`

`package.json` lists the Express dependency and two scripts: `npm start` and `npm run dev`. Both use `--env-file-if-exists=.env`, which loads `.env` only when it exists (available from Node 22.9). `package-lock.json` is committed so `npm ci` installs the same versions every time. `node_modules/` is ignored by Git.

### Built-in modules

`node:fs/promises` and `node:path` come with Node. They do not need `npm install`. The `node:` prefix shows that they are built in. They are used in `app.js`.

### What Node provides and what Express adds

Node provides the runtime, the event loop, the HTTP server tools, `fs`, `path`, and `process`. Express adds a simpler way to build a web API on top of that: routing by method and path, route parameters (`/books/:id`), query parameters (`?genre=`), middleware such as `express.json()`, and helpers such as `res.status(...).json(...)`. See `app.js`.

### HTTP and Express

- **Middleware:** `app.use(express.json())` reads JSON bodies. A final error middleware turns malformed JSON into a 400 JSON response.
- **Resource-based routes:** `/books` is the collection and `/books/:id` is one book.
- **Methods:** GET reads, POST creates, PUT replaces, PATCH edits part of a book, DELETE removes.
- **Status codes:** 200, 201, 204, 400, 404.

### Weeks 1 and 2 review

Arrays (`find`, `filter`, `findIndex`, `splice`), objects (spread and destructuring), functions, conditions, `async`/`await`, and `try`/`catch` are used where the task needs them, mainly in `app.js` and `server.js`.

## Limitations

- `books.json` is read once when the server starts. After that, all books live in memory.
- POST, PUT, PATCH, and DELETE change only the in-memory array. They do **not** change `books.json`.
- When the server restarts, the original `books.json` is loaded again and all changes are lost.
- There is no database, login system, or browser interface.

## Author

Emnet Tesfaye

## Project Context

BeXpert — Week 3 Node.js and Express