import { Link } from 'react-router-dom';
import { Shirt } from 'lucide-react';
import { Badge } from '../../../shared/components/ui/index.jsx';
import { fileUrl } from '../../files/index.js';

export const Thumb = ({ item, className = 'size-14' }) => (
  <span title={item.name} className={`grid shrink-0 place-items-center overflow-hidden rounded-xl bg-sage-50 ${className}`}>
    {item.photoId ? <img src={fileUrl(item.photoId)} alt={item.name} loading="lazy" draggable={false} className="size-full object-cover" /> : <Shirt className="size-5 text-sage-500" aria-hidden />}
  </span>
);
export function OutfitSummary({ plan }) {
  if (!plan) return <p className="text-sm text-muted">Not chosen yet. <Link to="/outfits" className="font-medium text-sage-700 underline">Plan an outfit</Link></p>;
  const away = plan.items.filter((i) => !i.available);
  return (
    <div>
      <Link to="/outfits" className="font-medium hover:underline">{plan.name}</Link>
      <div className="mt-2 flex flex-wrap gap-2">{plan.items.map((i) => <Thumb key={i.id} item={i} />)}</div>
      <p className="mt-2 text-sm text-muted">{plan.items.map((i) => i.name).join(', ')}</p>
      {away.length > 0 && <Badge tone="sun" className="mt-2 whitespace-normal">Not available: {away.map((i) => i.name).join(', ')}</Badge>}
    </div>
  );
}
