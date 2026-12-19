import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import RequireRole from '../components/RequireRole';

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<p>Labs home</p>} />
        <Route path="/login" element={<p>Login page</p>} />
        <Route
          path="/manage"
          element={
            <RequireRole roles={['admin']}>
              <p>Manage page</p>
            </RequireRole>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('RequireRole', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('sends logged-out visitors to the login page', () => {
    renderAt('/manage');
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('sends users with the wrong role back to Labs', () => {
    localStorage.setItem('user', JSON.stringify({ name: 'Demo Student', role: 'student' }));
    renderAt('/manage');
    expect(screen.getByText('Labs home')).toBeInTheDocument();
  });

  it('shows the page to users with an allowed role', () => {
    localStorage.setItem('user', JSON.stringify({ name: 'Demo Admin', role: 'admin' }));
    renderAt('/manage');
    expect(screen.getByText('Manage page')).toBeInTheDocument();
  });
});