import { forwardRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { Loader2, MoreHorizontal, X } from 'lucide-react';
import { cn } from '../../lib/cn.js';

const VARIANTS = {
  primary: 'bg-sage-600 text-white hover:bg-sage-700',
  secondary: 'border border-line bg-surface hover:bg-sand/60',
  ghost: 'hover:bg-sand',
  danger: 'bg-rose text-white hover:bg-rose/90',
};
export const Button = forwardRef(function Button({ variant = 'primary', size, icon: Icon, loading, className, children, type = 'button', disabled, ...props }, ref) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} className={cn(
      'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-55 sm:min-h-10',
      size === 'sm' && 'min-h-9 px-3 sm:min-h-8', VARIANTS[variant], className)} {...props}>
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon && <Icon className="size-4 shrink-0" aria-hidden />}
      {children}
    </button>
  );
});
export const IconButton = forwardRef(function IconButton({ label, icon: Icon, className, iconClass, ...props }, ref) {
  return (
    <button ref={ref} type="button" aria-label={label} title={label} className={cn('relative inline-grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-sand hover:text-ink disabled:opacity-40 sm:size-9', className)} {...props}>
      <Icon className={cn('size-[18px]', iconClass)} aria-hidden />
    </button>
  );
});

export const Card = ({ title, action, className, children, as: As = 'section', ...props }) => (
  <As className={cn('min-w-0 rounded-2xl border border-line/70 bg-surface p-4 shadow-card sm:p-5', className)} {...props}>
    {(title || action) && (
      <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>{action}
      </div>
    )}
    {children}
  </As>
);
const TONES = { neutral: 'bg-sand text-ink', sage: 'bg-sage-100 text-sage-700', sun: 'bg-sun-soft text-sun-ink', rose: 'bg-rose-soft text-rose' };
export const Badge = ({ tone = 'neutral', className, children }) => (
  <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap', TONES[tone], className)}>{children}</span>
);
export const Skeleton = ({ className }) => <div aria-hidden className={cn('animate-pulse rounded-lg bg-sand', className)} />;
export const SkeletonList = ({ rows = 4 }) => <div role="status" aria-label="Loading" className="space-y-2">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>;

export const Empty = ({ icon: Icon, title, children, action, compact }) => (
  <div className={cn('flex flex-col items-center text-center', compact ? 'py-5' : 'py-12')}>
    {Icon && !compact && <Icon className="mb-3 size-8 text-sage-500" strokeWidth={1.5} aria-hidden />}
    <p className="font-medium">{title}</p>
    {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
export const ErrorNote = ({ error, onRetry }) => (
  <div role="alert" className="rounded-xl bg-rose-soft p-4 text-sm text-rose">
    <p>{error.message}</p>
    {onRetry && <button type="button" onClick={onRetry} className="mt-2 font-semibold underline">Try again</button>}
  </div>
);
/** Loading, error, empty and loaded states for one query. */
export function QueryState({ query, empty, isEmpty = (d) => Array.isArray(d) && !d.length, loading, children }) {
  if (query.isPending) return loading ?? <SkeletonList />;
  if (query.isError && !query.data) return <ErrorNote error={query.error} onRetry={query.refetch} />;
  if (empty && isEmpty(query.data)) return empty;
  return children(query.data);
}

export const Progress = ({ value, tone = 'sage', label }) => {
  const v = Math.max(0, Math.min(100, Math.round(value || 0)));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-sand">
      <div className={cn('h-full rounded-full transition-[width]', { sage: 'bg-sage-500', sun: 'bg-sun', rose: 'bg-rose' }[tone])} style={{ width: `${v}%` }} />
    </div>
  );
};
export const Tabs = ({ tabs, value, onChange, label, className }) => (
  <div role="tablist" aria-label={label} className={cn('flex max-w-full gap-1 overflow-x-auto rounded-xl bg-sand p-1', className)}>
    {tabs.map(([id, text]) => (
      <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)}
        className={cn('min-h-9 flex-1 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted', value === id && 'bg-surface text-ink shadow-card')}>{text}</button>
    ))}
  </div>
);
export const PageHeader = ({ title, children, description }) => (
  <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{title}</h1>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
    </div>
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </header>
);

export function Modal({ open = true, onClose, title, description, children, wide }) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/35" />
        <Dialog.Content aria-describedby={undefined} className={cn(
          'fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-2xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-pop',
          'sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-h-[88dvh] sm:w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
              {description && <p className="mt-1 text-sm text-muted">{description}</p>}
            </div>
            <Dialog.Close asChild><IconButton label="Close" icon={X} className="-mt-1.5 -mr-2" /></Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export const Confirm = ({ title, children, confirmLabel = 'Delete', onConfirm, onClose, loading, variant = 'danger' }) => (
  <Modal title={title} onClose={onClose}>
    <div className="text-sm text-muted">{children}</div>
    <div className="mt-6 flex justify-end gap-2">
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button variant={variant} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
    </div>
  </Modal>
);
/** items: [{ label, icon, onSelect, danger }], falsy entries are skipped. */
export const ActionMenu = ({ label = 'More actions', items, trigger }) => (
  <Menu.Root modal={false}>
    <Menu.Trigger asChild>{trigger ?? <IconButton label={label} icon={MoreHorizontal} />}</Menu.Trigger>
    <Menu.Portal>
      <Menu.Content align="end" sideOffset={4} className="z-50 min-w-44 rounded-xl border border-line bg-surface p-1 shadow-pop">
        {items.filter(Boolean).map(({ label: text, icon: Icon, onSelect, danger }) => (
          <Menu.Item key={text} onSelect={onSelect} className={cn('flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm outline-none data-[highlighted]:bg-sand', danger && 'text-rose')}>
            {Icon && <Icon className="size-4" aria-hidden />}{text}
          </Menu.Item>
        ))}
      </Menu.Content>
    </Menu.Portal>
  </Menu.Root>
);
