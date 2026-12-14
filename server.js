// server.js
// The entry file. It checks the port, loads the books, and starts listening.
// Run it with: npm start

import { app, loadBooks } from './app.js';

const DEFAULT_PORT = 3000;

// Reads process.env.PORT, converts it to a number, and checks it.
// If PORT is not set (for example, there is no .env file), use 3000.
function getPort() {
  const rawPort = process.env.PORT;

  if (rawPort === undefined || rawPort.trim() === '') {
    return DEFAULT_PORT;
  }

  const port = Number(rawPort);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `Invalid PORT "${rawPort}". Use a whole number from 1 to 65535.`
    );
  }

  return port;
}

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