import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as common from '@zxcvbn-ts/language-common';
import * as english from '@zxcvbn-ts/language-en';

let checker;
const LEVELS = [['Very weak', 'rose'], ['Weak', 'rose'], ['Fair', 'sun'], ['Strong', 'sage'], ['Very strong', 'sage']];

/** Estimated locally from patterns and word lists. Nothing is looked up online. */
export function strengthOf(password) {
  if (!password) return null;
  checker ??= new ZxcvbnFactory({ translations: english.translations, graphs: common.adjacencyGraphs, dictionary: { ...common.dictionary, ...english.dictionary } });
  const { score, feedback } = checker.check(password.slice(0, 100));
  return { score, label: LEVELS[score][0], tone: LEVELS[score][1], advice: feedback.warning || feedback.suggestions[0] || '' };
}
export const isWeak = (password) => !!password && strengthOf(password).score < 3;

/** Groups of website passwords used more than once, as a Map of record id to the names of the others. */
export function findReused(records) {
  const byPassword = new Map();
  for (const r of records) if (r.type === 'login' && r.data?.password) byPassword.set(r.data.password, [...(byPassword.get(r.data.password) ?? []), r]);
  const out = new Map();
  for (const group of byPassword.values()) if (group.length > 1) for (const r of group) out.set(r.id, group.filter((x) => x !== r).map((x) => x.data.name));
  return out;
}
