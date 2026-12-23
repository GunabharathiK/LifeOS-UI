import { useId, useMemo, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { api } from '../../lib/api.js';
import { cn } from '../../lib/cn.js';
import { useAction } from '../../lib/query.js';
import { Button, Modal } from '../ui/index.jsx';
import { Checklist, Lines, Recurrence, Reminders, Switch, Weekdays } from './controls.jsx';
import { createResolver, toFormValues } from './fields.js';

const INPUT = { text: 'text', email: 'email', url: 'url', date: 'date', time: 'time', month: 'month', number: 'number', money: 'text' };
const CUSTOM = { weekdays: Weekdays, reminders: Reminders, recurrence: Recurrence, lines: Lines, checklist: Checklist };

export function FieldControl({ field: f, id, invalid, value, onChange, onBlur, inputRef }) {
  const type = f.type ?? 'text';
  const common = { id, ref: inputRef, onBlur, 'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? `${id}-error` : undefined };
  if (f.render) return f.render({ value, onChange, id, field: f });
  if (type === 'switch') return <Switch id={id} label={f.label} checked={value} onChange={onChange} />;
  if (CUSTOM[type]) { const C = CUSTOM[type]; return <C id={id} value={value} onChange={onChange} addLabel={f.addLabel} label={f.label} />; }
  if (type === 'textarea') return <textarea {...common} rows={f.rows ?? 3} className="control" value={value} onChange={(e) => onChange(e.target.value)} />;
  if (type === 'select') {
    return (
      <select {...common} className="control" value={value} onChange={(e) => onChange(e.target.value)}>
        {(!f.required || !value) && <option value="">{f.placeholder ?? (f.required ? 'Choose…' : 'None')}</option>}
        {f.options.map((o) => { const [v, text] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{text}</option>; })}
      </select>
    );
  }
  return <input {...common} type={INPUT[type]} inputMode={type === 'money' ? 'decimal' : undefined} step={type === 'number' ? 'any' : undefined} list={f.suggestions ? `${id}-list` : undefined}
    placeholder={f.placeholder ?? (type === 'money' ? '0.00' : undefined)} autoComplete={f.autoComplete ?? 'off'} className="control" value={value} onChange={(e) => onChange(e.target.value)} />;
}

/** Renders fields, validates, submits, and shows server validation errors next to the right field. */
export function RecordForm({ fields, record, onSubmit, submitLabel = 'Save', onCancel, check, footer, resetKey }) {
  const uid = useId();
  const defaults = useMemo(() => toFormValues(fields, record), [record, resetKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const { control, handleSubmit, setError, watch, setValue, formState: { errors, isSubmitting } } = useForm({ values: defaults, resolver: createResolver(fields, check), resetOptions: { keepDirtyValues: true } });
  const values = watch();
  const submit = handleSubmit(async (data) => {
    try { await onSubmit(data); }
    catch (err) {
      const known = (err.details?.length ? err.details : []).filter((d) => fields.some((f) => f.name === d.field?.split('.')[0]));
      known.forEach((d) => setError(d.field.split('.')[0], { message: d.message }));
      if (!known.length) setError('root', { message: err.message });
    }
  });
  return (
    <form onSubmit={(e) => { e.stopPropagation(); return submit(e); }} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        {fields.filter((f) => !f.when || f.when(values)).map((f) => {
          const id = `${uid}-${f.name}`;
          const error = errors[f.name];
          const inline = f.type === 'switch';
          return (
            <div key={f.name} className={cn('min-w-0', !f.half && 'col-span-2', inline && 'flex items-center justify-between gap-4')}>
              <div className={cn('flex flex-wrap items-baseline justify-between gap-x-2', !inline && 'mb-1.5')}><label htmlFor={id} className="block text-sm font-medium">{f.label}{f.required && <span className="text-rose" aria-hidden> *</span>}</label>{f.badge}</div>
              <Controller name={f.name} control={control} render={({ field }) => (
                <FieldControl field={f} id={id} invalid={!!error} value={field.value} onBlur={field.onBlur} inputRef={field.ref}
                  onChange={(v) => { field.onChange(v); f.onChange?.(v, setValue, values); }} />
              )} />
              {f.suggestions && <datalist id={`${id}-list`}>{f.suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
              {f.hint && !error && <p className="mt-1 text-xs text-muted">{f.hint}</p>}
              {error && <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-rose">{error.message}</p>}
            </div>
          );
        })}
      </div>
      {errors.root && <p role="alert" className="rounded-lg bg-rose-soft p-3 text-sm text-rose">{errors.root.message}</p>}
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {footer}
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" loading={isSubmitting}>{submitLabel}</Button>
      </div>
    </form>
  );
}

/** Create or edit one record of a REST collection in a dialog. */
export function RecordDialog({ title, path, record, defaults, fields, onClose, onSaved, success = 'Saved', transform = (v) => v, check, wide, submitLabel, children }) {
  const id = record?.id;
  const save = useAction((data) => (id ? api.patch(`${path}/${id}`, data) : api.post(path, data)), { success, silent: true });
  const initial = useRef(record ?? defaults).current;
  return (
    <Modal title={title} onClose={onClose} wide={wide}>
      {children}
      <RecordForm fields={fields} record={initial} check={check} onCancel={onClose} submitLabel={submitLabel}
        onSubmit={async (v) => { const saved = await save.mutateAsync(transform(v)); await onSaved?.(saved); onClose(); }} />
    </Modal>
  );
}
