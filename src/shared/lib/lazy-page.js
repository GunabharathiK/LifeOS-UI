import { lazy } from 'react';

/** A page that is downloaded the first time it is opened. */
export const lazyPage = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
