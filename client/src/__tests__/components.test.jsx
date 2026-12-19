import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LabCard from '../components/LabCard';
import FilterBar from '../components/FilterBar';

const lab = {
  name: 'Lab B-204',
  building: 'Block B',
  capacity: 40,
  freeSeats: 8,
  accessibleSeats: 2,
  freeAccessibleSeats: 2,
  equipment: ['GPU', 'Printer'],
  isStale: false,
};

describe('LabCard', () => {
  it('shows the lab details', () => {
    render(<LabCard lab={lab} />);
    expect(screen.getByRole('heading', { name: 'Lab B-204' })).toBeInTheDocument();
    expect(screen.getByText('8 of 40 seats free')).toBeInTheDocument();
    expect(screen.getByText('Accessible seats free: 2 of 2')).toBeInTheDocument();
    expect(screen.getByText('Equipment: GPU, Printer')).toBeInTheDocument();
  });

  it('shows the stale label only when the data is stale', () => {
    const { rerender } = render(<LabCard lab={lab} />);
    expect(screen.queryByText('Stale data')).not.toBeInTheDocument();

    rerender(<LabCard lab={{ ...lab, isStale: true }} />);
    expect(screen.getByText('Stale data')).toBeInTheDocument();
  });

    it('shows the assigned engineer, or Unassigned', () => {
    const { rerender } = render(
      <LabCard lab={{ ...lab, engineer: { id: '1', name: 'Eve Engineer' } }} />
    );
    expect(screen.getByText('Engineer: Eve Engineer')).toBeInTheDocument();

    rerender(<LabCard lab={{ ...lab, engineer: null }} />);
    expect(screen.getByText('Engineer: Unassigned')).toBeInTheDocument();
  });
  
});

function renderFilterBar(overrides = {}) {
  const props = {
    q: '',
    onQChange: vi.fn(),
    suggestions: [],
    equipment: [],
    onToggleEquipment: vi.fn(),
    accessible: false,
    onAccessibleChange: vi.fn(),
    fresh: true,
    onFreshChange: vi.fn(),
    ...overrides,
  };
  render(<FilterBar {...props} />);
  return props;
}

describe('FilterBar', () => {
  it('reports when an equipment box is ticked', async () => {
    const user = userEvent.setup();
    const props = renderFilterBar();

    await user.click(screen.getByRole('checkbox', { name: 'GPU' }));

    expect(props.onToggleEquipment).toHaveBeenCalledWith('GPU');
  });

  it('reports when the accessible filter is ticked', async () => {
    const user = userEvent.setup();
    const props = renderFilterBar();

    await user.click(screen.getByRole('checkbox', { name: 'Accessible seat available' }));

    expect(props.onAccessibleChange).toHaveBeenCalledWith(true);
  });

  it('reports when the fresh-data toggle is unticked', async () => {
    const user = userEvent.setup();
    const props = renderFilterBar({ fresh: true });

    await user.click(screen.getByRole('checkbox', { name: 'Show fresh data only' }));

    expect(props.onFreshChange).toHaveBeenCalledWith(false);
  });
});