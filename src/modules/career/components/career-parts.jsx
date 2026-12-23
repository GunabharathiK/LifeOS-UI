import { ExternalLink } from 'lucide-react';
import { Badge } from '../../../shared/components/ui/index.jsx';
import { RESULTS } from '../data.js';

export const ResultBadge = ({ value }) => <Badge tone={RESULTS[value][1]}>{RESULTS[value][0]}</Badge>;

export const External = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-sage-700 underline">{children}<ExternalLink className="size-3.5" aria-hidden /></a>;
