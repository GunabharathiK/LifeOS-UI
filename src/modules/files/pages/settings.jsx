import { Card, QueryState } from '../../../shared/components/ui/index.jsx';
import { DriveConnection } from '../components/drive-connection.jsx';
import { useFileSettings } from '../data.js';

export function SettingsPage() {
  const query = useFileSettings();
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2"><DriveConnection />
      <Card title="LifeOS storage"><QueryState query={query}>{(s) => <><dl className="space-y-3 text-sm">{[
        ['Files are kept in', s.storage === 's3' ? 'A private storage bucket' : "A private folder on the server's own disk"], ['Largest file', `${s.maxMb} MB`], ['Space limit', s.quotaMb ? `${s.quotaMb} MB` : 'None'], ['Virus scanning', s.scanning ? 'On' : 'Not set up'], ['Accepted types', s.types.join(', ').toUpperCase()],
      ].map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="shrink-0 text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl><p className="mt-4 text-sm text-muted">These are set in the API's <code>.env</code> and explained in <code>docs/MY-FILES.md in LifeOS-API</code>. Files can only be opened while signed in to LifeOS. They never get a public address.</p></>}</QueryState></Card></div>
  );
}
