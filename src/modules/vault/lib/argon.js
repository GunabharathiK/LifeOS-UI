import { argon2id } from '@noble/hashes/argon2.js';

export const stretch = ({ password, salt, t, m, p }) => argon2id(password, salt, { t, m, p, dkLen: 32 });
