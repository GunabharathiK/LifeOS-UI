import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MODULES } from './modules.js';

/** Keeps the web app modular. A failure here names the file and the import to fix. */
const src = path.resolve('src');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const rel = (file) => path.relative(src, file).replaceAll('\\', '/');
const code = walk(src).filter((f) => /\.jsx?$/.test(f) && !/\.test\./.test(f) && !rel(f).startsWith('test/'));
const links = code.flatMap((file) => [...fs.readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)].map(([, to]) => ({ from: rel(file), to: rel(path.resolve(path.dirname(file), to)) })));
const moduleOf = (file) => (file.startsWith('modules/') ? file.split('/')[1] : null);
const crossing = links.filter((l) => moduleOf(l.from) && moduleOf(l.to) && moduleOf(l.from) !== moduleOf(l.to));
const show = (list) => list.map((l) => `${l.from} -> ${l.to}`);

describe('modular client', () => {
  it('points dependencies one way: main, app, modules, shared', () => {
    const order = ['main.jsx', 'app', 'modules', 'shared'];
    const at = (f) => order.indexOf(f.split('/')[0]);
    expect(links.length).toBeGreaterThan(100);
    expect(show(links.filter((l) => at(l.to) >= 0 && at(l.to) < at(l.from)))).toEqual([]);
  });
  it('lets modules use each other only through index.js', () => {
    expect(show(crossing.filter((l) => l.to !== `modules/${moduleOf(l.to)}/index.js`))).toEqual([]);
  });
  it('lets the app layer use only index.js and module.js', () => {
    expect(show(links.filter((l) => !moduleOf(l.from) && moduleOf(l.to) && !/^modules\/\w+\/(index|module)\.js$/.test(l.to)))).toEqual([]);
  });
  it('has no circular dependencies between modules', () => {
    const deps = {};
    for (const l of crossing) (deps[moduleOf(l.from)] ??= new Set()).add(moduleOf(l.to));
    const visit = (m, trail) => { if (trail.includes(m)) return [[...trail, m].join(' -> ')]; return [...(deps[m] ?? [])].flatMap((d) => visit(d, [...trail, m])); };
    expect([...new Set(Object.keys(deps).flatMap((m) => visit(m, [])))]).toEqual([]);
  });
  it('lists all 15 modules once', () => expect(new Set(MODULES.map((m) => m.name)).size).toBe(15));
});
