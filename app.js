// app.js
// The Express app: middleware, routes, and JSON error responses.
// This file does NOT start the server. server.js imports `app` and starts it.
//
// Every route follows the same three steps:
//   1. check the input (validation.js)
//   2. read or change the data (books.js)
//   3. send a JSON response

import express from 'express';
import {
  getAllBooks,
  getBooksByGenre,
  getBookById,
  createBook,
  replaceBook,
  updateBook,
  deleteBook,
} from './books.js';
import { parseId, parseGenreFilter, validateBookBody } from './validation.js';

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