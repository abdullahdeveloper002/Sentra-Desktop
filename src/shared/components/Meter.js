// A thin bar that fills up to `percent`. `tone` is "", "warn" or "danger".
export default function Meter({ percent = 0, tone = "", label }) {
  const safe = Math.max(0, Math.min(100, percent));
  return (
    <div className={`meter ${tone}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(safe)} aria-label={label}>
      <div style={{ width: `${safe}%` }} />
    </div>
  );
}
