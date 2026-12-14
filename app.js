// app.js
// The Express app for the Book Management API.
//
// This file has three parts:
//   1. Validation - small functions that check ids, filters, and request bodies
//   2. Book data  - load books.json once, then keep the books in memory
//   3. Express app - middleware, routes, and JSON error responses
//
// This file does NOT start the server. server.js imports `app` and starts it.

import express from 'express';
import fs from 'node:fs/promises'; // built-in module: read files (no npm install needed)
import path from 'node:path'; // built-in module: build file paths

// =============================================================================
// PART 1: VALIDATION
// These functions only check data. They never send HTTP responses.
// =============================================================================

// The only fields a client is allowed to send.
const EDITABLE_FIELDS = ['title', 'author', 'genre'];

// Turns the text from /books/:id into a number.
// Returns null if it is not a positive whole number ("abc", "0", "-1", "1.5" ...).
function parseId(rawId) {
  if (!/^[1-9]\d*$/.test(rawId)) {
    return null;
  }

  const id = Number(rawId);
  return Number.isSafeInteger(id) ? id : null;
}

// Checks the ?genre= value.
// Returns the trimmed text, or null if it is empty or not plain text.
function parseGenreFilter(rawGenre) {
  if (typeof rawGenre !== 'string') {
    return null;
  }

  const genre = rawGenre.trim();
  return genre === '' ? null : genre;
}

// Checks a request body (used by POST, PUT, and PATCH).
//   requireAll: true  -> title, author, and genre must all be sent (POST, PUT)
//   requireAll: false -> at least one of them must be sent (PATCH)
// Returns { error: "message" } or { value: { ...the trimmed fields } }.
function validateBookBody(body, { requireAll }) {
  // The body must be a JSON object, like { "title": "..." }.
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }

  // Reject "id" and any other field that is not editable.
  const unsupported = Object.keys(body).filter(
    (key) => !EDITABLE_FIELDS.includes(key)
  );

  if (unsupported.length > 0) {
    const label = unsupported.length === 1 ? 'field' : 'fields';
    return { error: `Unsupported ${label}: ${unsupported.join(', ')}` };
  }

  // Check each editable field and collect the clean values.
  const value = {};

  for (const field of EDITABLE_FIELDS) {
    if (!Object.hasOwn(body, field)) {
      if (requireAll) {
        return { error: `${field} is required` };
      }
      continue; // PATCH: this field was not sent, so skip it
    }

    const rawValue = body[field];

    if (typeof rawValue !== 'string' || rawValue.trim() === '') {
      return { error: `${field} must be a non-empty string` };
    }

    value[field] = rawValue.trim(); // save the trimmed text
  }

  // PATCH must change at least one field.
  if (Object.keys(value).length === 0) {
    return { error: 'Provide at least one of: title, author, genre' };
  }

  return { value };
}

// =============================================================================
// PART 2: BOOK DATA
// These functions load and change the books. They know nothing about HTTP.
// =============================================================================

// Build the path from THIS file's folder, not from process.cwd().
// process.cwd() is where the terminal was started, which can change.
// import.meta.dirname is always the folder that contains this file.
const SEED_FILE_PATH = path.join(import.meta.dirname, 'books.json');

let books = []; // the books, kept in memory
let nextId = 1; // only ever goes up, so an id is never reused after a delete

// Checks one book from books.json and returns a clean copy of it.
function checkSeedBook(book, index) {
  if (typeof book !== 'object' || book === null || Array.isArray(book)) {
    throw new Error(`Book number ${index + 1} in books.json must be an object.`);
  }

  if (!Number.isInteger(book.id) || book.id < 1) {
    throw new Error(
      `Book number ${index + 1} in books.json needs a positive whole-number id.`
    );
  }

  // Separate the id from the editable fields, then reuse the same validation.
  const { id, ...fields } = book;
  const result = validateBookBody(fields, { requireAll: true });

  if (result.error) {
    throw new Error(`Book with id ${id} in books.json is invalid: ${result.error}.`);
  }

  return { id, ...result.value };
}

// Reads books.json ONE time, when the server starts.
// readFile is asynchronous: Node asks the operating system to read the file
// and keeps working, and `await` pauses only this function until it is done.
export async function loadBooks(filePath = SEED_FILE_PATH) {
  let text;

  try {
    text = await fs.readFile(filePath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`Seed file not found: ${filePath}`);
    }
    throw new Error(`Could not read seed file ${filePath}: ${error.message}`);
  }

  let data;

  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Seed file contains invalid JSON: ${filePath}`);
  }

  if (!Array.isArray(data)) {
    throw new Error('Seed file must contain a JSON array of books.');
  }

  const loadedBooks = data.map(checkSeedBook);
  const ids = loadedBooks.map((book) => book.id);

  if (new Set(ids).size !== ids.length) {
    throw new Error('Seed file contains duplicate book ids.');
  }

  // Only replace the in-memory data after every check passed.
  books = loadedBooks;
  nextId = ids.length > 0 ? Math.max(...ids) + 1 : 1;
}

// Returns a copy of every book.
function getAllBooks() {
  return books.map((book) => ({ ...book }));
}

// Returns books with this genre. Letter case is ignored ("fiction" = "Fiction").
function getBooksByGenre(genre) {
  const wanted = genre.toLowerCase();

  return books
    .filter((book) => book.genre.toLowerCase() === wanted)
    .map((book) => ({ ...book }));
}

// Returns a copy of the book, or undefined if the id does not exist.
function getBookById(id) {
  const book = books.find((item) => item.id === id);
  return book ? { ...book } : undefined;
}

// Adds a new book. The server picks the id.
function createBook({ title, author, genre }) {
  const book = { id: nextId, title, author, genre };
  nextId += 1;
  books.push(book);
  return { ...book };
}

// PUT: replaces all three editable fields. Returns undefined if not found.
function replaceBook(id, { title, author, genre }) {
  const book = books.find((item) => item.id === id);

  if (!book) {
    return undefined;
  }

  book.title = title;
  book.author = author;
  book.genre = genre;
  return { ...book };
}

// PATCH: changes only the fields that were sent. Returns undefined if not found.
function updateBook(id, changes) {
  const book = books.find((item) => item.id === id);

  if (!book) {
    return undefined;
  }

  Object.assign(book, changes);
  return { ...book };
}

// Removes a book. Returns true if it was removed, false if the id does not exist.
function deleteBook(id) {
  const index = books.findIndex((item) => item.id === id);

  if (index === -1) {
    return false;
  }

  books.splice(index, 1);
  return true;
}

// =============================================================================
// PART 3: EXPRESS APP
// Each route: check the input, call a data function, send a JSON response.
// =============================================================================

export const app = express();

// Middleware: reads JSON request bodies and puts the result in req.body.
app.use(express.json());

// Sends an error such as { "error": "Book not found" }.
function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

// --- GET /health : check that the server is running ---
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// --- GET /books : list all books, or filter with ?genre=Fiction ---
app.get('/books', (req, res) => {
  // No ?genre= in the URL: return everything.
  if (req.query.genre === undefined) {
    return res.status(200).json(getAllBooks());
  }

  const genre = parseGenreFilter(req.query.genre);

  if (genre === null) {
    return sendError(res, 400, 'Genre filter must be a non-empty text value');
  }

  res.status(200).json(getBooksByGenre(genre)); // [] when nothing matches
});

// --- GET /books/:id : get one book ---
app.get('/books/:id', (req, res) => {
  const id = parseId(req.params.id);

  if (id === null) {
    return sendError(res, 400, 'Invalid book ID');
  }

  const book = getBookById(id);

  if (!book) {
    return sendError(res, 404, 'Book not found');
  }

  res.status(200).json(book);
});

// --- POST /books : create a book ---
app.post('/books', (req, res) => {
  const result = validateBookBody(req.body, { requireAll: true });

  if (result.error) {
    return sendError(res, 400, result.error);
  }

  const book = createBook(result.value);

  // 201 Created, plus a Location header that says where the new book lives.
  res.status(201).location(`/books/${book.id}`).json(book);
});

// --- PUT /books/:id : replace a book (all three fields required) ---
app.put('/books/:id', (req, res) => {
  const id = parseId(req.params.id);

  if (id === null) {
    return sendError(res, 400, 'Invalid book ID');
  }

  const result = validateBookBody(req.body, { requireAll: true });

  if (result.error) {
    return sendError(res, 400, result.error);
  }

  const book = replaceBook(id, result.value);

  if (!book) {
    return sendError(res, 404, 'Book not found');
  }

  res.status(200).json(book);
});

// --- PATCH /books/:id : change only the fields that were sent ---
app.patch('/books/:id', (req, res) => {
  const id = parseId(req.params.id);

  if (id === null) {
    return sendError(res, 400, 'Invalid book ID');
  }

  const result = validateBookBody(req.body, { requireAll: false });

  if (result.error) {
    return sendError(res, 400, result.error);
  }

  const book = updateBook(id, result.value);

  if (!book) {
    return sendError(res, 404, 'Book not found');
  }

  res.status(200).json(book);
});

// --- DELETE /books/:id : remove a book ---
app.delete('/books/:id', (req, res) => {
  const id = parseId(req.params.id);

  if (id === null) {
    return sendError(res, 400, 'Invalid book ID');
  }

  if (!deleteBook(id)) {
    return sendError(res, 404, 'Book not found');
  }

  res.status(204).end(); // 204 means "success, no response body"
});

// --- Unknown route: runs when none of the routes above matched ---
app.use((req, res) => {
  sendError(res, 404, 'Route not found');
});

// --- Error handler ---
// It must have exactly 4 parameters so Express knows it is an error handler.
app.use((error, req, res, next) => {
  // express.json() creates this error when the JSON text is broken.
  if (error.type === 'entity.parse.failed') {
    return sendError(res, 400, 'Malformed JSON in request body');
  }

  // Other client mistakes found by Express (for example, a body that is too large).
  if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
    return sendError(res, error.status, 'Invalid request');
  }

  // Unexpected problem: log only the message on the server (never send a stack trace to the client).
  console.error('Unexpected error:', error.message);
  sendError(res, 500, 'Internal server error');
});