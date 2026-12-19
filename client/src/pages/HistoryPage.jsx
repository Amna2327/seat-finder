import { useEffect, useState } from 'react';
import { apiRequest } from '../api';

// Turns the stored change object into readable text
function describeResourceChanges(changes) {
  const parts = [];
  if (changes.capacity) {
    parts.push(`Capacity ${changes.capacity.from} to ${changes.capacity.to}`);
  }
  if (changes.accessibleSeats) {
    parts.push(`Accessible seats ${changes.accessibleSeats.from} to ${changes.accessibleSeats.to}`);
  }
  if (changes.equipment) {
    const from = changes.equipment.from.join(', ') || 'None';
    const to = changes.equipment.to.join(', ') || 'None';
    parts.push(`Equipment ${from} to ${to}`);
  }
  return parts.join('; ');
}

export default function HistoryPage() {
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const canView = user?.role === 'admin' || user?.role === 'engineer';

  const [labOptions, setLabOptions] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [entries, setEntries] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  // Load the labs this user can see history for
  useEffect(() => {
    if (!canView) return;

    let cancelled = false;

    apiRequest('/api/labs')
      .then((data) => {
        if (cancelled) return;
        const allowed =
          user.role === 'admin'
            ? data.labs
            : data.labs.filter((lab) => lab.canReportOccupancy);
        setLabOptions(allowed);
        if (allowed.length > 0) setSelectedId(allowed[0].id);
        else setStatus('success');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [canView, user?.role]);
  // Load both kinds of history for the selected lab, and merge them
  useEffect(() => {
    if (!selectedId) return;

    let cancelled = false;

    Promise.all([
      apiRequest(`/api/labs/${selectedId}/history`),
      apiRequest(`/api/labs/${selectedId}/resource-history`),
    ])
      .then(([occupancy, resources]) => {
        if (cancelled) return;

        const merged = [
          ...occupancy.logs.map((log) => ({
            key: `o-${log.id}`,
            type: 'Occupancy',
            changedAt: log.changedAt,
            engineer: log.engineer,
            detail: `${log.previousOccupied} to ${log.newOccupied} occupied`,
          })),
          ...resources.logs.map((log) => ({
            key: `r-${log.id}`,
            type: 'Resources',
            changedAt: log.changedAt,
            engineer: log.engineer,
            detail: describeResourceChanges(log.changes),
          })),
        ].sort((a, b) => new Date(b.changedAt) - new Date(a.changedAt));

        setEntries(merged);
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
  }, [selectedId]);

  function handleSelect(event) {
    setSelectedId(event.target.value);
    setStatus('loading');
  }

  if (!canView) {
    return (
      <section>
        <h1>History</h1>
        <p>Only administrators and lab engineers can view history.</p>
      </section>
    );
  }

  return (
    <section>
      <h1>History</h1>
      <p>Occupancy and resource changes, newest first.</p>

      {status === 'success' && labOptions.length === 0 && <p>No labs to show history for.</p>}

      {labOptions.length > 0 && (
        <label className="history-select">
          Lab
          <select value={selectedId} onChange={handleSelect}>
            {labOptions.map((lab) => (
              <option key={lab.id} value={lab.id}>{lab.name}</option>
            ))}
          </select>
        </label>
      )}

      {status === 'loading' && <p>Loading history...</p>}
      {status === 'error' && <p role="alert" className="form-error">{error}</p>}
      {status === 'success' && entries.length === 0 && labOptions.length > 0 && (
        <p>No changes recorded for this lab yet.</p>
      )}

      {status === 'success' && entries.length > 0 && (
        <table className="history-table">
          <thead>
            <tr>
              <th>When</th>
              <th>Type</th>
              <th>Change</th>
              <th>By</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.key}>
                <td>{new Date(entry.changedAt).toLocaleString()}</td>
                <td>{entry.type}</td>
                <td>{entry.detail}</td>
                <td>{entry.engineer ? entry.engineer.name : 'Unknown'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}