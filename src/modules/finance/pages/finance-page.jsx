import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { SectionNav } from '../../../shared/components/section-nav.jsx';
import { Button, PageHeader } from '../../../shared/components/ui/index.jsx';
import { UploadLink } from '../../../shared/components/upload-link.jsx';
import { TransactionDialog } from '../components/transaction-dialog.jsx';
import { Overview } from './overview.jsx';
import { Transactions } from './transactions.jsx';
import { Accounts } from './accounts.jsx';
import { Budgets } from './budgets.jsx';
import { Recurring } from './recurring.jsx';
import { Goals } from './goals.jsx';
import { Reports } from './reports.jsx';

const NAV = [['/finance', 'Overview'], ['/finance/transactions', 'Transactions'], ['/finance/accounts', 'Accounts'], ['/finance/budgets', 'Budgets'], ['/finance/recurring', 'Recurring'], ['/finance/goals', 'Savings goals'], ['/finance/reports', 'Reports']];

export function FinancePage() {
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title="Expense & Finance"><UploadLink as="receipt">Upload receipt</UploadLink><Button icon={Plus} onClick={() => setAdding(true)}>Add transaction</Button></PageHeader>
      <SectionNav label="Finance" links={NAV} />
      <Routes><Route index element={<Overview />} /><Route path="transactions" element={<Transactions />} /><Route path="accounts" element={<Accounts />} /><Route path="budgets" element={<Budgets />} /><Route path="recurring" element={<Recurring />} /><Route path="goals" element={<Goals />} /><Route path="reports" element={<Reports />} /></Routes>
      {adding && <TransactionDialog onClose={() => setAdding(false)} />}
    </>
  );
}
