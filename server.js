// server.js
// The entry file. It checks the port, loads the books, and starts listening.
// Run it with: npm start

import { app } from './app.js';
import { loadBooks } from './books.js';
import { getPort } from './config.js';

try {
  const port = getPort();
  await loadBooks(); // read books.json once, before accepting requests

  app.listen(port, (error) => {
    if (error) {
      console.error(`Could not start the server: ${error.message}`);
      process.exit(1);
    }

    console.log(`Book Management API is running at http://localhost:${port}`);
  });
} catch (error) {
  // A clear message for a missing seed file, invalid JSON, or a bad PORT.
  console.error(`Startup failed: ${error.message}`);
  process.exit(1);
}