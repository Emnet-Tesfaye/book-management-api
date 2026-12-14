// config.js
// Reads settings from the environment (process.env).
// The only setting in this project is the port number.

const DEFAULT_PORT = 3000;

// Reads process.env.PORT, converts it to a number, and checks it.
// If PORT is not set (for example, there is no .env file), it uses 3000.
export function getPort(env = process.env) {
  const rawPort = env.PORT; // environment values are always text, or undefined

  if (rawPort === undefined || rawPort.trim() === '') {
    return DEFAULT_PORT;
  }

  const port = Number(rawPort); // convert the text to a number

  // A valid port is a whole number from 1 to 65535.
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `Invalid PORT "${rawPort}". Use a whole number from 1 to 65535.`
    );
  }

  return port;
}