/**
 * Row of mutually exclusive pill buttons.
 * @param label Accessible group name.
 * @param options Array of `{ value, label }`.
 * @param value Selected value.
 * @param onChange Receives the chosen value.
 * @return Segmented control.
 */
export function Segmented({ label, options, value, onChange }) {
  return (
    <div className="segmented inset" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={'btn ' + (value === option.value ? 'on' : 'flat')}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Sort buttons; the active one shows its direction.
 * @param options Array of `{ value, label }`.
 * @param sort Result of `useSort`.
 * @return Sort control.
 */
export function SortBar({ options, sort }) {
  return (
    <div className="row" role="group" aria-label="Sort">
      <span className="sub">Sort by</span>
      {options.map((option) => {
        const active = sort.key === option.value;
        return (
          <button
            key={option.value}
            type="button"
            className={'btn small ' + (active ? 'on' : 'flat')}
            aria-pressed={active}
            onClick={() => sort.choose(option.value)}
          >
            {option.label}
            {active && <span aria-label={sort.ascending ? 'ascending' : 'descending'}>{sort.ascending ? '↑' : '↓'}</span>}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Placeholder shown while a list loads or when it has nothing to show.
 * @param loading True before the first response.
 * @param children Empty-state text.
 * @return Centred paragraph.
 */
export function Empty({ loading, children }) {
  return <p className="empty sub">{loading ? 'Loading…' : children}</p>;
}
