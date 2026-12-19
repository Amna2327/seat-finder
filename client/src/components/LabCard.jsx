export default function LabCard({ lab }) {
  return (
    <article className="lab-card">
      <h3>{lab.name}</h3>
      <p>{lab.building}</p>
      <p>{lab.freeSeats} of {lab.capacity} seats free</p>
      <p>Accessible seats free: {lab.freeAccessibleSeats} of {lab.accessibleSeats}</p>
      <p>Equipment: {lab.equipment.length ? lab.equipment.join(', ') : 'None'}</p>
      <p className="lab-engineer">
        Engineer: {lab.engineer ? lab.engineer.name : 'Unassigned'}
      </p>
      {lab.isStale && <p className="stale">Stale data</p>}
    </article>
  );
}