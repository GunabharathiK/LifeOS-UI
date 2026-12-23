import { Route, Routes } from 'react-router-dom';
import { SectionNav } from '../../../shared/components/section-nav.jsx';
import { PageHeader } from '../../../shared/components/ui/index.jsx';
import { FileBrowser } from '../components/browser.jsx';
import { UploadButton, UploadList } from '../components/uploader.jsx';
import { ConnectPage, DrivePage } from './drive.jsx';
import { FolderPage, FoldersPage } from './folders.jsx';
import { Overview } from './overview.jsx';
import { PreviewPage } from './preview.jsx';
import { SettingsPage } from './settings.jsx';
import { StoragePage } from './storage.jsx';
import { TrashPage } from './trash.jsx';
import { UploadsPage } from './uploads.jsx';

const NAV = [['/files', 'Overview'], ['/files/all', 'All files'], ['/files/uploads', 'My uploads'], ['/files/drive', 'Google Drive', true], ['/files/recent', 'Recent'], ['/files/starred', 'Starred'], ['/files/folders', 'Folders', true], ['/files/trash', 'Trash'], ['/files/storage', 'Storage'], ['/files/settings', 'Settings']];

const Sections = () => (
  <>
    <PageHeader title="My Files"><UploadButton /></PageHeader>
    <SectionNav label="My Files" links={NAV} />
    <UploadList />
    <Routes>
      <Route index element={<Overview />} />
      <Route path="all" element={<FileBrowser key="all" chooseSource empty="Upload a file, or connect Google Drive to see the ones you have there." />} />
      <Route path="uploads" element={<UploadsPage />} />
      <Route path="drive" element={<DrivePage />} /><Route path="drive/:folderId" element={<DrivePage />} />
      <Route path="recent" element={<FileBrowser key="recent" chooseSource hideSort fixed={{ view: 'recent' }} defaultSort="opened-desc" emptyTitle="Nothing opened yet" empty="Files you open appear here. For Google Drive, this is what you last opened in Google." />} />
      <Route path="starred" element={<FileBrowser key="starred" chooseSource fixed={{ view: 'starred' }} emptyTitle="No starred files" empty="Star the files you need often. Google Drive stars are the ones you set in Drive." />} />
      <Route path="folders" element={<FoldersPage />} /><Route path="folders/:id" element={<FolderPage />} />
      <Route path="trash" element={<TrashPage />} /><Route path="storage" element={<StoragePage />} /><Route path="settings" element={<SettingsPage />} />
      <Route path="*" element={<p>This page doesn't exist. Choose a section above.</p>} />
    </Routes>
  </>
);
export const FilesPage = () => <Routes><Route path="view/:source/:id" element={<PreviewPage />} /><Route path="drive/connect" element={<ConnectPage />} /><Route path="*" element={<Sections />} /></Routes>;
