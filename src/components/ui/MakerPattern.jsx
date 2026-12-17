/**
 * Subtle SVG maker-lab patterns inspired by circuit traces, robotics nodes,
 * and modular construction pieces.
 */

export function HeroCircuitBackdrop() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
      viewBox="0 0 960 400"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
    >
      {/* Subtle modular dot matrix */}
      <defs>
        <pattern
          id="tech-era-nodes"
          x="0"
          y="0"
          width="36"
          height="36"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="18" cy="18" r="1.4" fill="#D6CCEF" />
        </pattern>
      </defs>
      <rect width="960" height="400" fill="url(#tech-era-nodes)" />

      {/* Discreet circuit traces & circular connection nodes */}
      <path
        d="M580 56 H688 L724 92 H876"
        stroke="#B8A6E2"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M640 296 H744 L782 258 H912"
        stroke="#B8A6E2"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M724 92 V186 L760 222 H848"
        stroke="#9277CD"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="580" cy="56" r="4" fill="#2C1E4A" stroke="#D6CCEF" strokeWidth="1.8" />
      <circle cx="724" cy="92" r="4.5" fill="#72B52B" />
      <circle cx="876" cy="92" r="4" fill="#2C1E4A" stroke="#D6CCEF" strokeWidth="1.8" />
      <circle cx="640" cy="296" r="4" fill="#2C1E4A" stroke="#D6CCEF" strokeWidth="1.8" />
      <circle cx="848" cy="222" r="4.5" fill="#72B52B" />
      <circle cx="912" cy="258" r="4" fill="#2C1E4A" stroke="#D6CCEF" strokeWidth="1.8" />

      {/* Subtle circular gear-inspired rings */}
      <circle
        cx="840"
        cy="152"
        r="54"
        stroke="#B8A6E2"
        strokeWidth="1.2"
        strokeDasharray="6 6"
      />
      <circle cx="840" cy="152" r="30" stroke="#9277CD" strokeWidth="1.2" />
    </svg>
  );
}
