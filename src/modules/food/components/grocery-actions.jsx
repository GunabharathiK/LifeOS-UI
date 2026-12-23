import { Copy, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../../shared/components/ui/index.jsx';
import { api } from '../../../shared/lib/api.js';
import { useAction } from '../../../shared/lib/query.js';

const added = (r) => (r.added ? `${r.added} ${r.added === 1 ? 'item' : 'items'} added to your grocery list` : 'Your grocery list already has these');
export function GroceryActions({ rows, range }) {
  const need = rows.filter((r) => !r.inPantry);
  const send = useAction(() => api.post('/shopping/from-meals', range), { success: added });
  const copy = async () => {
    try { await navigator.clipboard.writeText(need.map((r) => `${r.name}${r.quantity === null ? '' : `: ${r.quantity} ${r.unit}`.trimEnd()}`).join('\n')); toast.success('List copied'); }
    catch { toast.error("Your browser didn't allow copying"); }
  };
  return <div className="mt-4 flex flex-wrap gap-2"><Button icon={ShoppingBag} disabled={!need.length} loading={send.isPending} onClick={() => send.mutate()}>Add to shopping list</Button><Button variant="secondary" icon={Copy} disabled={!need.length} onClick={copy}>Copy list</Button></div>;
}
