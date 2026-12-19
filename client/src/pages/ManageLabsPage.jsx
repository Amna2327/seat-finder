import { useEffect, useState } from 'react';
import { apiRequest } from '../api';

export default function ManageLabsPage() {
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const isAdmin = user?.role === 'admin';

  const [labs, setLabs] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!isAdmin) return;

    let cancelled = false;

    async function load() {
      try {
        const [labData, userData] = await Promise.all([
          apiRequest('/api/labs'),
          apiRequest('/api/users?role=engineer'),
        ]);
        if (cancelled) return;
        setLabs(labData.labs);
        setEngineers(userData.users);
        setStatus('success');
      } catch (err) {
        if (cancelled) return;
        setLoadError(err.message);
        setStatus('error');
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  async function handleAssign(lab, engineerId) {
    setMessage('');
    try {
      const updated = await apiRequest(`/api/labs/${lab.id}/engineer`, {
        method: 'PUT',
        body: JSON.stringify({ engineerId: engineerId || null }),
      });
      setLabs((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setMessage(`${updated.name} engineer updated.`);
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function handleDelete(lab) {
    if (!window.confirm(`Delete ${lab.name}? This also removes its occupancy history.`)) return;

    setMessage('');
    try {
      await apiRequest(`/api/labs/${lab.id}`, { method: 'DELETE' });
      setLabs((prev) => prev.filter((item) => item.id !== lab.id));
      setMessage(`${lab.name} was deleted.`);
    } catch (err) {
      setMessage(err.message);
    }
  }

  if (!isAdmin) {
    return (
      <section>
        <h1>Manage labs</h1>
        <p>Only administrators can manage labs.</p>
      </section>
    );
  }

  return (
    <section>
      <h1>Manage labs</h1>
      <p>Assign a lab engineer to each lab, or delete a lab. To add a lab, use Add a lab in the navbar.</p>

      {message && <p role="status">{message}</p>}

      {status === 'loading' && <p>Loading labs...</p>}
      {status === 'error' && <p role="alert">Could not load labs: {loadError}</p>}

      {status === 'success' && (
        <div className="manage-list">
          {labs.map((lab) => (
            <article key={lab.id} className="lab-card">
              <h3>{lab.name}</h3>
              <p>{lab.building} · capacity {lab.capacity}</p>

              <label>
                Lab engineer
                <select
                  value={lab.engineer ? lab.engineer.id : ''}
                  onChange={(e) => handleAssign(lab, e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {engineers.map((eng) => (
                    <option key={eng.id} value={eng.id}>{eng.name}</option>
                  ))}
                </select>
              </label>

              <div className="card-actions">
                <button type="button" className="danger" onClick={() => handleDelete(lab)}>
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}