/** Simple formatting drawn as React elements. Text is never treated as HTML. */
const INLINE = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/;
const inline = (text) => text.split(INLINE).map((part, i) => {
  if (/^\*\*.+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
  if (/^\*[^*].*\*$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
  if (/^`.+`$/.test(part)) return <code key={i} className="rounded bg-sand px-1 font-mono text-[0.9em]">{part.slice(1, -1)}</code>;
  return part;
});
const kindOf = (line) => (/^#{1,3} /.test(line) ? 'heading' : /^[-*] /.test(line) ? 'ul' : /^\d+\. /.test(line) ? 'ol' : 'text');

export function FormattedText({ text }) {
  const blocks = [];
  for (const line of text.split('\n')) {
    const kind = kindOf(line); const last = blocks.at(-1);
    if (kind !== 'heading' && last?.kind === kind) last.lines.push(line); else blocks.push({ kind, lines: [line] });
  }
  return (
    <div className="space-y-2 break-words">{blocks.map(({ kind, lines }, i) => {
      if (kind === 'heading') return <h3 key={i} className="font-semibold">{inline(lines[0].replace(/^#+ /, ''))}</h3>;
      if (kind === 'text') return <p key={i} className="whitespace-pre-wrap">{inline(lines.join('\n'))}</p>;
      const List = kind;
      return <List key={i} className={kind === 'ul' ? 'list-disc pl-5' : 'list-decimal pl-5'} start={kind === 'ol' ? parseInt(lines[0], 10) : undefined}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^([-*]|\d+\.) /, ''))}</li>)}</List>;
    })}</div>
  );
}
