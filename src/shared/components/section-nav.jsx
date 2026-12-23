import { NavLink } from 'react-router-dom';
import { cn } from '../lib/cn.js';

/** links: [address, text, deep]. A deep link also stays marked on the pages below it. */
export const SectionNav = ({ label, links }) => (
  <nav aria-label={label} className="mb-5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line">
    {links.map(([to, text, deep]) => (
      <NavLink key={to} to={to} end={!deep} className={({ isActive }) => cn('-mb-px min-h-11 border-b-2 border-transparent px-3 py-2.5 text-sm font-medium whitespace-nowrap text-muted hover:text-ink', isActive && 'border-sage-600 text-ink')}>{text}</NavLink>
    ))}
  </nav>
);
