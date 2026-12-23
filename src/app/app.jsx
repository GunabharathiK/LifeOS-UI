import { Route, Routes } from 'react-router-dom';
import { Shell } from './layout/shell.jsx';
import { MODULES, SETTINGS } from './modules.js';
import { NotificationCenter } from '../modules/notifications/index.js';
import { Empty } from '../shared/components/ui/index.jsx';

export function App() {
  return (
    <Routes>
      <Route element={<Shell notifications={<NotificationCenter />} />}>
        {MODULES.map(({ name, path, Page }) => <Route key={name} path={path === '/' ? '/' : `${path}/*`} element={<Page />} />)}
        <Route path={SETTINGS.path} element={<SETTINGS.Page />} />
        <Route path="*" element={<Empty title="Page not found">Choose a section from the menu.</Empty>} />
      </Route>
    </Routes>
  );
}
