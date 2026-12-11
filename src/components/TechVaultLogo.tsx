export function TechVaultLogo({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <rect
          x="2"
          y="2"
          width="32"
          height="32"
          rx="9"
          fill="url(#techvault_grad)"
        />
        <path
          d="M11 12.5H25M18 12.5V24.5M12.5 21.5L18 25L23.5 21.5"
          stroke="#F8FAFC"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="11" cy="12.5" r="2" fill="#38BDF8" />
        <circle cx="25" cy="12.5" r="2" fill="#38BDF8" />
        <defs>
          <linearGradient
            id="techvault_grad"
            x1="2"
            y1="2"
            x2="34"
            y2="34"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#2563EB" />
            <stop offset="1" stopColor="#0EA5E9" />
          </linearGradient>
        </defs>
      </svg>
      <span className="flex flex-col leading-none">
        <span className="text-base font-bold tracking-tight text-white">
          Tech<span className="text-sky-400">Vault</span>
        </span>
        <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
          Eng. Hub
        </span>
      </span>
    </span>
  );
}
