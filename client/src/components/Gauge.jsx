const TICKS = 37;

/**
 * Dial of tick marks showing how many devices are online.
 * @param online Online device count.
 * @param total Device count.
 * @return Gauge graphic with its readout.
 */
export default function Gauge({ online, total }) {
  const lit = total ? Math.round((TICKS * online) / total) : 0;
  return (
    <div className="gauge">
      <svg viewBox="0 0 288 166" role="img" aria-label={`${online} of ${total} devices online`}>
        {Array.from({ length: TICKS }, (_, i) => (
          <line
            key={i}
            className={i < lit ? 'lit' : undefined}
            x1="144" x2="144" y1="12" y2="42"
            transform={`rotate(${-90 + (180 * i) / (TICKS - 1)} 144 150)`}
            opacity={i < lit ? 0.35 + (0.65 * i) / lit : 0.14}
          />
        ))}
      </svg>
      <div className="readout" aria-hidden="true">
        <b>{online}/{total}</b>
        <span className="sub">devices online</span>
      </div>
    </div>
  );
}
