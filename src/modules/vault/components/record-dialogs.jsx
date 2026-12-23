import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, ExternalLink, Eye, EyeOff, Pencil, ShieldAlert, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { RecordForm } from '../../../shared/components/form/record-form.jsx';
import { Badge, Button, Confirm, IconButton, Modal } from '../../../shared/components/ui/index.jsx';
import { formatInstant } from '../../../shared/lib/dates.js';
import { useUser } from '../../auth/index.js';
import { dropLogin, waitingLogins } from '../handoff.js';
import { findReused } from '../lib/strength.js';
import { categoryName, categoryOptions, TYPES, titleOf } from '../types.js';
import { useVault } from '../vault-context.jsx';
import { FormattedText } from './formatted-text.jsx';
import { copy, masterPassword, StrengthMeter } from './inputs.jsx';
import { ScreenshotFill } from './screenshot-fill.jsx';

const PIN_SECONDS = 20;
const MASK = '••••••••';
const isWebLink = (v) => /^https?:\/\//i.test(v);

export const PinWarning = () => (
  <div role="note" className="mb-4 flex gap-3 rounded-xl bg-sun-soft p-4 text-sm text-sun-ink">
    <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
    <p><strong>Saving an ATM PIN digitally is a risk.</strong> Anyone who learns your master password, or controls this device while you reveal it, could use the PIN with your card. Many banks also refuse fraud claims when a PIN was written down. Memorising it is safest. Never save a UPI PIN.</p>
  </div>
);
const Row = ({ label, children, actions }) => (
  <div className="flex items-start gap-2 border-b border-line/50 py-2.5 last:border-0">
    <div className="min-w-0 flex-1"><dt className="text-xs font-medium text-muted">{label}</dt><dd className="mt-0.5 text-sm break-words">{children}</dd></div>
    {actions && <div className="flex shrink-0">{actions}</div>}
  </div>
);
function DetailRow({ item }) {
  const { label, value, hidden, mask = MASK } = item;
  const [shown, setShown] = useState(!hidden);
  const text = !shown ? <span className="tracking-wide">{mask}</span> : item.formatted ? <FormattedText text={value} /> : <span className={hidden && !item.multiline ? 'font-mono break-all' : 'whitespace-pre-wrap'}>{value}</span>;
  return (
    <Row label={label} actions={<>
      {hidden && <IconButton label={`${shown ? 'Hide' : 'Reveal'} ${label.toLowerCase()}`} icon={shown ? EyeOff : Eye} onClick={() => setShown(!shown)} />}
      {item.copy && <IconButton label={`Copy ${label.toLowerCase()}`} icon={Copy} onClick={() => copy(value, label, { secret: hidden })} />}
      {item.link && isWebLink(value) && <a href={value} target="_blank" rel="noopener noreferrer" aria-label="Open website" title="Open website" className="inline-grid size-11 place-items-center rounded-lg text-muted hover:bg-sand hover:text-ink sm:size-9"><ExternalLink className="size-[18px]" aria-hidden /></a>}
    </>}>
      {text}{item.strength && <StrengthMeter password={value} />}
    </Row>
  );
}
const PIN_FORM = [masterPassword({ autoFocus: true })];
/** Asks for the master password every time, shows the PIN for a few seconds, and never offers to copy it. */
function PinRow({ record }) {
  const { revealPin } = useVault();
  const [asking, setAsking] = useState(false);
  const [pin, setPin] = useState(null);
  useEffect(() => { if (!pin) return undefined; const t = setTimeout(() => setPin(null), PIN_SECONDS * 1000); return () => clearTimeout(t); }, [pin]);
  return (
    <Row label="ATM PIN" actions={<IconButton label={pin ? 'Hide ATM PIN' : 'Reveal ATM PIN'} icon={pin ? EyeOff : Eye} onClick={() => (pin ? setPin(null) : setAsking(!asking))} />}>
      {pin ? <><span className="font-mono text-base">{pin}</span> <span className="text-xs text-muted">Hides after {PIN_SECONDS} seconds</span></> : '••••'}
      {asking && <div className="mt-3 rounded-xl border border-line p-3"><RecordForm fields={PIN_FORM} submitLabel="Reveal PIN" onCancel={() => setAsking(false)} onSubmit={async ({ password }) => { setPin(await revealPin(record, password)); setAsking(false); }} /></div>}
    </Row>
  );
}
function View({ record, onEdit, onDelete, onClose }) {
  const vault = useVault(); const { timezone } = useUser();
  const { id, type, data, favorite } = record; const t = TYPES[type];
  const reused = useMemo(() => (type === 'login' ? findReused(vault.records).get(id) : null), [vault.records, id, type]);
  const { markAccessed } = vault;
  useEffect(() => { markAccessed(id); }, [id, markAccessed]);
  const category = categoryName(record, vault.categories);
  return (
    <Modal title={titleOf(record)} description={t.label} onClose={onClose}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {category && <Badge tone="sage">{category}</Badge>}
        <IconButton label={favorite ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={favorite} icon={Star} iconClass={favorite ? 'fill-sun text-sun' : ''} onClick={() => vault.setFavorite(id, !favorite).catch((e) => toast.error(e.message))} />
        <div className="ml-auto flex gap-1">
          {data && <Button size="sm" variant="secondary" icon={Pencil} onClick={onEdit}>Edit</Button>}
          <Button size="sm" variant="ghost" className="text-rose" icon={Trash2} onClick={onDelete}>Delete</Button>
        </div>
      </div>
      {reused && <p className="mb-2 rounded-lg bg-sun-soft p-3 text-sm text-sun-ink">This password is also used for {reused.join(', ')}. Give each site its own.</p>}
      {data ? <dl>{t.details(data).filter((d) => d.value).map((d, i) => (d.pin ? <PinRow key="pin" record={record} /> : <DetailRow key={i} item={d} />))}</dl>
        : <p className="rounded-lg bg-rose-soft p-3 text-sm text-rose">This record could not be decrypted. It was damaged or changed outside the vault. Restoring a backup may bring it back.</p>}
      <p className="mt-4 text-xs text-muted">Created {formatInstant(record.createdAt, timezone)}. Updated {formatInstant(record.updatedAt, timezone)}.</p>
    </Modal>
  );
}
function Editor({ type, record, item, onClose }) {
  const vault = useVault(); const navigate = useNavigate(); const t = TYPES[type];
  const options = categoryOptions(type, vault.categories);
  const fields = t.fields({ record, options });
  // A deleted custom category must not stay selected invisibly.
  const [initial, setInitial] = useState(() => (record ? { ...record.data, category: options.some(([id]) => id === record.data.category) ? record.data.category : null } : { category: options[0]?.[0] }));
  const form = useRef(null); const [fills, setFills] = useState(0);
  // Only what was found is filled in, and anything already typed is kept.
  const fill = (found) => { setInitial((v) => ({ ...v, ...Object.fromEntries(Object.entries(found).filter(([, x]) => x)) })); setFills((n) => n + 1); };
  useEffect(() => { if (fills) form.current?.querySelector('form input')?.focus(); }, [fills]); // the website name comes first
  const submit = async ({ newPin, removePin, password, ...values }) => {
    if (type === 'bank') await vault.saveRecord(type, record, values, removePin ? { remove: true } : newPin ? { value: newPin, password } : undefined);
    else await vault.saveRecord(type, record, { ...values, ...(password !== undefined && { password }) });
    toast.success('Saved'); onClose();
    item?.onSaved?.();
  };
  return (
    <Modal title={`${record ? 'Edit' : 'Add'} ${t.noun}`} onClose={onClose}>
      {type === 'bank' && <PinWarning />}
      {type === 'login' && !record && <ScreenshotFill onFound={fill} file={item?.file} onDecline={item?.onDecline && (() => { item.onDecline(); onClose(); navigate('/upload'); })} />}
      <div ref={form}><RecordForm fields={fields} record={initial} resetKey={fills} onCancel={onClose} onSubmit={submit} /></div>
    </Modal>
  );
}
/** The form for a login screenshot that is waiting, if there is one. */
export function nextLogin() { const [item] = waitingLogins(); return item ? { mode: 'new', type: 'login', item } : null; }
/** state: { mode: 'view', id } | { mode: 'edit', id } | { mode: 'new', type, item? } | null. Kept out of the address bar and history. */
export function RecordDialogs({ state, setState }) {
  const vault = useVault(); const [deleting, setDeleting] = useState(false);
  const close = () => setState(null);
  if (!state) return null;
  if (state.mode === 'new') return <Editor key={state.item?.id ?? 'new'} type={state.type} item={state.item} onClose={() => { if (state.item) dropLogin(state.item.id); setState(nextLogin()); }} />;
  const record = vault.records.find((r) => r.id === state.id);
  if (!record) return null;
  if (state.mode === 'edit') return <Editor key={record.id} type={record.type} record={record} onClose={() => setState({ mode: 'view', id: record.id })} />;
  if (state.mode === 'delete') {
    const remove = async () => {
      setDeleting(true);
      try { await vault.removeRecord(record.id); toast.success('Deleted'); close(); } catch (e) { toast.error(e.message); } finally { setDeleting(false); }
    };
    return <Confirm title={`Delete ${titleOf(record)}?`} loading={deleting} onClose={() => setState({ mode: 'view', id: record.id })} onConfirm={remove}>This permanently deletes the {TYPES[record.type].noun}. Only a backup could bring it back.</Confirm>;
  }
  return <View record={record} onClose={close} onEdit={() => setState({ mode: 'edit', id: record.id })} onDelete={() => setState({ mode: 'delete', id: record.id })} />;
}
