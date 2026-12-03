import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createServer } from './serverApp.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const app = createServer({ apiUrl: process.env.ZAI_API_URL, distDir: join(here, 'dist') });
const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => console.log(`[admin] listening on ${port}`));
