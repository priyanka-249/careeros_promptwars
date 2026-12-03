import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { geminiGenerator } from './lib/gemini.js';
import { createLogger } from './lib/logger.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 8080;
const generate = geminiGenerator();

const app = createApp({
  generate,
  staticDir: path.resolve(here, '../client'),
  production: process.env.NODE_ENV === 'production',
});

app.listen(port, () => {
  // Never log the key or request bodies.
  createLogger('server').info(`CareerOS listening on :${port} (AI ${generate ? 'enabled' : 'disabled: using fallbacks'})`);
});
