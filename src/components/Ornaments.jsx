// Hand-drawn SVG decorations: wreath, garland with lights, wall lanterns, holly.

const LEAVES = ["#1d5a33", "#26703f", "#174a2a", "#2f7d48"];

function Leaf({ x, y, a, s, c }) {
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}
      d="M0 0c6-6 15-8 24-6-3 2-3 5-1 8-4 0-7 2-8 5-2-3-6-4-9-2 1-2 0-4-6-5z"
      fill={c}
      stroke="#0f3a1f"
      strokeWidth="0.6"
    />
  );
}

export function Wreath({ className }) {
  const leaves = [];
  const berries = [];
  for (let i = 0; i < 46; i++) {
    const t = (i / 46) * Math.PI * 2;
    const r = 52 + (i % 3) * 7;
    leaves.push(
      <Leaf key={i} x={80 + Math.cos(t) * r} y={80 + Math.sin(t) * r} a={(t * 180) / Math.PI + 90 + (i % 2 ? 40 : -30)} s={0.95 + (i % 4) * 0.12} c={LEAVES[i % 4]} />
    );
    if (i % 4 === 1)
      berries.push(<circle key={"b" + i} cx={80 + Math.cos(t + 0.1) * 58} cy={80 + Math.sin(t + 0.1) * 58} r="4.2" fill="url(#berry)" />);
  }
  return (
    <svg className={className} viewBox="0 0 160 190" aria-hidden="true">
      <defs>
        <radialGradient id="berry" cx="35%" cy="30%">
          <stop offset="0" stopColor="#ff8a95" />
          <stop offset=".35" stopColor="#d21f36" />
          <stop offset="1" stopColor="#6e0a17" />
        </radialGradient>
        <linearGradient id="bow" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#d4243c" />
          <stop offset="1" stopColor="#7a0f1f" />
        </linearGradient>
      </defs>
      <circle cx="80" cy="80" r="60" fill="none" stroke="#123d22" strokeWidth="18" opacity=".9" />
      {leaves}
      {berries}
      {/* pinecones */}
      <ellipse cx="44" cy="112" rx="7" ry="10" fill="#6b4220" transform="rotate(-30 44 112)" />
      <ellipse cx="118" cy="46" rx="6" ry="9" fill="#6b4220" transform="rotate(40 118 46)" />
      {/* bow */}
      <g transform="translate(80 138)">
        <path d="M0 0c-14-14-34-14-34-2s20 12 34 2z" fill="url(#bow)" />
        <path d="M0 0c14-14 34-14 34-2s-20 12-34 2z" fill="url(#bow)" />
        <path d="M-3 2l-12 44 10-6 5 9 3-47z" fill="#a3172b" />
        <path d="M3 2l12 44-10-6-5 9-3-47z" fill="#8e1124" />
        <rect x="-7" y="-7" width="14" height="13" rx="4" fill="#b81d33" />
      </g>
    </svg>
  );
}

export function Garland({ className }) {
  const bulbs = [];
  const colors = ["#ffe6a3", "#ff4a5c", "#ffd04d", "#5ee08a", "#6cb8ff"];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const x = 10 + t * 380;
    const y = 18 + Math.sin(t * Math.PI) * 26 + Math.sin(t * Math.PI * 4) * 6;
    bulbs.push(<circle key={i} className="bulb" cx={x} cy={y + 8} r="4.2" fill={colors[i % 5]} style={{ "--d": `${(i * 0.37) % 2.4}s` }} />);
  }
  const leaves = [];
  for (let i = 0; i < 60; i++) {
    const t = i / 60;
    const x = 6 + t * 388;
    const y = 14 + Math.sin(t * Math.PI) * 26 + Math.sin(t * Math.PI * 4) * 6;
    leaves.push(<Leaf key={i} x={x} y={y} a={(i * 67) % 360} s={0.7} c={LEAVES[i % 4]} />);
  }
  return (
    <svg className={className} viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true">
      {leaves}
      {bulbs}
    </svg>
  );
}

export function Lantern({ className }) {
  return (
    <svg className={className} viewBox="0 0 60 120" aria-hidden="true">
      <defs>
        <radialGradient id="flame" cx="50%" cy="60%">
          <stop offset="0" stopColor="#fff7d6" />
          <stop offset=".4" stopColor="#ffcf6b" />
          <stop offset="1" stopColor="#ff9a2e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M30 2v14" stroke="#1d1410" strokeWidth="4" />
      <path d="M14 22h32l-6-8H20z" fill="#2a1d16" />
      <rect x="16" y="22" width="28" height="56" rx="3" fill="rgba(255,214,140,.35)" stroke="#2a1d16" strokeWidth="4" />
      <path d="M30 22v56" stroke="#2a1d16" strokeWidth="2" />
      <ellipse className="flame" cx="30" cy="56" rx="10" ry="16" fill="url(#flame)" />
      <path d="M12 80h36l-4 8H16z" fill="#2a1d16" />
    </svg>
  );
}

export function Holly({ className }) {
  return (
    <svg className={className} viewBox="0 0 64 40" aria-hidden="true">
      <path d="M30 22c-6-9-17-12-27-8 4 2 5 6 3 9 4-1 8 1 9 5 3-3 8-4 12-2-1-2 0-3 3-4z" fill="#1f5a34" />
      <path d="M34 22c6-9 17-12 27-8-4 2-5 6-3 9-4-1-8 1-9 5-3-3-8-4-12-2 1-2 0-3-3-4z" fill="#2a6b40" />
      <circle cx="28" cy="26" r="4.4" fill="#b3122a" />
      <circle cx="36" cy="27" r="4.4" fill="#c8182f" />
      <circle cx="32" cy="20.5" r="4.4" fill="#d21f36" />
      <circle cx="30.6" cy="19.3" r="1.2" fill="#fff" opacity=".7" />
    </svg>
  );
}
