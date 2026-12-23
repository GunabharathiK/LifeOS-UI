/** Lets any screen look up a module's label, colour and links without importing that module. app/modules.js fills it. */
let registered = [];
export const registerModules = (list) => { registered = list; };
export const listModules = () => registered;
export const moduleLabel = (name) => registered.find((m) => m.name === name)?.label ?? 'Planner';
export const moduleTone = (name) => registered.find((m) => m.name === name)?.tone ?? 'bg-sage-500';

/** Where a schedule entry's own record lives. Null means it is a plain planner task, edited in place. */
export function recordLink(item) {
  const m = registered.find((x) => x.name === item.module);
  if (!m || item.module === 'planner') return null;
  return m.recordLink ? m.recordLink(item) : `${m.path}?open=${item.recordId}`;
}
