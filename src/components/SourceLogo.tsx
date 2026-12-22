import { useState } from 'react';

const SOURCE_LOGO_MAP: Record<string, string> = {
  zoomit: '/src/assets/logos/zoomit.png',
  digiato: '/src/assets/logos/digiato.png',
  quera: '/src/assets/logos/quera.png',
  itresan: '/src/assets/logos/itresan.png',
  toranji: '/src/assets/logos/toranji.jpg',
  sakhtafzarmag: '/src/assets/logos/sakhtafzarmag.png',
  gadgetnews: '/src/assets/logos/gadgetnews.png',
  peivast: '/src/assets/logos/peivast.png',
  itiran: '/src/assets/logos/itiran.png',
  zoomtech: '/src/assets/logos/zoomtech.png',
  techrato: '/src/assets/logos/techrato.png',
};

interface SourceLogoProps {
  sourceId: string;
  name: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export function SourceLogo({ sourceId, name, size = 'md', className = '' }: SourceLogoProps) {
  const [failed, setFailed] = useState(false);
  const logoSrc = SOURCE_LOGO_MAP[sourceId];

  const boxClass =
    size === 'xs'
      ? 'w-4 h-4 rounded-[3px] p-[1px]'
      : size === 'sm'
      ? 'w-[18px] h-[18px] rounded-[4px] p-[1.5px]'
      : 'w-11 h-11 rounded-[8px] p-1.5';

  if (!logoSrc || failed) {
    return (
      <div
        className={`${boxClass} bg-[#005FB8]/12 dark:bg-[#60CDFF]/15 text-[#005FB8] dark:text-[#60CDFF] flex items-center justify-center shrink-0 font-display leading-none ${
          size === 'md' ? 'text-xl' : 'text-[10px]'
        } ${className}`}
        aria-hidden="true"
      >
        {name.charAt(0)}
      </div>
    );
  }

  return (
    <div
      className={`${boxClass} bg-white dark:bg-[#F5F7FA] border border-black/[0.1] dark:border-white/[0.2] flex items-center justify-center shrink-0 overflow-hidden ${className}`}
    >
      <img
        src={logoSrc}
        alt={`لوگوی ${name}`}
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}
