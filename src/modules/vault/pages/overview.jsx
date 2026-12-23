import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { Card } from '../../../shared/components/ui/index.jsx';
import { RecordRows } from '../components/record-list.jsx';
import { findReused, isWeak } from '../lib/strength.js';
import { categoryName, TYPE_LIST } from '../types.js';
import { useVault } from '../vault-context.jsx';

const latest = (records, key) => records.filter((r) => r[key]).sort((a, b) => (a[key] < b[key] ? 1 : -1)).slice(0, 5);

function Health({ records }) {
  const logins = records.filter((r) => r.type === 'login' && r.data);
  const weak = useMemo(() => logins.filter((r) => isWeak(r.data.password)).length, [records]); // eslint-disable-line react-hooks/exhaustive-deps
  const reused = useMemo(() => findReused(records).size, [records]);
  const good = !weak && !reused; const Icon = good ? ShieldCheck : ShieldAlert;
  if (!logins.length) return <p className="py-3 text-sm text-muted">Weak and reused passwords will be pointed out here.</p>;
  return (
    <div className="flex gap-3 text-sm"><Icon className={good ? 'size-6 shrink-0 text-sage-600' : 'size-6 shrink-0 text-sun-ink'} aria-hidden />
      <div>{good ? <p>No weak or reused passwords.</p> : <>{weak > 0 && <p>{weak} weak {weak === 1 ? 'password' : 'passwords'}</p>}{reused > 0 && <p>{reused} logins share a password with another</p>}<Link to="/vault/passwords" className="mt-1 inline-block font-medium text-sage-700 underline">Review passwords</Link></>}
        <p className="mt-1 text-xs text-muted">Checked in this browser only.</p></div></div>
  );
}
export function Overview({ onOpen }) {
  const { records, categories } = useVault();
  const byCategory = useMemo(() => {
    const counts = new Map();
    for (const r of records) { const name = categoryName(r, categories); if (!name) continue; const path = TYPE_LIST.find((t) => t.type === r.type).path; const key = `${path}|${name}`; counts.set(key, { name, path, key, n: (counts.get(key)?.n ?? 0) + 1 }); }
    return [...counts.values()].sort((a, b) => b.n - a.n);
  }, [records, categories]);
  const damaged = records.filter((r) => !r.data).length;
  return (
    <div className="space-y-4">
      {damaged > 0 && <p role="note" className="rounded-xl bg-rose-soft p-4 text-sm text-rose">{damaged} {damaged === 1 ? 'record' : 'records'} could not be decrypted. Open the section to see which.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">{TYPE_LIST.map(({ type, path, label, icon: Icon }) => (
        <li key={type}><Link to={`/vault/${path}`} className="block h-full rounded-2xl border border-line/70 bg-surface p-4 shadow-card hover:border-sage-300"><Icon className="size-5 text-sage-600" aria-hidden /><span className="mt-2 block text-2xl font-semibold tabular-nums">{records.filter((r) => r.type === type).length}</span><span className="text-sm text-muted">{label}</span></Link></li>
      ))}</ul>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Favourites"><RecordRows records={records.filter((r) => r.favorite).slice(0, 8)} onOpen={onOpen} none="Star a record to keep it here." /></Card>
        <Card title="Password health"><Health records={records} /></Card>
        <Card title="Recently added"><RecordRows records={latest(records, 'createdAt')} when="createdAt" onOpen={onOpen} none="Nothing added yet." /></Card>
        <Card title="Recently opened"><RecordRows records={latest(records, 'lastAccessedAt')} when="lastAccessedAt" onOpen={onOpen} none="Nothing opened yet." /></Card>
        {byCategory.length > 0 && <Card title="By category" className="lg:col-span-2"><ul className="flex flex-wrap gap-2">{byCategory.map(({ key, name, path, n }) => <li key={key}><Link to={`/vault/${path}`} state={{ category: name }} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-sand px-3 text-sm font-medium hover:bg-sage-100">{name}<span className="text-muted tabular-nums">{n}</span></Link></li>)}</ul></Card>}
      </div>
    </div>
  );
}
