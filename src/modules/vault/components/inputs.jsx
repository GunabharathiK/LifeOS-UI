import { useMemo, useState } from 'react';
import { Copy, Eye, EyeOff, RefreshCw, WandSparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Rows, Switch } from '../../../shared/components/form/controls.jsx';
import { Button, IconButton, Progress } from '../../../shared/components/ui/index.jsx';
import { copyText } from '../lib/clipboard.js';
import { DEFAULTS, generatePassword, LIMITS } from '../lib/generator.js';
import { strengthOf } from '../lib/strength.js';

/** Some browsers send spell-checked text to an online service, so spell checking is off for everything in the vault. */
const PRIVATE = { spellCheck: false, autoCapitalize: 'none', autoCorrect: 'off' };

export async function copy(value, label, { secret } = {}) {
  try { await copyText(value, { secret }); toast.success(secret ? `${label} copied. The clipboard is cleared in 30 seconds.` : `${label} copied`); }
  catch { toast.error("The browser didn't allow copying"); }
}
export function StrengthMeter({ password }) {
  const s = useMemo(() => strengthOf(password), [password]);
  if (!s) return null;
  return (
    <div className="mt-2" aria-live="polite">
      <Progress label="Password strength" value={(s.score + 1) * 20} tone={s.tone} />
      <p className="mt-1 text-xs text-muted"><span className="font-semibold text-ink">{s.label}.</span> {s.score < 4 && s.advice}</p>
    </div>
  );
}

const OPTIONS = [['upper', 'Uppercase letters (A–Z)'], ['lower', 'Lowercase letters (a–z)'], ['numbers', 'Numbers (0–9)'], ['symbols', 'Special characters (!@#…)']];
/** Nothing generated here is saved unless it is put in a record. */
export function Generator({ onUse }) {
  const [options, setOptions] = useState(DEFAULTS);
  const [value, setValue] = useState(() => generatePassword(DEFAULTS));
  const set = (patch) => {
    const next = { ...options, ...patch };
    if (!OPTIONS.some(([k]) => next[k])) { toast.error('Keep at least one kind of character'); return; }
    setOptions(next); setValue(generatePassword(next));
  };
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-1 rounded-lg bg-sage-50 py-1.5 pr-1.5 pl-3">
        <output aria-label="Generated password" className="min-w-0 flex-1 py-1.5 font-mono text-base break-all">{value}</output>
        <IconButton label="Generate another" icon={RefreshCw} onClick={() => set({})} />
        <IconButton label="Copy generated password" icon={Copy} onClick={() => copy(value, 'Password', { secret: true })} />
      </div>
      <StrengthMeter password={value} />
      <label className="block text-sm font-medium">Length: <span className="tabular-nums">{options.length}</span>
        <input type="range" min={LIMITS.min} max={LIMITS.max} value={options.length} onChange={(e) => set({ length: Number(e.target.value) })} className="mt-2 block w-full accent-sage-600" /></label>
      {OPTIONS.map(([k, label]) => <div key={k} className="flex items-center justify-between gap-3 text-sm"><span>{label}</span><Switch label={label} checked={options[k]} onChange={(on) => set({ [k]: on })} /></div>)}
      {onUse && <Button variant="secondary" size="sm" onClick={() => onUse(value)}>Use this password</Button>}
    </div>
  );
}

export function SecretInput({ id, value, onChange, strength, generator, autoComplete = 'new-password', inputMode, autoFocus }) {
  const [shown, setShown] = useState(false);
  const [generating, setGenerating] = useState(false);
  return (
    <>
      <div className="flex gap-1">
        <input id={id} type={shown ? 'text' : 'password'} className="control min-w-0 flex-1" value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} inputMode={inputMode} autoFocus={autoFocus} {...PRIVATE} />
        <IconButton label={shown ? 'Hide' : 'Show'} icon={shown ? EyeOff : Eye} onClick={() => setShown(!shown)} />
        {generator && <IconButton label="Generate a password" icon={WandSparkles} aria-expanded={generating} onClick={() => setGenerating(!generating)} />}
      </div>
      {strength && <StrengthMeter password={value} />}
      {generating && <div className="mt-3 rounded-xl border border-line p-3"><Generator onUse={(v) => { onChange(v); setGenerating(false); }} /></div>}
    </>
  );
}

// Field descriptions for the shared RecordForm.
const exact = { toForm: (v) => v ?? '', fromForm: (v) => v };
export const plain = (f) => ({ ...f, render: ({ id, value, onChange }) => <input id={id} className="control" value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" placeholder={f.placeholder} inputMode={f.inputMode} {...PRIVATE} /> });
export const area = (f) => ({ max: 5000, ...f, type: 'textarea', render: ({ id, value, onChange }) => <textarea id={id} rows={f.rows ?? 3} className="control" value={value} onChange={(e) => onChange(e.target.value)} {...PRIVATE} /> });
/** Kept exactly as typed: spaces can be part of a password. */
export const secret = ({ strength, generator, autoComplete, inputMode, autoFocus, ...f }) => ({ max: 500, convert: exact, ...f, render: (p) => <SecretInput {...p} {...{ strength, generator, autoComplete, inputMode, autoFocus }} /> });
export const masterPassword = (f = {}) => secret({ name: 'password', label: 'Master password', required: true, autoComplete: 'off', ...f });
export const customFields = (f) => ({
  ...f, convert: { toForm: (v) => v ?? [], fromForm: (v) => v.filter((r) => r.label.trim() || r.value).map((r) => ({ label: r.label.trim() || 'Field', value: r.value })) }, type: 'lines',
  render: ({ value, onChange }) => (
    <Rows value={value} onChange={onChange} blank={() => ({ label: '', value: '' })} addLabel="Add field" render={(row, set, i) => (
      <div className="grid gap-1.5 sm:grid-cols-2">
        <input className="control" aria-label={`Field ${i + 1} name`} placeholder="Name" maxLength={100} value={row.label} onChange={(e) => set({ ...row, label: e.target.value })} {...PRIVATE} />
        <SecretInput id={`custom-${i}`} value={row.value} onChange={(v) => set({ ...row, value: v })} />
      </div>
    )} />
  ),
});
