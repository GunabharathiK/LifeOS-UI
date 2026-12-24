import { Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { LogOut, Menu as MenuIcon, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings, WifiOff, X } from 'lucide-react';
import { toast } from 'sonner';
import { AuthContext } from '../../modules/auth/index.js';
import { NotificationPrompt } from '../../modules/notifications/index.js';
import { MODULES } from '../modules.js';
import { cn } from '../../shared/lib/cn.js';
import { ActionMenu, Button, IconButton, SkeletonList } from '../../shared/components/ui/index.jsx';
import { ErrorBoundary } from './error-boundary.jsx';
import { QUICK_ACTIONS, QuickDialog } from './quick-add.jsx';
import { SearchDialog } from './search-dialog.jsx';
import { useContext } from 'react';

const subscribeOnline = (cb) => { window.addEventListener('online', cb); window.addEventListener('offline', cb); return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); }; };
const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine);

function NavItem({ to, label, icon: Icon, collapsed, onClick }) {
  return (
    <NavLink to={to} end={to === '/'} onClick={onClick} title={collapsed ? label : undefined} aria-label={collapsed ? label : undefined} className={({ isActive }) => cn(
      'flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted hover:bg-sand/70 hover:text-ink', collapsed && 'justify-center px-0',
      isActive && 'bg-sage-100 text-sage-700 hover:bg-sage-100 hover:text-sage-700')}>
      <Icon className="size-[18px] shrink-0" aria-hidden />{!collapsed && <span className="truncate">{label}</span>}
    </NavLink>
  );
}
const NavList = ({ collapsed, onNavigate }) => (
  <>
    <nav aria-label="Main" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">{MODULES.map((m) => <NavItem key={m.name} to={m.path} label={m.label} icon={m.icon} collapsed={collapsed} onClick={onNavigate} />)}</nav>
    <div className="border-t border-line/70 p-3"><NavItem to="/settings" label="Settings" icon={Settings} collapsed={collapsed} onClick={onNavigate} /></div>
  </>
);
const Brand = ({ collapsed }) => <Link to="/" className="flex items-center gap-2.5 font-semibold"><img src="/icon.svg" alt="My Life Organizer" className="size-8" />{!collapsed && 'My Life Organizer'}</Link>;
const initialCollapsed = () => { try { return localStorage.getItem('sidebar') === 'collapsed'; } catch { return false; } };

export function Shell({ notifications }) {
  const { user, signOut } = useContext(AuthContext);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [drawer, setDrawer] = useState(false);
  const [searching, setSearching] = useState(false);
  const [quick, setQuick] = useState(null);
  const online = useOnline();
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(true); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem('sidebar', c ? 'open' : 'collapsed'); } catch { /* private mode */ } return !c; });
  const quickItems = QUICK_ACTIONS.map((a) => ({ label: a.label, icon: a.icon, onSelect: () => (a.to ? navigate(a.to) : setQuick(a.id)) }));
  const bottom = MODULES.filter((m) => m.bottom);
  const half = Math.ceil(bottom.length / 2);
  const tab = (m) => (
    <NavLink key={m.name} to={m.path} end={m.path === '/'} className={({ isActive }) => cn('flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium text-muted', isActive && 'text-sage-700')}>
      <m.icon className="size-5" aria-hidden />{m.shortLabel ?? m.label}
    </NavLink>
  );
  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only z-50 rounded-lg bg-surface p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <aside className={cn('sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line/70 bg-surface lg:flex', collapsed ? 'w-[4.5rem]' : 'w-64')}>
        <div className={cn('flex h-16 items-center px-4', collapsed && 'justify-center px-0')}><Brand collapsed={collapsed} /></div>
        <NavList collapsed={collapsed} />
      </aside>
      <Dialog.Root open={drawer} onOpenChange={setDrawer}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/35 lg:hidden" />
          <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
            <Dialog.Title className="sr-only">All sections</Dialog.Title>
            <div className="flex h-16 items-center justify-between px-4"><Brand /><Dialog.Close asChild><IconButton label="Close menu" icon={X} /></Dialog.Close></div>
            <NavList onNavigate={() => setDrawer(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b border-line/60 bg-paper px-3 sm:h-16 sm:gap-2 sm:px-6">
          <IconButton label="Open menu" icon={MenuIcon} className="lg:hidden" onClick={() => setDrawer(true)} />
          <IconButton label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} icon={collapsed ? PanelLeftOpen : PanelLeftClose} className="hidden lg:inline-grid" onClick={toggle} />
          <button type="button" onClick={() => setSearching(true)} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-muted sm:max-w-sm">
            <Search className="size-4 shrink-0" aria-hidden /><span className="truncate">Search</span><kbd className="ml-auto hidden text-xs sm:block">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-1">
            <div className="hidden sm:block"><ActionMenu items={quickItems} trigger={<Button icon={Plus}>Add</Button>} /></div>
            {notifications}
            <ActionMenu items={[{ label: 'Settings', icon: Settings, onSelect: () => navigate('/settings') }, { label: 'Log out', icon: LogOut, onSelect: () => signOut().catch((e) => toast.error(e.message)) }]}
              trigger={<button type="button" aria-label="Your account" className="grid size-10 place-items-center rounded-full bg-sage-100 text-sm font-semibold text-sage-700">{user.name.trim()[0].toUpperCase()}</button>} />
          </div>
        </header>
        {!online && <p role="status" className="flex items-center justify-center gap-2 bg-sun-soft px-4 py-2 text-sm text-sun-ink"><WifiOff className="size-4" aria-hidden />You're offline. You can read what's already open, but changes can't be saved.</p>}
        <NotificationPrompt hidden={!online || location.pathname === '/settings'} />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-28 outline-none sm:px-6 sm:py-7 lg:pb-10">
          <ErrorBoundary resetKey={location.pathname}><Suspense fallback={<SkeletonList rows={5} />}><Outlet /></Suspense></ErrorBoundary>
        </main>
      </div>
      <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-30 flex items-center border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {bottom.slice(0, half).map(tab)}
        <div className="px-1"><ActionMenu items={quickItems} trigger={<button type="button" aria-label="Add" className="grid size-12 place-items-center rounded-full bg-sage-600 text-white"><Plus className="size-6" aria-hidden /></button>} /></div>
        {bottom.slice(half).map(tab)}
      </nav>
      {searching && <SearchDialog onClose={() => setSearching(false)} />}
      {quick && <QuickDialog id={quick} onClose={() => setQuick(null)} />}
    </div>
  );
}
