type IconProps = { className?: string };

const base = {
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export function ChevronIcon({ className }: IconProps) {
  return <svg {...base} width={14} height={14} className={className}><path d="m6 9 6 6 6-6" /></svg>;
}

export function SidebarIcon({ className }: IconProps) {
  return <svg {...base} className={className}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /></svg>;
}

export function SidebarRightIcon({ className }: IconProps) {
  return <svg {...base} className={className}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M15 3v18" /></svg>;
}

export function SearchIcon({ className }: IconProps) {
  return <svg {...base} width={14} height={14} className={className}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>;
}

export function CloseIcon({ className }: IconProps) {
  return <svg {...base} className={className}><path d="M18 6 6 18M6 6l12 12" /></svg>;
}

export function CollapseAllIcon({ className }: IconProps) {
  return <svg {...base} className={className}><path d="m7 20 5-5 5 5M7 4l5 5 5-5" /></svg>;
}

export function ArrowIcon({ className, direction }: IconProps & { direction: 'left' | 'right' }) {
  return (
    <svg {...base} className={className}>
      {direction === 'left' ? <path d="m15 18-6-6 6-6" /> : <path d="m9 18 6-6-6-6" />}
    </svg>
  );
}

export function LinkIcon({ className }: IconProps) {
  return <svg {...base} width={14} height={14} className={className}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>;
}

export function ListIcon({ className }: IconProps) {
  return <svg {...base} width={14} height={14} className={className}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>;
}

export function TagIcon({ className }: IconProps) {
  return <svg {...base} width={14} height={14} className={className}><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" /><circle cx="7.5" cy="7.5" r=".5" fill="currentColor" /></svg>;
}

export function TextIcon({ className }: IconProps) {
  return <svg {...base} width={14} height={14} className={className}><path d="M17 6.1H3M21 12.1H3M15.1 18H3" /></svg>;
}
