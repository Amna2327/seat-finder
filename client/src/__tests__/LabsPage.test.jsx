import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LabsPage from '../pages/LabsPage';
import { apiRequest } from '../api';

vi.mock('../api', () => ({ apiRequest: vi.fn() }));

const lab = {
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
};

function renderLabs() {
  return render(
    <MemoryRouter>
      <LabsPage />
    </MemoryRouter>
  );
}

describe('LabsPage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(apiRequest).mockReset();
  });

  it('shows the loading message, then the labs and the summary', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      labs: [lab],
      summary: { labCount: 1, totalFreeSeats: 8 },
    });

    renderLabs();
    expect(screen.getByText('Loading labs...')).toBeInTheDocument();

    expect(await screen.findByRole('heading', { name: 'Lab B-204' })).toBeInTheDocument();
    expect(screen.getByText('1 labs shown, 8 free seats in total.')).toBeInTheDocument();
  });

  it('shows the empty message when no labs match', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      labs: [],
      summary: { labCount: 0, totalFreeSeats: 0 },
    });

    renderLabs();

    expect(await screen.findByText('No labs match these filters.')).toBeInTheDocument();
  });

  it('shows the error when labs cannot be loaded', async () => {
    vi.mocked(apiRequest).mockRejectedValue(new Error('Network down'));

    renderLabs();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load labs: Network down');
  });
});