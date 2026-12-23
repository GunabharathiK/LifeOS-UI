import { useEffect, useRef, useState } from 'react';
import { ScanText } from 'lucide-react';
import { Button } from '../../../shared/components/ui/index.jsx';
import { cn } from '../../../shared/lib/cn.js';

/** Fills a new login from a screenshot. The reader is loaded only when it is used. */
export function ScreenshotFill({ onFound, file: given, onDecline }) {
  const input = useRef(null); const alive = useRef(true); const busy = useRef(false);
  const [state, setState] = useState({}); const [picture, setPicture] = useState(null); const [over, setOver] = useState(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture); }, [picture]);
  const read = async (file) => {
    if (!file || busy.current) return;
    busy.current = true; setPicture(null); setState({ busy: true });
    try {
      const { readLogin } = await import('../lib/read-login.js');
      const { unsure, ...found } = await readLogin(file);
      if (!alive.current) return;
      const names = [['username', 'username'], ['email', 'email'], ['password', 'password']].filter(([k]) => found[k]).map(([, n]) => n);
      if (!names.length) { setState({ error: 'No username or password was found. Crop the picture to just those boxes, or type them in.' }); return; }
      setPicture(URL.createObjectURL(file)); setState({ names, hasPassword: !!found.password, unsure }); onFound(found);
    } catch (e) { if (alive.current) setState({ error: e.message }); } finally { busy.current = false; }
  };
  const latest = useRef(read); latest.current = read;
  useEffect(() => { if (given) latest.current(given); }, [given]);
  useEffect(() => {
    const paste = (e) => { const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/')); if (file) { e.preventDefault(); latest.current(file); } };
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, []);
  return (
    <section aria-label="Fill from a screenshot" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); }}
      className={cn('mb-5 rounded-xl border border-dashed border-sage-300 bg-sage-50 p-4 text-sm', over && 'border-sage-600 bg-sage-100')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-52"><span className="block font-semibold">Fill from a screenshot</span><span className="text-muted">Choose, drop or paste a picture. It is read in this browser and never uploaded.</span></p>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Choose a login screenshot" className="sr-only" tabIndex={-1} onChange={(e) => { read(e.target.files[0]); e.target.value = ''; }} />
        <Button size="sm" variant="secondary" icon={ScanText} loading={state.busy} onClick={() => input.current.click()}>{state.busy ? 'Reading' : 'Choose picture'}</Button>
      </div>
      {state.error && <p role="alert" className="mt-3 text-rose">{state.error}</p>}
      {onDecline && !state.busy && <p className="mt-3 text-muted">Not a login? <button type="button" className="font-medium text-sage-700 underline" onClick={onDecline}>Read it with Smart Upload</button></p>}
      {state.names && (
        <div className="mt-3 border-t border-line pt-3">
          <p role="status"><span className="font-semibold">Filled in: {state.names.join(' and ')}.</span> Now enter the website name.</p>
          {!state.hasPassword && <p className="mt-1 text-sun-ink">No password was found in the picture. Dots can&apos;t be read, so show the password before taking the screenshot.</p>}
          {state.unsure.length > 0 && <p className="mt-1 font-medium text-sun-ink">Some characters in the {state.unsure.join(' and ')} were hard to read.</p>}
          <p className="mt-1 text-muted">Compare every character with the picture before saving{state.hasPassword && ' (the eye shows the password)'}. 1, l and I, 0 and O, and capitals like x and X are easy to mix up.</p>
          {picture && <img src={picture} alt="Your screenshot, to compare" className="mt-3 max-h-48 max-w-full rounded-lg border border-line object-contain" />}
        </div>
      )}
    </section>
  );
}
