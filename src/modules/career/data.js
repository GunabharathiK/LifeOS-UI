import { attachmentsField } from '../files/index.js';
import { checkTimes } from '../../shared/components/form/fields.js';

export const STATUSES = [['interested', 'Interested', 'neutral'], ['preparing', 'Preparing', 'neutral'], ['applied', 'Applied', 'sage'], ['assessment', 'Assessment', 'sun'], ['interview', 'Interview', 'sun'], ['selected', 'Selected', 'sage'], ['rejected', 'Rejected', 'rose'], ['withdrawn', 'Withdrawn', 'neutral']];
export const statusOf = (id) => STATUSES.find(([s]) => s === id) ?? [id, id, 'neutral'];
export const RESULTS = { pending: ['Waiting', 'neutral'], passed: ['Passed', 'sage'], rejected: ['Rejected', 'rose'], cancelled: ['Cancelled', 'neutral'], submitted: ['Submitted', 'sage'], missed: ['Missed', 'rose'] };
const TYPES = [['full_time', 'Full time'], ['part_time', 'Part time'], ['contract', 'Contract'], ['internship', 'Internship'], ['freelance', 'Freelance']];
export const APPLICATION_FIELDS = [
  { name: 'company', label: 'Company', required: true, max: 150, half: true }, { name: 'title', label: 'Job title', required: true, half: true },
  { name: 'status', label: 'Status', type: 'select', required: true, default: 'interested', options: STATUSES.map(([v, t]) => [v, t]), half: true }, { name: 'appliedDate', label: 'Applied on', type: 'date', half: true },
  { name: 'location', label: 'Location', half: true }, { name: 'salary', label: 'Salary or package', max: 100, half: true },
  { name: 'employmentType', label: 'Employment type', type: 'select', options: TYPES, half: true }, { name: 'followUpDate', label: 'Follow up on', type: 'date', half: true, hint: 'Adds a reminder to your planner.' },
  { name: 'url', label: 'Job link', type: 'url' }, { name: 'website', label: 'Company website', type: 'url' },
  { name: 'contactName', label: 'Contact person', max: 100, half: true }, { name: 'contactEmail', label: 'Contact email', type: 'email', half: true },
  { name: 'description', label: 'Job description', type: 'textarea', rows: 4, max: 20000 }, { name: 'notes', label: 'Notes', type: 'textarea', max: 10000 }, attachmentsField,
];
const link = (apps, companies) => [
  { name: 'applicationId', label: 'Job application', type: 'select', placeholder: 'Match by company name', options: apps.map((a) => [a.id, `${a.company}: ${a.title}`]),
    onChange: (id, set) => { const a = apps.find((x) => x.id === id); if (a) { set('company', a.company); set('position', a.title); } } },
  { name: 'company', label: 'Company', required: true, max: 150, half: true, suggestions: companies },
];
export const interviewFields = (apps) => [
  ...link(apps, [...new Set(apps.map((a) => a.company))]),
  { name: 'position', label: 'Position', half: true },
  { name: 'round', label: 'Round', max: 100, half: true, placeholder: 'Technical, HR…' }, { name: 'date', label: 'Date', type: 'date', required: true, half: true },
  { name: 'startTime', label: 'Start', type: 'time', half: true }, { name: 'endTime', label: 'End', type: 'time', half: true },
  { name: 'mode', label: 'Mode', type: 'select', options: [['video', 'Video call'], ['phone', 'Phone'], ['in_person', 'In person']], half: true },
  { name: 'result', label: 'Result', type: 'select', required: true, default: 'pending', options: ['pending', 'passed', 'rejected', 'cancelled'].map((r) => [r, RESULTS[r][0]]), half: true },
  { name: 'url', label: 'Meeting link', type: 'url', when: (v) => v.mode !== 'in_person' }, { name: 'location', label: 'Address', max: 300, when: (v) => v.mode === 'in_person' },
  { name: 'interviewer', label: 'Interviewer', max: 300 }, { name: 'reminders', label: 'Remind me', type: 'reminders', default: [1440, 60] },
  { name: 'checklist', label: 'Preparation checklist', type: 'checklist', addLabel: 'Add step' },
  { name: 'preparation', label: 'Preparation notes', type: 'textarea', max: 20000 }, { name: 'questions', label: 'Questions asked', type: 'textarea', max: 20000 }, { name: 'feedback', label: 'Feedback', type: 'textarea', max: 10000 }, attachmentsField,
];
export const assessmentFields = (apps) => [
  ...link(apps, [...new Set(apps.map((a) => a.company))]),
  { name: 'name', label: 'Assessment name', required: true, half: true }, { name: 'type', label: 'Type', max: 100, half: true, placeholder: 'Coding, aptitude…' },
  { name: 'status', label: 'Status', type: 'select', required: true, default: 'pending', options: ['pending', 'submitted', 'missed'].map((r) => [r, r === 'pending' ? 'To do' : RESULTS[r][0]]), half: true },
  { name: 'date', label: 'Assessment date', type: 'date', half: true }, { name: 'startTime', label: 'Start', type: 'time', half: true },
  { name: 'deadline', label: 'Submit by', type: 'date', half: true }, { name: 'deadlineTime', label: 'Submit by (time)', type: 'time', half: true },
  { name: 'url', label: 'Assessment link', type: 'url' }, { name: 'instructions', label: 'Instructions', type: 'textarea', max: 10000 }, { name: 'reminders', label: 'Remind me', type: 'reminders', default: [1440, 60] },
  { name: 'result', label: 'Result', type: 'select', required: true, default: 'pending', options: ['pending', 'passed', 'rejected'].map((r) => [r, RESULTS[r][0]]) }, attachmentsField,
];
export const checkInterview = checkTimes;
export const checkAssessment = (v) => (!v.date && !v.deadline ? { deadline: 'Add a deadline or an assessment date' } : v.date && v.deadline && v.deadline < v.date ? { deadline: 'Must be on or after the assessment date' } : {});
/** Fields hidden by the current mode keep whatever was stored. */
export const cleanEvent = ({ applicationId, ...v }) => ({ ...v, ...(applicationId && { applicationId }) });
