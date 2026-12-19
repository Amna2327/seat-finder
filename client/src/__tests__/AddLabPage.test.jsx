import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AddLabPage from '../pages/AddLabPage';
import { apiRequest } from '../api';

vi.mock('../api', () => ({ apiRequest: vi.fn() }));

function renderAt() {
  return render(
    <MemoryRouter initialEntries={['/add']}>
      <Routes>
        <Route path="/add" element={<AddLabPage />} />
        <Route path="/manage" element={<p>Manage page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('AddLabPage', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('user', JSON.stringify({ name: 'Demo Admin', role: 'admin' }));
    vi.mocked(apiRequest).mockReset();
  });

  it('refuses an empty name without calling the server', async () => {
    const user = userEvent.setup();
    renderAt();

    await user.click(screen.getByRole('button', { name: 'Add lab' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Name and building are required.');
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it('refuses a capacity below 1', async () => {
    const user = userEvent.setup();
    renderAt();

    await user.type(screen.getByLabelText('Lab name'), 'Lab E-102');
    await user.type(screen.getByLabelText('Building'), 'Block E');
    await user.type(screen.getByLabelText('Capacity'), '0');
    await user.click(screen.getByRole('button', { name: 'Add lab' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Capacity must be at least 1.');
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it('creates the lab and goes to Manage labs', async () => {
    const user = userEvent.setup();
    vi.mocked(apiRequest).mockResolvedValue({ id: '7', name: 'Lab E-102' });
    renderAt();

    await user.type(screen.getByLabelText('Lab name'), 'Lab E-102');
    await user.type(screen.getByLabelText('Building'), 'Block E');
    await user.type(screen.getByLabelText('Capacity'), '25');
    await user.click(screen.getByRole('button', { name: 'Add lab' }));

    expect(await screen.findByText('Manage page')).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith('/api/labs', expect.objectContaining({ method: 'POST' }));

    const body = JSON.parse(vi.mocked(apiRequest).mock.calls[0][1].body);
    expect(body).toEqual(
      expect.objectContaining({ name: 'Lab E-102', building: 'Block E', capacity: 25 })
    );
  });

  it('blocks non-admins from the form', () => {
    localStorage.setItem('user', JSON.stringify({ name: 'Demo Student', role: 'student' }));
    renderAt();

    expect(screen.getByText('Only administrators can add labs.')).toBeInTheDocument();
  });
});