import { useGet } from '../../shared/lib/query.js';
import { attachmentsField } from '../files/index.js';

export const ACCOUNT_TYPES = [['cash', 'Cash'], ['savings', 'Savings account'], ['current', 'Current account'], ['upi', 'UPI-linked account'], ['debit_card', 'Debit card'], ['credit_card', 'Credit card'], ['custom', 'Other']];
export const METHODS = [['upi', 'UPI'], ['cash', 'Cash'], ['debit_card', 'Debit card'], ['credit_card', 'Credit card'], ['net_banking', 'Net banking'], ['cheque', 'Cheque'], ['other', 'Other']];
export const TYPE_NAMES = { expense: 'Expense', income: 'Income', transfer: 'Transfer' };
export const accountType = (t) => ACCOUNT_TYPES.find(([k]) => k === t)?.[1];

/** Categories as select options, with subcategories listed under their parent. */
export function categoryOptions(categories, kind) {
  const list = categories.filter((c) => c.kind === kind);
  return list.filter((c) => !c.parentId).flatMap((c) => [[c.id, c.name], ...list.filter((x) => x.parentId === c.id).map((x) => [x.id, `${c.name}: ${x.name}`])]);
}
export function useFinanceLists() {
  const accounts = useGet('/finance/accounts');
  const categories = useGet('/categories');
  return { ready: !!accounts.data && !!categories.data, error: accounts.error ?? categories.error, accounts: accounts.data ?? [], categories: categories.data ?? [] };
}
export function transactionFields(type, { accounts, categories }, record) {
  const options = accounts.filter((a) => a.status === 'active' || [record?.accountId, record?.toAccountId].includes(a.id)).map((a) => [a.id, a.name]);
  const base = [{ name: 'amount', label: 'Amount', type: 'money', required: true, half: true }, { name: 'date', label: 'Date', type: 'date', required: true, half: true }];
  if (type === 'transfer') return [...base, { name: 'accountId', label: 'From', type: 'select', required: true, options, half: true }, { name: 'toAccountId', label: 'To', type: 'select', required: true, options, half: true }, { name: 'title', label: 'Title', required: true, max: 150, default: 'Transfer' }, { name: 'notes', label: 'Notes', type: 'textarea', max: 3000 }];
  const income = type === 'income';
  return [
    ...base, { name: 'title', label: income ? 'Source' : 'What was it for?', required: true, max: 150 }, { name: 'categoryId', label: 'Category', type: 'select', required: true, options: categoryOptions(categories, type), half: true },
    { name: 'accountId', label: income ? 'Received in' : 'Paid from', type: 'select', required: true, options, half: true },
    ...(income ? [] : [{ name: 'merchant', label: 'Merchant', max: 100, half: true }, { name: 'paymentMethod', label: 'Payment method', type: 'select', options: METHODS, half: true }]),
    { name: 'notes', label: 'Notes', type: 'textarea', max: 3000 }, { ...attachmentsField, label: income ? 'Attachments' : 'Receipt' },
  ];
}
export const checkTransaction = (v) => (v.toAccountId && v.toAccountId === v.accountId ? { toAccountId: 'Choose two different accounts' } : {});
