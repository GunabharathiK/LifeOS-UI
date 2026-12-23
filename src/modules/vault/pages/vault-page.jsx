import { useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { History as HistoryIcon, LayoutDashboard, Lock, LockOpen, Plus, Search, Settings, WandSparkles } from 'lucide-react';
import { ActionMenu, Button, Card, Empty, ErrorNote, PageHeader, SkeletonList } from '../../../shared/components/ui/index.jsx';
import { cn } from '../../../shared/lib/cn.js';
import { Generator } from '../components/inputs.jsx';
import { nextLogin, RecordDialogs } from '../components/record-dialogs.jsx';
import { RecordCards } from '../components/record-list.jsx';
import { matches, TYPE_LIST } from '../types.js';
import { useVault, VaultProvider } from '../vault-context.jsx';
import { LockPage, RecoveryKeyPage, SetupPage } from './lock-page.jsx';
import { Overview } from './overview.jsx';
import { Records } from './records.jsx';
import { History, Security } from './security.jsx';

const TITLE = 'Password & Secrets Vault';
const NAV = [
  ['', 'Overview', LayoutDashboard], ...TYPE_LIST.map((t) => [t.path, t.label, t.icon]),
  ['generator', 'Password generator', WandSparkles], ['security', 'Security & backup', Settings], ['activity', 'Activity', HistoryIcon],
];
const SideNav = () => (
  <nav aria-label="Vault sections" className="mb-5 flex gap-1 overflow-x-auto pb-1 lg:sticky lg:top-20 lg:mb-0 lg:w-52 lg:shrink-0 lg:flex-col lg:self-start lg:overflow-visible">
    {NAV.map(([path, label, Icon]) => (
      <NavLink key={path} to={`/vault${path && `/${path}`}`} end className={({ isActive }) => cn('flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted hover:bg-sand/70 hover:text-ink lg:min-h-10', isActive && 'bg-sage-100 text-sage-700 hover:bg-sage-100 hover:text-sage-700')}><Icon className="size-4 shrink-0" aria-hidden />{label}</NavLink>
    ))}
  </nav>
);
function OpenVault() {
  const vault = useVault();
  const [q, setQ] = useState(''); const [dialog, setDialog] = useState(nextLogin);
  const open = (id) => setDialog({ mode: 'view', id }); const add = (type) => setDialog({ mode: 'new', type });
  const found = q.trim() ? vault.records.filter((r) => matches(r, q)) : null;
  return (
    <>
      <PageHeader title={TITLE} description={<span className="inline-flex items-center gap-1.5 font-medium text-sage-700"><LockOpen className="size-4" aria-hidden />Unlocked. Locks after {vault.info.autoLockMinutes} min without activity.</span>}>
        <ActionMenu items={TYPE_LIST.map((t) => ({ label: `Add ${t.noun}`, icon: t.icon, onSelect: () => add(t.type) }))} trigger={<Button variant="secondary" icon={Plus}>Quick add</Button>} />
        <Button icon={Lock} onClick={vault.lock}>Lock vault</Button>
      </PageHeader>
      <label className="relative mb-5 block"><span className="sr-only">Search the vault</span><Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input type="search" className="control pl-9" placeholder="Search names, usernames, notes…" autoComplete="off" spellCheck={false} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="lg:flex lg:gap-6">
        <SideNav />
        <div className="min-w-0 flex-1">
          <Routes>
            <Route index element={!found ? <Overview onOpen={open} /> : found.length ? <RecordCards records={found} onOpen={open} /> : <Card><Empty title="Nothing matches">Passwords, PINs and other secret values are not searched.</Empty></Card>} />
            {TYPE_LIST.map((t) => <Route key={t.type} path={t.path} element={<Records key={t.type} type={t.type} q={q.trim()} onOpen={open} onAdd={() => add(t.type)} />} />)}
            <Route path="generator" element={<Card title="Password generator" className="max-w-lg"><Generator /><p className="mt-4 text-xs text-muted">Made in this browser with secure randomness. Nothing is saved unless you put it in a record.</p></Card>} />
            <Route path="security" element={<Security />} />
            <Route path="activity" element={<History />} />
            <Route path="*" element={<Navigate to="/vault" replace />} />
          </Routes>
        </div>
      </div>
      <RecordDialogs state={dialog} setState={setDialog} />
    </>
  );
}
function Gate() {
  const { status, error, retry, newRecoveryKey } = useVault();
  if (status === 'setup') return <SetupPage />;
  if (status === 'locked') return <LockPage />;
  if (status === 'unlocked') return newRecoveryKey ? <RecoveryKeyPage /> : <OpenVault />;
  return (
    <>
      <PageHeader title={TITLE} />
      {status === 'loading' && <SkeletonList />}
      {status === 'error' && <ErrorNote error={error} onRetry={retry} />}
      {status === 'unsupported' && <ErrorNote error={{ message: 'The vault needs a secure connection. Open LifeOS over HTTPS, or on this computer through localhost.' }} />}
    </>
  );
}
export const VaultPage = () => <VaultProvider><Gate /></VaultProvider>;
