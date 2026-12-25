interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width="28"
        height="20"
        viewBox="0 0 28 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="28" height="20" rx="5" fill="#ff2e43" />
        <path d="M11.5 6.2L18.2 10L11.5 13.8V6.2Z" fill="#ffffff" />
      </svg>
      <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 dark:text-white">
        Mine YouTube
      </span>
    </div>
  );
}
