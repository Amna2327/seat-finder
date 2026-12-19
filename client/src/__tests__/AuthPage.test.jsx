import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AuthPage from '../pages/AuthPage';
import { apiRequest } from '../api';

vi.mock('../api', () => ({ apiRequest: vi.fn() }));

function renderAt() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/" element={<p>Labs home</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('AuthPage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(apiRequest).mockReset();
  });

  it('asks for email and password before contacting the server', async () => {
    const user = userEvent.setup();
    renderAt();

    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Enter your email and password.');
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it('saves the token and user, then goes to Labs', async () => {
    const user = userEvent.setup();
    vi.mocked(apiRequest).mockResolvedValue({
      token: 'abc',
      user: { id: '1', name: 'Demo Student', role: 'student' },
    });
    renderAt();

    await user.type(screen.getByLabelText('Email'), 'student@seatfinder.test');
    await user.type(screen.getByLabelText('Password'), 'Student123!');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Labs home')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBe('abc');
    expect(JSON.parse(localStorage.getItem('user')).role).toBe('student');
  });

  it('shows the server error and saves nothing when the login is refused', async () => {
    const user = userEvent.setup();
    vi.mocked(apiRequest).mockRejectedValue(new Error('Incorrect email or password.'));
    renderAt();

    await user.type(screen.getByLabelText('Email'), 'student@seatfinder.test');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.');
    expect(localStorage.getItem('token')).toBeNull();
  });
});