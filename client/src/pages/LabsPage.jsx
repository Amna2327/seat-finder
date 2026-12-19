import { useEffect, useState } from 'react';
import { apiRequest } from '../api';
import LabCard from '../components/LabCard';
import FilterBar from '../components/FilterBar';

export default function LabsPage() {
  const [q, setQ] = useState('');
  const [equipment, setEquipment] = useState([]);
  const [accessible, setAccessible] = useState(false);
  const [fresh, setFresh] = useState(
    () => localStorage.getItem('filterFresh') !== 'false'
  );

  const [allNames, setAllNames] = useState([]);
  const [labs, setLabs] = useState([]);
  const [summary, setSummary] = useState({ labCount: 0, totalFreeSeats: 0 });
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  // Remember the "fresh only" choice in this browser
  useEffect(() => {
    localStorage.setItem('filterFresh', String(fresh));
  }, [fresh]);

  // Load every lab name once, for the search suggestions
  useEffect(() => {
    apiRequest('/api/labs')
      .then((data) => setAllNames(data.labs.map((lab) => lab.name)))
      .catch(() => {});
  }, []);

  // Fetch again whenever a filter changes
  useEffect(() => {
    let cancelled = false;

    async function load() {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (equipment.length) params.set('equipment', equipment.join(','));
      if (accessible) params.set('accessible', 'true');
      if (fresh) params.set('fresh', 'true');

      const query = params.toString();
      setStatus('loading');

      try {
        const data = await apiRequest(`/api/labs${query ? `?${query}` : ''}`);
        if (cancelled) return;
        setLabs(data.labs);
        setSummary(data.summary);
        setStatus('success');
      } catch (err) {
        if (cancelled) return;
        setError(err.message);
        setStatus('error');
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [q, equipment, accessible, fresh]);

  function toggleEquipment(item) {
    setEquipment((prev) =>
      prev.includes(item) ? prev.filter((e) => e !== item) : [...prev, item]
    );
  }

  return (
    <section>
      <h1>Labs</h1>

      <FilterBar
        q={q}
        onQChange={setQ}
        suggestions={allNames}
        equipment={equipment}
        onToggleEquipment={toggleEquipment}
        accessible={accessible}
        onAccessibleChange={setAccessible}
        fresh={fresh}
        onFreshChange={setFresh}
      />

      {status === 'loading' && <p>Loading labs...</p>}

      {status === 'error' && (
        <p role="alert">Could not load labs: {error}</p>
      )}

      {status === 'success' && (
        <>
          <p aria-live="polite">
            {summary.labCount} labs shown, {summary.totalFreeSeats} free seats in total.
          </p>

          {labs.length === 0 ? (
            <p>No labs match these filters.</p>
          ) : (
            <div className="lab-grid">
              {labs.map((lab) => (
                <LabCard key={lab.id} lab={lab} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}