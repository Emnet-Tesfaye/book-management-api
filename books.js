// books.js
// The data layer: load the seed file and keep the books in memory.
// It knows nothing about Express, requests, or responses.

import fs from 'node:fs/promises'; // built-in module: read files (no npm install needed)
import path from 'node:path'; // built-in module: build file paths
import { validateBookBody } from './validation.js';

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
export function getAllBooks() {
  return books.map((book) => ({ ...book }));
}

// Returns books with this genre. Letter case is ignored ("fiction" = "Fiction").
export function getBooksByGenre(genre) {
  const wanted = genre.toLowerCase();

  return books
    .filter((book) => book.genre.toLowerCase() === wanted)
    .map((book) => ({ ...book }));
}

// Returns a copy of the book, or undefined if the id does not exist.
export function getBookById(id) {
  const book = books.find((item) => item.id === id);
  return book ? { ...book } : undefined;
}

// Adds a new book. The server picks the id.
export function createBook({ title, author, genre }) {
  const book = { id: nextId, title, author, genre };
  nextId += 1;
  books.push(book);
  return { ...book };
}

// PUT: replaces all three editable fields. Returns undefined if not found.
export function replaceBook(id, { title, author, genre }) {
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
export function updateBook(id, changes) {
  const book = books.find((item) => item.id === id);

  if (!book) {
    return undefined;
  }

  Object.assign(book, changes);
  return { ...book };
}

// Removes a book. Returns true if it was removed, false if the id does not exist.
export function deleteBook(id) {
  const index = books.findIndex((item) => item.id === id);

  if (index === -1) {
    return false;
  }

  books.splice(index, 1);
  return true;
}