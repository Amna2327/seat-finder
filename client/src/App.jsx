import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import LabsPage from './pages/LabsPage';
import AddLabPage from './pages/AddLabPage';
import MyLabsPage from './pages/MyLabsPage';
import AuthPage from './pages/AuthPage';

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<LabsPage />} />
          <Route path="/add" element={<AddLabPage />} />
          <Route path="/my-labs" element={<MyLabsPage />} />
          <Route path="/login" element={<AuthPage />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}