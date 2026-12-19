import { useEffect, useState } from 'react';
import { apiRequest } from '../api';
import LabCard from '../components/LabCard';

const EQUIPMENT = ['GPU', 'Printer', 'Mac'];

function OccupancyForm({ lab, onSaved }) {
  const [value, setValue] = useState(String(lab.occupied));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (value.trim() === '') {
      setError('Enter the number of occupied seats.');
      return;
    }

    setBusy(true);
    try {
      const updated = await apiRequest(`/api/labs/${lab.id}/occupancy`, {
        method: 'PATCH',
        body: JSON.stringify({ occupied: Number(value) }),
      });
      onSaved(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="occupancy-form" onSubmit={handleSubmit} noValidate>
      <label>
        Occupied seats (max {lab.capacity})
        <input
          type="number"
          min="0"
          max={lab.capacity}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>

      {error && <p role="alert" className="form-error">{error}</p>}

      <button type="submit" disabled={busy}>
        {busy ? 'Saving...' : 'Update occupancy'}
      </button>
    </form>
  );
}

function ResourceForm({ lab, onSaved }) {
  const [capacity, setCapacity] = useState(String(lab.capacity));
  const [accessibleSeats, setAccessibleSeats] = useState(String(lab.accessibleSeats));
  const [equipment, setEquipment] = useState(lab.equipment);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function toggleEquipment(item) {
    setEquipment((prev) =>
      prev.includes(item) ? prev.filter((e) => e !== item) : [...prev, item]
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    setBusy(true);
    try {
      const updated = await apiRequest(`/api/labs/${lab.id}/resources`, {
        method: 'PATCH',
        body: JSON.stringify({
          capacity: Number(capacity),
          accessibleSeats: Number(accessibleSeats),
          equipment,
        }),
      });
      onSaved(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="occupancy-form" onSubmit={handleSubmit} noValidate>
      <h3>Resources</h3>

      <label>
        Capacity
        <input
          type="number"
          min="1"
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
        />
      </label>

      <label>
        Accessible seats
        <input
          type="number"
          min="0"
          value={accessibleSeats}
          onChange={(e) => setAccessibleSeats(e.target.value)}
        />
      </label>

      <fieldset>
        <legend>Equipment</legend>
        {EQUIPMENT.map((item) => (
          <label key={item} className="check">
            <input
              type="checkbox"
              checked={equipment.includes(item)}
              onChange={() => toggleEquipment(item)}
            />
            {item}
          </label>
        ))}
      </fieldset>

      {error && <p role="alert" className="form-error">{error}</p>}

      <button type="submit" disabled={busy}>
        {busy ? 'Saving...' : 'Save resources'}
      </button>
    </form>
  );
}

export default function AssignedLabsPage() {
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const isEngineer = user?.role === 'engineer';

  const [labs, setLabs] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!isEngineer) return;

    let cancelled = false;

    apiRequest('/api/labs')
      .then((data) => {
        if (cancelled) return;
        setLabs(data.labs.filter((lab) => lab.canReportOccupancy));
        setStatus('success');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [isEngineer]);

  function handleSaved(updated) {
    setLabs((prev) => prev.map((lab) => (lab.id === updated.id ? updated : lab)));
    setMessage(`${updated.name} updated.`);
  }

  if (!isEngineer) {
    return (
      <section>
        <h1>Assigned labs</h1>
        <p>Only lab engineers have assigned labs.</p>
      </section>
    );
  }

  return (
    <section>
      <h1>Assigned labs</h1>
      <p>You keep the occupancy and resources of these labs up to date. Past changes are on the History page.</p>

      {message && <p role="status">{message}</p>}

      {status === 'loading' && <p>Loading your labs...</p>}
      {status === 'error' && <p role="alert">Could not load your labs: {error}</p>}
      {status === 'success' && labs.length === 0 && <p>No labs are assigned to you yet.</p>}

      {status === 'success' && labs.length > 0 && (
        <div className="manage-list">
          {labs.map((lab) => (
            <div key={lab.id} className="owned-item">
              <LabCard lab={lab} />
              <OccupancyForm lab={lab} onSaved={handleSaved} />
              <ResourceForm lab={lab} onSaved={handleSaved} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}