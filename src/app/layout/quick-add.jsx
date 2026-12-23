import { Briefcase, CalendarClock, FileUp, FolderUp, ListPlus, ReceiptText } from 'lucide-react';
import { Suspense, lazy } from 'react';

// Loaded when first opened, so forms don't slow down the first screen.
const TransactionDialog = lazy(() => import('../../modules/finance/index.js').then((m) => ({ default: m.TransactionDialog })));
const TaskDialog = lazy(() => import('../../modules/tasks/index.js').then((m) => ({ default: m.TaskDialog })));

/** Shortcuts in the Add menu: either opens a dialog here (id) or goes to a page (to). */
export const QUICK_ACTIONS = [{ id: 'task', label: 'New task', icon: ListPlus }, { id: 'expense', label: 'New expense', icon: ReceiptText }, { id: 'interview', label: 'New interview', icon: CalendarClock, to: '/career/interviews?new=1' }, { id: 'application', label: 'New job application', icon: Briefcase, to: '/career?new=1' }, { id: 'upload', label: 'Upload a document', icon: FileUp, to: '/upload' }, { id: 'file', label: 'Store a file', icon: FolderUp, to: '/files/uploads' }];
export function QuickDialog({ id, onClose }) {
  const Dialog = { task: TaskDialog, expense: TransactionDialog }[id];
  return Dialog ? <Suspense fallback={null}><Dialog onClose={onClose} /></Suspense> : null;
}
