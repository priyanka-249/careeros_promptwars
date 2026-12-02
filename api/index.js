// Vercel serverless entry: the same Express app as the Cloud Run server, minus
// static files (Vercel's CDN serves dist/client). vercel.json rewrites /api/* here.
import { createApp } from '../dist/server/app.js';
import { geminiGenerator } from '../dist/server/lib/gemini.js';

export default createApp({ generate: geminiGenerator(), production: true });
