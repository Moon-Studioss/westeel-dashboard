// Light-grey drafting-style line drawings behind the landing card (decorative only).
const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.25,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
const label = { fill: "currentColor", stroke: "none", fontSize: 9, letterSpacing: 1 } as const;
const dash = { strokeDasharray: "8 3 1.5 3", strokeWidth: 0.9 } as const;

function Plus({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 12 12" className={`absolute w-3 hidden lg:block ${className}`} {...line}>
      <path d="M6 1 V11 M1 6 H11" />
    </svg>
  );
}

export function ConstructionDoodles() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0" style={{ color: "var(--doodle)" }}>
      {/* Roof truss on supports */}
      <svg viewBox="0 0 270 90" className="absolute left-4 top-6 w-[200px] lg:left-[4%] lg:top-[7%] lg:w-[270px]" {...line}>
        <path d="M10 70 L130 14 L250 70 Z" />
        <path d="M40 70 V56 M70 70 V42 M100 70 V28 M130 70 V14 M160 70 V28 M190 70 V42 M220 70 V56" />
        <path d="M40 70 L70 42 M70 70 L100 28 M100 70 L130 14 M220 70 L190 42 M190 70 L160 28 M160 70 L130 14" />
        <path d="M10 70 L4 80 H16 Z M2 84 H18 M242 84 H258" />
        <circle cx="250" cy="76" r="5" />
      </svg>

      {/* North arrow */}
      <svg viewBox="0 0 40 52" className="absolute hidden lg:block left-[34%] top-[10%] w-10" {...line}>
        <text x="20" y="10" textAnchor="middle" {...label}>N</text>
        <circle cx="20" cy="32" r="14" />
        <path d="M20 20 L25 40 L20 36 L15 40 Z" />
      </svg>

      {/* Hex nut */}
      <svg viewBox="0 0 50 50" className="absolute hidden lg:block left-[24%] top-[42%] w-[46px]" {...line}>
        <path d="M43 25 L34 40.6 H16 L7 25 L16 9.4 H34 Z" />
        <circle cx="25" cy="25" r="8" />
        <circle cx="25" cy="25" r="13" strokeDasharray="2 3" />
      </svg>

      {/* Tower crane lifting a beam */}
      <svg viewBox="0 0 210 300" className="absolute left-2 bottom-0 w-[150px] lg:left-[9%] lg:w-[210px]" {...line}>
        <path d="M60 284 V70 M76 284 V70" />
        <path d="M60 284 L76 270 L60 250 L76 230 L60 210 L76 190 L60 170 L76 150 L60 130 L76 110 L60 90 L76 70" />
        <path d="M10 70 H196 V66 M16 62 H60 L76 58 L196 66" />
        <path d="M76 70 L93 59.1 L110 70 L127 61.4 L144 70 L161 63.7 L178 70 L196 66" />
        <path d="M60 70 L50 62 L40 70 L30 62 L20 70" />
        <path d="M14 70 v14 h18 v-14 M20 70 v14 M26 70 v14" />
        <path d="M60 62 L68 28 L76 58 M68 28 L178 64.8 M68 28 L16 62" />
        <path d="M76 72 h10 v10 h-10" />
        <path d="M144 70 v4 h12 v-4 M150 74 V144 M150 146 L134 162 M150 146 L166 162" />
        <circle cx="150" cy="146" r="2" />
        <path d="M126 162 h48 v8 h-48 Z M126 164 h48 M126 168 h48" />
        <path d="M196 70 A128 128 0 0 0 184 16 M184 16 l-0.5 6 M184 16 l4.9 3.5" strokeDasharray="4 4" />
        <path d="M52 290 v-6 h32 v6 M24 290 H112" />
        <path d="M30 298 l8 -8 M42 298 l8 -8 M54 298 l8 -8 M66 298 l8 -8 M78 298 l8 -8 M90 298 l8 -8 M102 298 l8 -8" />
      </svg>

      {/* Datum level */}
      <svg viewBox="0 0 150 30" className="absolute hidden lg:block left-[30%] bottom-[9%] w-[150px]" {...line}>
        <path d="M2 22 H148 M16 22 L10 12 H22 Z" />
        <text x="28" y="17" {...label}>EL +0.000</text>
      </svg>

      {/* PEB portal frame elevation with gridlines and dimensions */}
      <svg viewBox="0 0 340 210" className="absolute hidden lg:block right-[5%] top-[9%] w-[340px]" {...line}>
        <path d="M14 172 H326 M30 172 v8 h24 v-8 M286 172 v8 h24 v-8" />
        <path d="M36 172 V86 L170 72 L304 86 V172" />
        <path d="M42 172 L48 104 L80 92 L170 82 L260 92 L292 104 L298 172" />
        <path d="M36 86 L48 104 M304 86 L292 104 M170 72 V82" />
        {[56, 78, 100, 122, 144, 196, 218, 240, 262, 284].map((x) => (
          <path key={x} d={`M${x} ${(72 + Math.abs(x - 170) * 0.1045).toFixed(1)} v-4`} />
        ))}
        <path d="M42 22 V70 M298 22 V70" {...dash} />
        <circle cx="42" cy="14" r="8" />
        <circle cx="298" cy="14" r="8" />
        <text x="42" y="17" textAnchor="middle" {...label}>A</text>
        <text x="298" y="17" textAnchor="middle" {...label}>B</text>
        <path d="M42 198 H298 M38 202 l8 -8 M294 202 l8 -8" />
        <text x="170" y="193" textAnchor="middle" {...label}>24 000</text>
        <path d="M20 86 V172 M16 90 l8 -8 M16 176 l8 -8" />
        <text x="13" y="129" textAnchor="middle" transform="rotate(-90 13 129)" {...label}>7 500</text>
      </svg>

      {/* I-section with centrelines */}
      <svg viewBox="0 0 150 160" className="absolute hidden lg:block right-[20%] bottom-[12%] w-[150px]" {...line}>
        <path d="M30 20 H110 V29 H74 V121 H110 V130 H30 V121 H66 V29 H30 Z" />
        <path d="M70 12 V138 M16 75 H124" {...dash} />
        <path d="M132 20 V130 M128 24 l8 -8 M128 134 l8 -8" />
        <text x="143" y="75" textAnchor="middle" transform="rotate(-90 143 75)" {...label}>300</text>
        <path d="M30 146 H110 M26 150 l8 -8 M106 150 l8 -8" />
        <text x="70" y="157" textAnchor="middle" {...label}>140</text>
      </svg>

      {/* Hard hat */}
      <svg viewBox="0 0 120 84" className="absolute right-4 bottom-8 w-[90px] lg:right-[6%] lg:bottom-[8%] lg:w-[120px]" {...line}>
        <path d="M20 62 C20 34 38 18 60 18 C82 18 100 34 100 62" />
        <path d="M50 19 C50 30 52 46 52 62 M70 19 C70 30 68 46 68 62" />
        <path d="M8 62 H112 Q114 70 106 70 H14 Q6 70 8 62 Z" />
        <path d="M30 46 C33 36 39 30 45 27" />
      </svg>

      <Plus className="right-[30%] top-[18%]" />
      <Plus className="left-[18%] top-[32%]" />
      <Plus className="right-[27%] bottom-[34%]" />
      <Plus className="left-[33%] bottom-[26%]" />
    </div>
  );
}
