// A range input with a filled track. `size="large"` is the tall touch-friendly one
// used for volume and brightness. `quiet` greys the fill (for example when muted).
export default function Slider({ value, min = 0, max = 100, step = 1, onChange, label, size = "", quiet = false }) {
  const position = (value - min) / (max - min);
  return (
    <input
      type="range"
      className={["slider", size, quiet && "quiet"].filter(Boolean).join(" ")}
      style={{ "--p": position }}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={label}
    />
  );
}
