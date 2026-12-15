// The Sentra Desktop logo: a PC screen whose picture is a voice wave.
// Same drawing as build/logo.svg (that file also makes the app icon).
// The tile and the screen follow the accent colour; the monitor is always white.
export default function Logo({ size = 24 }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <rect width="512" height="512" rx="116" fill="var(--brand)" />
      <rect x="84" y="102" width="344" height="248" rx="46" fill="#fff" />
      <rect x="110" y="128" width="292" height="196" rx="26" style={{ fill: "color-mix(in srgb, var(--brand) 58%, #000)" }} />
      <g style={{ fill: "color-mix(in srgb, var(--brand) 45%, #fff)" }}>
        <rect x="156" y="200" width="28" height="52" rx="14" />
        <rect x="200" y="172" width="28" height="108" rx="14" />
        <rect x="298" y="172" width="28" height="108" rx="14" />
        <rect x="342" y="200" width="28" height="52" rx="14" />
      </g>
      <rect x="242" y="150" width="28" height="152" rx="14" fill="#fff" />
      <rect x="230" y="350" width="52" height="38" fill="#fff" />
      <rect x="158" y="382" width="196" height="30" rx="15" fill="#fff" />
    </svg>
  );
}
