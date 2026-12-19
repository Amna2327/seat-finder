import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api';

const EQUIPMENT = ['GPU', 'Printer', 'Mac'];
const EMPTY_FORM = { name: '', building: '', capacity: '', accessibleSeats: '0', equipment: [] };

export default function AddLabPage() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user?.role !== 'admin') {
    return (
      <section className="form-panel">
        <h1>Add a lab</h1>
        <p>Only administrators can add labs.</p>
      </section>
    );
  }

  function setField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function toggleEquipment(item) {
    setForm((prev) => ({
      ...prev,
      equipment: prev.equipment.includes(item)
        ? prev.equipment.filter((e) => e !== item)
        : [...prev.equipment, item],
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!form.name.trim() || !form.building.trim()) {
      setError('Name and building are required.');
      return;
    }
    if (!form.capacity || Number(form.capacity) < 1) {
      setError('Capacity must be at least 1.');
      return;
    }

    setBusy(true);
    try {
      await apiRequest('/api/labs', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          building: form.building.trim(),
          capacity: Number(form.capacity),
          accessibleSeats: Number(form.accessibleSeats),
          equipment: form.equipment,
        }),
      });
      navigate('/manage');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="form-panel">
      <h1>Add a lab</h1>
      <p>Admins create labs here. The assigned engineer keeps their occupancy and resources up to date.</p>

      <form onSubmit={handleSubmit} noValidate>
        <label>
          Lab name
          <input type="text" value={form.name} onChange={(e) => setField('name', e.target.value)} />
        </label>

        <label>
          Building
          <input type="text" value={form.building} onChange={(e) => setField('building', e.target.value)} />
        </label>

        <label>
          Capacity
          <input type="number" min="1" value={form.capacity} onChange={(e) => setField('capacity', e.target.value)} />
        </label>

        <label>
          Accessible seats
          <input type="number" min="0" value={form.accessibleSeats} onChange={(e) => setField('accessibleSeats', e.target.value)} />
        </label>

        <fieldset>
          <legend>Equipment</legend>
          {EQUIPMENT.map((item) => (
            <label key={item} className="check">
              <input type="checkbox" checked={form.equipment.includes(item)} onChange={() => toggleEquipment(item)} />
              {item}
            </label>
          ))}
        </fieldset>

        {error && <p role="alert">{error}</p>}

        <button type="submit" disabled={busy}>
          {busy ? 'Adding...' : 'Add lab'}
        </button>
      </form>
    </section>
  );
}