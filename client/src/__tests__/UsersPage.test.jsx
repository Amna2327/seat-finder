import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import UsersPage from '../pages/UsersPage';
import { apiRequest } from '../api';

vi.mock('../api', () => ({ apiRequest: vi.fn() }));

describe('UsersPage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(apiRequest).mockReset();
  });

  it('blocks non-admins', () => {
    localStorage.setItem('user', JSON.stringify({ name: 'Demo Student', role: 'student' }));
    render(<UsersPage />);
    expect(screen.getByText('Only administrators can manage accounts.')).toBeInTheDocument();
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it('refuses a password shorter than 8 characters without calling the server', async () => {
    const user = userEvent.setup();
    localStorage.setItem('user', JSON.stringify({ name: 'Demo Admin', role: 'admin' }));
    vi.mocked(apiRequest).mockResolvedValue({ users: [] });
    render(<UsersPage />);

    await user.type(await screen.findByLabelText('Full name'), 'Test');
    await user.type(screen.getByLabelText('Email'), 'test@seatfinder.test');
    await user.type(screen.getByLabelText('Temporary password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Password must be at least 8 characters.');
    expect(apiRequest).not.toHaveBeenCalledWith('/api/users', expect.anything());
  });

  it('creates the account and shows it in the list', async () => {
    const user = userEvent.setup();
    localStorage.setItem('user', JSON.stringify({ name: 'Demo Admin', role: 'admin' }));
    vi.mocked(apiRequest)
      .mockResolvedValueOnce({ users: [] })
      .mockResolvedValueOnce({ user: { name: 'Test Student', role: 'student' } })
      .mockResolvedValueOnce({ users: [{ id: '9', name: 'Test Student', email: 't@x.test', role: 'student' }] });

    render(<UsersPage />);

    await user.type(await screen.findByLabelText('Full name'), 'Test Student');
    await user.type(screen.getByLabelText('Email'), 't@x.test');
    await user.type(screen.getByLabelText('Temporary password'), 'Student123!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Test Student was created as student.')).toBeInTheDocument();
    expect(await screen.findByRole('cell', { name: 'Test Student' })).toBeInTheDocument();
  });
});