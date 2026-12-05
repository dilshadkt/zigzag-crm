import React from "react";

// Self-contained dashboard illustration for the client portal login.
const PortalIllustration = () => (
  <div className="relative w-full max-w-[520px] mx-auto">
    <style>{`
      @keyframes portalFloatA { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-10px) } }
      @keyframes portalFloatB { 0%,100% { transform: translateY(0) } 50% { transform: translateY(9px) } }
      .portal-float-a { animation: portalFloatA 6s ease-in-out infinite; }
      .portal-float-b { animation: portalFloatB 7s ease-in-out infinite; }
      @media (prefers-reduced-motion: reduce) {
        .portal-float-a, .portal-float-b { animation: none; }
      }
    `}</style>

    <svg
      viewBox="0 0 520 420"
      className="w-full h-auto drop-shadow-2xl"
      role="img"
      aria-label="Illustration of a client dashboard showing leads, campaigns and growth"
    >
      <defs>
        <linearGradient id="pi-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3F8CFF" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#3F8CFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="pi-bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6FA8FF" />
          <stop offset="100%" stopColor="#3F8CFF" />
        </linearGradient>
      </defs>

      {/* soft background blobs */}
      <circle cx="90" cy="80" r="70" fill="#ffffff" opacity="0.08" />
      <circle cx="450" cy="350" r="90" fill="#ffffff" opacity="0.07" />

      {/* main dashboard window */}
      <rect x="40" y="50" width="400" height="300" rx="20" fill="#ffffff" />
      <path d="M40 70a20 20 0 0 1 20-20h360a20 20 0 0 1 20 20v18H40z" fill="#EEF4FF" />
      <circle cx="62" cy="69" r="4.5" fill="#FF8A8A" />
      <circle cx="78" cy="69" r="4.5" fill="#FFD36B" />
      <circle cx="94" cy="69" r="4.5" fill="#7AD9A0" />
      <rect x="140" y="63" width="150" height="12" rx="6" fill="#DCE7FB" />

      {/* sidebar */}
      <rect x="40" y="88" width="62" height="262" fill="#F7FAFF" />
      <rect x="54" y="106" width="34" height="34" rx="10" fill="#3F8CFF" />
      <rect x="62" y="118" width="18" height="3" rx="1.5" fill="#fff" />
      <rect x="62" y="125" width="12" height="3" rx="1.5" fill="#fff" opacity="0.8" />
      {[160, 192, 224, 256].map((y) => (
        <g key={y}>
          <rect x="56" y={y} width="30" height="8" rx="4" fill="#DCE7FB" />
        </g>
      ))}

      {/* stat tiles */}
      <rect x="118" y="104" width="96" height="58" rx="12" fill="#F4F8FF" />
      <rect x="130" y="116" width="40" height="6" rx="3" fill="#B6C7E6" />
      <text x="130" y="147" fontSize="20" fontWeight="700" fill="#1F2A44">1,284</text>

      <rect x="224" y="104" width="96" height="58" rx="12" fill="#F4F8FF" />
      <rect x="236" y="116" width="40" height="6" rx="3" fill="#B6C7E6" />
      <text x="236" y="147" fontSize="20" fontWeight="700" fill="#1F2A44">38%</text>

      <rect x="330" y="104" width="96" height="58" rx="12" fill="#F4F8FF" />
      <rect x="342" y="116" width="40" height="6" rx="3" fill="#B6C7E6" />
      <text x="342" y="147" fontSize="20" fontWeight="700" fill="#1F2A44">12</text>

      {/* line chart */}
      <rect x="118" y="176" width="190" height="158" rx="12" fill="#F9FBFF" stroke="#E6EEFB" />
      <rect x="130" y="188" width="56" height="6" rx="3" fill="#B6C7E6" />
      {[228, 254, 280, 306].map((y) => (
        <line key={y} x1="130" x2="296" y1={y} y2={y} stroke="#E6EEFB" strokeDasharray="3 4" />
      ))}
      <path
        d="M130 292 C150 280 160 262 180 266 C200 270 208 236 228 238 C250 240 256 214 276 212 L296 206 L296 318 L130 318 Z"
        fill="url(#pi-area)"
      />
      <path
        d="M130 292 C150 280 160 262 180 266 C200 270 208 236 228 238 C250 240 256 214 276 212 L296 206"
        fill="none"
        stroke="#3F8CFF"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="296" cy="206" r="5" fill="#fff" stroke="#3F8CFF" strokeWidth="3" />

      {/* bar chart */}
      <rect x="318" y="176" width="108" height="158" rx="12" fill="#F9FBFF" stroke="#E6EEFB" />
      <rect x="330" y="188" width="44" height="6" rx="3" fill="#B6C7E6" />
      {[
        [334, 70],
        [352, 104],
        [370, 84],
        [388, 126],
        [406, 98],
      ].map(([x, h]) => (
        <rect key={x} x={x} y={318 - h} width="12" height={h} rx="6" fill="url(#pi-bar)" />
      ))}
    </svg>

    {/* floating: new leads card */}
    <div className="portal-float-a absolute -left-2 sm:-left-6 top-[58%] bg-white rounded-2xl shadow-xl shadow-blue-900/20 px-4 py-3 flex items-center gap-3">
      <span className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 17l6-6 4 4 8-8" />
          <path d="M15 7h6v6" />
        </svg>
      </span>
      <div className="leading-tight">
        <p className="text-[11px] text-slate-400 font-medium">New leads</p>
        <p className="text-sm font-bold text-slate-800">
          +24% <span className="text-emerald-500 text-[11px] font-semibold">this week</span>
        </p>
      </div>
    </div>

    {/* floating: campaign card */}
    <div className="portal-float-b absolute -right-2 sm:-right-4 top-[14%] bg-white rounded-2xl shadow-xl shadow-blue-900/20 px-4 py-3 flex items-center gap-3">
      <span className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3F8CFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1z" />
          <path d="M16 9a4 4 0 0 1 0 6" />
          <path d="M19 6a8 8 0 0 1 0 12" />
        </svg>
      </span>
      <div className="leading-tight">
        <p className="text-[11px] text-slate-400 font-medium">Campaigns</p>
        <p className="text-sm font-bold text-slate-800">
          3 live <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 align-middle ml-0.5" />
        </p>
      </div>
    </div>
  </div>
);

export default PortalIllustration;
