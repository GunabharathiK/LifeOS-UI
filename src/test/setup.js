import { webcrypto } from 'node:crypto';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import '../app/modules.js';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
window.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;
// jsdom has no Web Crypto, which browsers do have.
if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
