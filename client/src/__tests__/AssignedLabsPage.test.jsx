import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AssignedLabsPage from '../pages/AssignedLabsPage';
import { apiRequest } from '../api';

vi.mock('../api', () => ({ apiRequest: vi.fn() }));

const mine = {
  id: '1',
  name: 'Lab B-204',
  building: 'Block B',
  capacity: 40,
  occupied: 32,
  freeSeats: 8,
  accessibleSeats: 2,
  freeAccessibleSeats: 2,
  equipment: ['GPU', 'Printer'],
  isStale: false,
  canReportOccupancy: true,
};

const notMine = { ...mine, id: '2', name: 'Lab C-115', canReportOccupancy: false };

const summary = { labCount: 2, totalFreeSeats: 16 };

function renderAsEngineer() {
  localStorage.setItem('user', JSON.stringify({ name: 'Demo Engineer A', role: 'engineer' }));
  return render(
    <MemoryRouter>
      <AssignedLabsPage />
    </MemoryRouter>
  );
}

describe('AssignedLabsPage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(apiRequest).mockReset();
  });

  it('shows only the labs assigned to the engineer', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ labs: [mine, notMine], summary });

    renderAsEngineer();

    expect(await screen.findByRole('heading', { name: 'Lab B-204' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Lab C-115' })).not.toBeInTheDocument();
  });

  it('sends the new occupancy to the server', async () => {
    const user = userEvent.setup();
    vi.mocked(apiRequest).mockImplementation(async (path) => {
      if (path === '/api/labs') return { labs: [mine], summary };
      return { ...mine, occupied: 10, freeSeats: 30 };
    });

    renderAsEngineer();

    const input = await screen.findByLabelText(/Occupied seats/);
    await user.clear(input);
    await user.type(input, '10');
    await user.click(screen.getByRole('button', { name: 'Update occupancy' }));

    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith(
        '/api/labs/1/occupancy',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ occupied: 10 }),
        })
      )
    );
  });

  it('shows the server message when a change is refused', async () => {
    const user = userEvent.setup();
    vi.mocked(apiRequest).mockImplementation(async (path) => {
      if (path === '/api/labs') return { labs: [mine], summary };
      throw new Error('This lab only has 40 seats.');
    });

    renderAsEngineer();

    const input = await screen.findByLabelText(/Occupied seats/);
    await user.clear(input);
    await user.type(input, '99');
    await user.click(screen.getByRole('button', { name: 'Update occupancy' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This lab only has 40 seats.');
  });
});