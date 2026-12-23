import { useInfiniteQuery } from '@tanstack/react-query';
import { File, FileArchive, FileImage, FileSpreadsheet, FileText, Film, Folder, Presentation } from 'lucide-react';
import { api, apiUrl } from '../../shared/lib/api.js';
import { formatDate, todayKey } from '../../shared/lib/dates.js';
import { useGet } from '../../shared/lib/query.js';

export const SOURCES = { lifeos: 'LifeOS', google_drive: 'Google Drive' };
export const KINDS = {
  pdf: ['PDF', FileText], document: ['Document', FileText], spreadsheet: ['Spreadsheet', FileSpreadsheet], presentation: ['Presentation', Presentation], text: ['Text', FileText],
  image: ['Image', FileImage], media: ['Audio or video', Film], archive: ['ZIP or archive', FileArchive], other: ['Other', File], folder: ['Folder', Folder],
};
export const FILE_KINDS = Object.entries(KINDS).filter(([k]) => k !== 'folder').map(([k, [label]]) => [k, label]);
export const kindLabel = (k) => KINDS[k]?.[0] ?? 'Other';
export const CATEGORIES = [['personal', 'Personal'], ['education', 'Education'], ['career', 'Career'], ['finance', 'Finance'], ['health', 'Health'], ['shopping', 'Shopping'], ['images', 'Images'], ['other', 'Other']];
export const categoryLabel = (c) => CATEGORIES.find(([k]) => k === c)?.[1];
export const SORTS = [['modified-desc', 'Newest change'], ['modified-asc', 'Oldest change'], ['name-asc', 'Name A to Z'], ['name-desc', 'Name Z to A'], ['size-desc', 'Largest'], ['size-asc', 'Smallest'], ['type-asc', 'Type']];

export function formatSize(bytes) {
  if (bytes === null || bytes === undefined) return 'Size not given';
  const units = ['bytes', 'KB', 'MB', 'GB', 'TB']; let n = bytes; let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i += 1; }
  return `${i ? n.toFixed(n < 10 ? 1 : 0) : n} ${units[i]}`;
}
export const formatDay = (iso, timezone) => (iso ? formatDate(todayKey(timezone, new Date(iso))) : '');
export const itemPath = ({ source, id }) => `/files/items/${source}/${id}`;
export const contentUrl = (item, download) => apiUrl(`${itemPath(item)}/content${download ? '?download=true' : ''}`);
/** Where opening an item leads. Each place keeps its own folders. */
export const itemLink = (item) => (item.isFolder ? `/files/drive/${item.id}` : `/files/view/${item.source}/${item.id}`);
export function download(item) {
  const a = document.createElement('a');
  a.href = contentUrl(item, true); a.download = ''; document.body.append(a); a.click(); a.remove();
}
export const useFolders = () => useGet('/files/folders');
export const useDrive = () => useGet('/drive', undefined, { staleTime: 60_000 });
export const useFileSettings = () => useGet('/files/settings', undefined, { staleTime: Infinity });
export const useItems = (params, options) => useInfiniteQuery({
  queryKey: ['/files/items', params], initialPageParam: null, getNextPageParam: (last) => last.next ?? undefined, placeholderData: (p) => p,
  queryFn: ({ pageParam, signal }) => api.get('/files/items', { params: { ...params, ...(pageParam && { cursor: pageParam }) }, signal }), ...options,
});
/** From the top level down to this folder. */
export function trail(folders, id) {
  const byId = new Map(folders.map((f) => [f.id, f])); const out = [];
  for (let f = byId.get(id); f && !out.includes(f); f = byId.get(f.parentId)) out.unshift(f);
  return out;
}
/** Folders in tree order for a select box, each with its full path. */
export const folderOptions = (folders) => folders.map((f) => [f.id, trail(folders, f.id).map((x) => x.name).join(' / ')]).sort((a, b) => a[1].localeCompare(b[1]));
