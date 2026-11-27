// Single supported entry point for Render, Railway, Heroku and local Docker.
import { startServer } from './src/server.js';

await startServer();
