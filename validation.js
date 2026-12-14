// validation.js
// Small helper functions that check user input.
// They only check data. They never send HTTP responses.

// The only fields a client is allowed to send.
export const EDITABLE_FIELDS = ['title', 'author', 'genre'];

// Turns the text from /books/:id into a number.
// Returns null if it is not a positive whole number ("abc", "0", "-1", "1.5" ...).
export function parseId(rawId) {
  if (!/^[1-9]\d*$/.test(rawId)) {
    return null;
  }

  const id = Number(rawId);
  return Number.isSafeInteger(id) ? id : null;
}

// Checks the ?genre= value.
// Returns the trimmed text, or null if it is empty or not plain text.
export function parseGenreFilter(rawGenre) {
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
export function validateBookBody(body, { requireAll }) {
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