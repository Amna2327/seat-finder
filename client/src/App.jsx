import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import RequireRole from './components/RequireRole';
import LabsPage from './pages/LabsPage';
import AssignedLabsPage from './pages/AssignedLabsPage';
import HistoryPage from './pages/HistoryPage';
import ManageLabsPage from './pages/ManageLabsPage';
import AddLabPage from './pages/AddLabPage';
import UsersPage from './pages/UsersPage';
import AuthPage from './pages/AuthPage';

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<LabsPage />} />
          <Route path="/login" element={<AuthPage />} />

          <Route
            path="/assigned"
            element={
              <RequireRole roles={['engineer']}>
                <AssignedLabsPage />
              </RequireRole>
            }
          />

          <Route
            path="/history"
            element={
              <RequireRole roles={['admin', 'engineer']}>
                <HistoryPage />
              </RequireRole>
            }
          />

          <Route
            path="/manage"
            element={
              <RequireRole roles={['admin']}>
                <ManageLabsPage />
              </RequireRole>
            }
          />

          <Route
            path="/add"
            element={
              <RequireRole roles={['admin']}>
                <AddLabPage />
              </RequireRole>
            }
          />

          <Route
            path="/users"
            element={
              <RequireRole roles={['admin']}>
                <UsersPage />
              </RequireRole>
            }
          />
        </Routes>
      </main>
    </BrowserRouter>
  );
}