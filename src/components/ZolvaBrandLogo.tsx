import React, { useId } from 'react';

interface ZolvaBrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  dark?: boolean;
  subtitle?: string;
}

export const ZolvaBrandLogo: React.FC<ZolvaBrandLogoProps> = ({
  size = 'md',
  dark = true,
  subtitle = 'Driver MEI • Coleta Full',
}) => {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');

  const iconDim = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const titleSize = size === 'sm' ? 'text-[16px]' : size === 'lg' ? 'text-[22px]' : 'text-[18px]';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div className={`${iconDim} shrink-0 drop-shadow-[0_6px_16px_rgba(0,0,0,0.55)]`}>
        <svg viewBox="0 0 64 64" className="w-full h-full block" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`bg-${uid}`} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E1730" />
              <stop offset="100%" stopColor="#09070F" />
            </linearGradient>
            <linearGradient id={`rim-${uid}`} x1="32" y1="0" x2="32" y2="64" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E9D5FF" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#A855F7" stopOpacity="0.08" />
            </linearGradient>
            <linearGradient id={`top-${uid}`} x1="16" y1="16" x2="48" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F3E8FF" />
              <stop offset="55%" stopColor="#C084FC" />
              <stop offset="100%" stopColor="#9333EA" />
            </linearGradient>
            <linearGradient id={`bot-${uid}`} x1="16" y1="48" x2="48" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6D28D9" />
              <stop offset="55%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#DDD6FE" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#bg-${uid})`} />
          <rect
            x="0.75"
            y="0.75"
            width="62.5"
            height="62.5"
            rx="15.25"
            stroke={`url(#rim-${uid})`}
            strokeWidth="1.25"
          />
          <path
            d="M33.5 26L39 31.5L28 42.5H46.5C48.16 42.5 49.5 43.84 49.5 45.5V46.5C49.5 48.16 48.16 49.5 46.5 49.5H17.5C15.84 49.5 14.5 48.16 14.5 46.5V44.2L33.5 26Z"
            fill={`url(#bot-${uid})`}
          />
          <path
            d="M17.5 14.5H46.5C48.16 14.5 49.5 15.84 49.5 17.5V19.8L33 36.3L27.5 30.8L36 22.3H17.5C15.84 22.3 14.5 20.96 14.5 19.3V17.5C14.5 15.84 15.84 14.5 17.5 14.5Z"
            fill={`url(#top-${uid})`}
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-semibold tracking-[-0.04em] ${titleSize} ${
            dark ? 'text-white' : 'text-[#171226]'
          }`}
        >
          Zolva
        </span>
        {subtitle && (
          <span className="font-mono text-[9.5px] font-medium tracking-[0.16em] uppercase text-purple-300/75 mt-1 whitespace-nowrap">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
