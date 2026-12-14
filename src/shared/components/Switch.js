// An on / off switch.
export default function Switch({ on, onChange, label, disabled }) {
  return (
    <button type="button" className="switch" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} />
  );
}
