const EQUIPMENT = ['GPU', 'Printer', 'Mac'];

export default function FilterBar({
  q,
  onQChange,
  equipment,
  onToggleEquipment,
  accessible,
  onAccessibleChange,
  fresh,
  onFreshChange,
}) {
  return (
    <section className="filter-bar" aria-labelledby="filters-heading">
      <h2 id="filters-heading">Filter labs</h2>

      <label htmlFor="lab-search">Search by name or building</label>
      <input
        id="lab-search"
        type="search"
        value={q}
        onChange={(e) => onQChange(e.target.value)}
      />

      <fieldset>
        <legend>Needs</legend>
        {EQUIPMENT.map((item) => (
          <label key={item} className="check">
            <input
              type="checkbox"
              checked={equipment.includes(item)}
              onChange={() => onToggleEquipment(item)}
            />
            {item}
          </label>
        ))}
        <label className="check">
          <input
            type="checkbox"
            checked={accessible}
            onChange={(e) => onAccessibleChange(e.target.checked)}
          />
          Accessible seat available
        </label>
      </fieldset>

      <label className="check">
        <input
          type="checkbox"
          checked={fresh}
          onChange={(e) => onFreshChange(e.target.checked)}
        />
        Show fresh data only
      </label>
    </section>
  );
}