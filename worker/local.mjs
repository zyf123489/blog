// Separate Wrangler dev entry. Never imported by the deployment entry.
import { createWorker } from './index.mjs';

export default createWorker(request => new URL(request.url).origin === 'http://127.0.0.1:8787');
