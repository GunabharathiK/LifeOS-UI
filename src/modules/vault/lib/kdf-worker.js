import { stretch } from './argon.js';

// Runs away from the page so the interface doesn't freeze. The worker is ended after each use, which frees its memory.
self.onmessage = (e) => { const key = stretch(e.data); self.postMessage(key, [key.buffer]); };
