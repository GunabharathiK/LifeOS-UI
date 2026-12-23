import { useState } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '../../../shared/components/ui/index.jsx';
import { useGet } from '../../../shared/lib/query.js';

const GROUPS = [
  ['Skin', ['Skincare', 'Face wash', 'Moisturizer', 'Sunscreen']],
  ['Hair', ['Haircare', 'Hair shampoo', 'Hair serum', 'Hair mask', 'Hair color', 'Hair color mask', 'Oil', 'Haircut']],
  ['Body and grooming', ['Body care', 'Grooming', 'Beard trim', 'Underarm', 'Private area', 'Personal hygiene']],
];
const BUILT_IN = GROUPS.flatMap(([, names]) => names);
const ADD = '__add';

/** The built-in categories, the person's own ones already used on a routine or product, and a way to type a new one. */
function CategoryPicker({ id, value, onChange }) {
  const [previous, setPrevious] = useState(null); // the choice to go back to while typing a new one
  const routines = useGet('/routines', { module: 'beauty' });
  const products = useGet('/beauty/products');
  const used = [...(routines.data ?? []), ...(products.data ?? [])].map((r) => r.category);
  const own = [...new Set(previous === null ? [...used, value] : used)].filter((c) => c && !BUILT_IN.includes(c)).sort((a, b) => a.localeCompare(b));
  if (previous !== null) {
    const reuse = () => { const same = [...BUILT_IN, ...own].find((c) => c.toLowerCase() === value.trim().toLowerCase()); if (same) onChange(same); };
    return (
      <div className="flex items-center gap-1">
        <input id={id} autoFocus className="control min-w-0 flex-1" autoComplete="off" maxLength={50} placeholder="Your category" value={value} onChange={(e) => onChange(e.target.value)} onBlur={reuse} />
        <IconButton label="Back to the category list" icon={X} onClick={() => { onChange(previous); setPrevious(null); }} />
      </div>
    );
  }
  const options = (names) => names.map((c) => <option key={c} value={c}>{c}</option>);
  return (
    <select id={id} className="control" value={value} onChange={(e) => { if (e.target.value === ADD) { setPrevious(value); onChange(''); } else onChange(e.target.value); }}>
      {!value && <option value="">Choose…</option>}
      {own.length > 0 && <optgroup label="Your categories">{options(own)}</optgroup>}
      {GROUPS.map(([label, names]) => <optgroup key={label} label={label}>{options(names)}</optgroup>)}
      <option value={ADD}>+ Add your own…</option>
    </select>
  );
}
export const beautyCategoryField = { name: 'category', label: 'Category', required: true, max: 50, default: 'Skincare', half: true, render: (props) => <CategoryPicker {...props} /> };
