import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { Button } from '../../../shared/components/ui/index.jsx';
import { useAction } from '../../../shared/lib/query.js';
import { repairPush, stored, usePush } from '../use-push.js';

const ASKED = 'push-asked';
const ASK_AGAIN = 7 * 86_400_000;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const TEXT = {
  off: 'Get your reminders on this device, even when the app is closed.',
  denied: "Notifications are blocked, so reminders can't reach this device. Allow them for this site in your browser or phone settings, then reopen the app.",
  unsupported: 'To get reminders on iPhone or iPad, tap Share, then Add to Home Screen, and open the app from there.',
};

/** Offers reminders after login. Browsers only show their permission question after a tap, so it can't open by itself. */
export function NotificationPrompt({ hidden }) {
  const push = usePush();
  const [closed, setClosed] = useState(() => Date.now() - Number(stored.get(ASKED) ?? 0) < ASK_AGAIN);
  const enable = useAction(push.enable, { success: 'Reminders are on for this device' });
  useEffect(() => { repairPush().catch(() => {}); }, []); // tried again the next time the app opens
  if (hidden || closed || !TEXT[push.state] || (push.state === 'unsupported' && !isIos())) return null;
  const close = () => { stored.set(ASKED, String(Date.now())); setClosed(true); };
  return (
    <section aria-label="Reminders on this device" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line/60 bg-sage-50 px-4 py-3 text-sm sm:px-6">
      <p className="flex min-w-0 flex-1 basis-60 items-center gap-3"><BellRing className="size-5 shrink-0 text-sage-700" aria-hidden />{TEXT[push.state]}</p>
      <div className="flex gap-2">
        {push.state === 'off' && <Button size="sm" loading={enable.isPending} onClick={() => enable.mutate()}>Turn on reminders</Button>}
        <Button size="sm" variant="secondary" onClick={close}>Not now</Button>
      </div>
    </section>
  );
}
