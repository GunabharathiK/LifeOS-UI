import { Link } from 'react-router-dom';
import { FileUp } from 'lucide-react';

/** Opens Smart Upload from a module. `as` tells it which kind of document to expect. */
export const UploadLink = ({ as, children }) => (
  <Link to={`/upload${as ? `?as=${as}` : ''}`} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold whitespace-nowrap hover:bg-sand/60 sm:min-h-10"><FileUp className="size-4" aria-hidden />{children}</Link>
);
