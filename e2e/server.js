// Runs the production build against a throwaway database and storage folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { apiRequire, fromApi } from './api.js';

const { MongoMemoryReplSet } = apiRequire('mongodb-memory-server');
const { generateVAPIDKeys } = apiRequire('web-push');
const { CLIENT, startGoogle } = await fromApi('test/support/google.js');

const db = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger', args: ['--wiredTigerCacheSizeGB', '0.25'] }, instanceOpts: [{ launchTimeout: 60_000 }] });
const uri = new URL(db.getUri());
uri.pathname = '/e2e';
const vapid = generateVAPIDKeys();
Object.assign(process.env, {
  NODE_ENV: 'production', COOKIE_SECURE: 'true', API_RATE_LIMIT: '10000', PORT: '4100', MONGODB_URI: uri.toString(), JWT_SECRET: 'e2e-only-secret-0123456789-0123456789',
  CLIENT_ORIGINS: 'http://localhost:4100', CLIENT_DIST: path.resolve('dist'), STORAGE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'mlo-e2e-')), AI_EXTRACTION_ENABLED: 'false',
  GOOGLE_CLIENT_ID: CLIENT.id, GOOGLE_CLIENT_SECRET: CLIENT.secret, TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64url'),
  VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey,
});
// Lets the vault tests look at what was really stored in this throwaway database.
fs.mkdirSync('test-results', { recursive: true });
fs.writeFileSync('test-results/.mongo-uri', uri.toString());
// A local stand-in for Google, so the whole sign-in can be tested without an account.
const google = await startGoogle();
google.add('trips', 'Trips', google.FOLDER);
google.add('goa-folder', 'Goa', google.FOLDER, { parents: ['trips'] });
google.add('plan', 'Goa plan.txt', 'text/plain', { parents: ['goa-folder'], content: 'Day one: the beach' });
google.add('letter', 'Offer letter', google.DOC);
google.add('notes', 'Drive notes.txt', 'text/plain', { content: 'Written in Drive' });
Object.assign((await fromApi('src/modules/drive/google.js')).endpoints, google.endpoints);
await fromApi('src/server.js');
