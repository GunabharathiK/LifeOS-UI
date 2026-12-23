import axios from 'axios';
import { useSyncExternalStore } from 'react';
import { api } from '../../shared/lib/api.js';

/** Uploads to My Files. Kept outside React, so they go on while the person moves around the app. */
const AT_ONCE = 3;
let jobs = []; let next = 1;
const listeners = new Set(); const finished = new Set();
const publish = () => listeners.forEach((l) => l());
const patch = (key, change) => { jobs = jobs.map((j) => (j.key === key ? { ...j, ...change } : j)); publish(); };
const find = (key) => jobs.find((j) => j.key === key);
export const useUploads = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => jobs);
export const onUploaded = (fn) => { finished.add(fn); return () => finished.delete(fn); };
export const isActive = (j) => ['waiting', 'sending', 'checking'].includes(j.status);

async function send(job) {
  const abort = new AbortController();
  patch(job.key, { status: 'sending', progress: 0, error: null, abort });
  try {
    const id = job.id ?? (await api.post('/files/uploads', { name: job.name, size: job.file.size, folderId: job.folderId }, { signal: abort.signal })).id;
    patch(job.key, { id });
    const body = new FormData(); body.append('file', job.file, job.name);
    await api.put(`/files/uploads/${id}/content`, body, {
      params: job.allowDuplicate ? { allowDuplicate: true } : undefined, signal: abort.signal,
      onUploadProgress: (e) => { const progress = e.total ? Math.round((e.loaded / e.total) * 100) : 0; if (find(job.key)?.status === 'sending' || progress < 100) patch(job.key, { progress, status: progress >= 100 ? 'checking' : 'sending' }); },
    });
    patch(job.key, { status: 'done', progress: 100, file: null });
    finished.forEach((fn) => fn());
  } catch (err) {
    if (axios.isCancel(err) || find(job.key)?.status === 'cancelled') return;
    if (err.code === 'DUPLICATE_FILE') patch(job.key, { status: 'duplicate', error: err.message });
    else patch(job.key, { status: 'failed', error: err.message, id: null }); // trying again starts a new upload
  } finally { run(); }
}
function run() {
  const free = AT_ONCE - jobs.filter((j) => ['sending', 'checking'].includes(j.status)).length;
  jobs.filter((j) => j.status === 'waiting').slice(0, Math.max(0, free)).forEach(send);
}
/** Checks what can be checked here first. The server checks everything again. */
function problem(file, settings) {
  const extension = /\.([a-z\d]+)$/i.exec(file.name)?.[1].toLowerCase();
  if (!file.size) return 'This file is empty';
  if (settings && !settings.types.includes(extension)) return `This type can't be stored. Accepted: ${settings.types.join(', ').toUpperCase()}`;
  return settings && file.size > settings.maxMb * 1024 * 1024 ? `Larger than ${settings.maxMb} MB` : null;
}
export function addUploads(list, { folderId = null, settings } = {}) {
  jobs = [...jobs, ...[...list].map((file) => { const error = problem(file, settings); return { key: next++, name: file.name, size: file.size, file, folderId, progress: 0, status: error ? 'refused' : 'waiting', error }; })];
  publish(); run();
}
export function cancelUpload(key) {
  const job = find(key);
  patch(key, { status: 'cancelled', file: null });
  job.abort?.abort();
  if (job.id) api.post(`/files/uploads/${job.id}/cancel`).catch(() => {}); // the server also notices when a connection ends
  run();
}
export function retryUpload(key, allowDuplicate = false) { patch(key, { status: 'waiting', allowDuplicate, error: null }); run(); }
export function clearUploads() { jobs = jobs.filter(isActive); publish(); }
