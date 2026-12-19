import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Navbar from '../components/Navbar';

function renderNavbar(user) {
  if (user) localStorage.setItem('user', JSON.stringify(user));
  return render(
    <MemoryRouter>
      <Navbar />
    </MemoryRouter>
  );
}

describe('Navbar links by role', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows Labs and Log in to a logged-out visitor', () => {
    renderNavbar(null);
    expect(screen.getByRole('link', { name: 'Labs' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'History' })).not.toBeInTheDocument();
  });

  it('shows students only Labs', () => {
    renderNavbar({ name: 'Demo Student', role: 'student' });
    expect(screen.getByRole('link', { name: 'Labs' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Assigned labs' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'History' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Manage labs' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add a lab' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
  });

  it('shows engineers Assigned labs and History, and no admin links', () => {
    renderNavbar({ name: 'Demo Engineer A', role: 'engineer' });
    expect(screen.getByRole('link', { name: 'Assigned labs' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'History' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Manage labs' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add a lab' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
  });

  it('shows admins Manage labs, Add a lab, Users and History, but not Assigned labs', () => {
    renderNavbar({ name: 'Demo Admin', role: 'admin' });
    expect(screen.getByRole('link', { name: 'Manage labs' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add a lab' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Users' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'History' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Assigned labs' })).not.toBeInTheDocument();
  });

  it('shows the name and role, and logging out clears the saved login', async () => {
    const user = userEvent.setup();
    localStorage.setItem('token', 'abc');
    renderNavbar({ name: 'Demo Admin', role: 'admin' });

    expect(screen.getByText('Demo Admin (admin)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });
});