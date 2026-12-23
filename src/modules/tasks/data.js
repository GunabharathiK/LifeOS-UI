import { api } from '../../shared/lib/api.js';
import { useAction, useGet } from '../../shared/lib/query.js';

export const useTasks = (params) => useGet('/tasks', params, { placeholderData: (prev) => prev });
export const useOverdue = () => useGet('/tasks/overdue');
export const useTaskStatus = () => useAction(({ item, status }) => api.put(`/tasks/${item.taskId}/status`, { date: item.date, status }));
export const useChecklist = () => useAction(({ item, itemId, done }) => api.put(`/tasks/${item.taskId}/checklist`, { date: item.date, itemId, done }));
export const saveTask = (item, data, scope = 'all') => (item
  ? api.patch(`/tasks/${item.taskId}`, data, { params: { scope, date: item.date } })
  : api.post('/tasks', data));
export const deleteTask = (item, scope = 'all') => api.delete(`/tasks/${item.taskId}`, { params: { scope, date: item.date } });
export const useSnoozeTask = () => useAction((item) => api.post('/notifications/snooze-task', { taskId: item.taskId, date: item.date, minutes: 10 }), { success: "I'll remind you in 10 minutes" });
/** Progress over real tasks. Events are appointments, not things to tick off; skipped ones aren't counted as done. */
export function progressOf(items) {
  const tasks = items.filter((t) => t.kind === 'task');
  const done = tasks.filter((t) => t.status === 'completed').length;
  return { total: tasks.length, done, percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}
