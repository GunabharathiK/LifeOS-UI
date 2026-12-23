// The browser tests run this app against the real API. It is expected beside this folder; set LIFEOS_API_DIR if it is elsewhere.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const API_DIR = path.resolve(process.env.LIFEOS_API_DIR ?? fileURLToPath(new URL('../../LifeOS-API', import.meta.url)));
if (!fs.existsSync(path.join(API_DIR, 'node_modules'))) throw new Error(`The browser tests need LifeOS-API with its packages installed. Looked in ${API_DIR}. Set LIFEOS_API_DIR to change this.`);
export const fromApi = (file) => import(pathToFileURL(path.join(API_DIR, file)).href);
export const apiRequire = createRequire(path.join(API_DIR, 'package.json'));
