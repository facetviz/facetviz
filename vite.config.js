import { defineConfig } from 'vite';

// Serve from the project root so both /docs and /src are reachable.
export default defineConfig({
  root: '.',
  // No `open` here: scripts and tests start this server too, and each start
  // would open a browser tab.
  server: { port: 5174 },
});
