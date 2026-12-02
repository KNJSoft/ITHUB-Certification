import React from 'react';
import { cn } from '../lib/utils';

interface AnimatedBubblesProps {
  variant?: 'hero' | 'card' | 'subtle';
  accent?: 'blue' | 'cyan' | 'emerald' | 'amber';
  className?: string;
}

const ACCENT_CLASSES: Record<NonNullable<AnimatedBubblesProps['accent']>, { orb: string; ring: string }> = {
  blue: {
    orb: 'bg-gradient-to-br from-[#38bdf8]/25 via-[#2563eb]/20 to-transparent border-[#60a5fa]/25',
    ring: 'bg-[#2563eb]/15',
  },
  cyan: {
    orb: 'bg-gradient-to-br from-[#22d3ee]/25 via-[#0284c7]/20 to-transparent border-[#38bdf8]/25',
    ring: 'bg-[#0284c7]/15',
  },
  emerald: {
    orb: 'bg-gradient-to-br from-[#34d399]/22 via-[#059669]/15 to-transparent border-[#34d399]/25',
    ring: 'bg-emerald-500/12',
  },
  amber: {
    orb: 'bg-gradient-to-br from-[#fbbf24]/20 via-[#d97706]/12 to-transparent border-[#fbbf24]/25',
    ring: 'bg-amber-500/12',
  },
};

export const AnimatedBubbles: React.FC<AnimatedBubblesProps> = ({
  variant = 'card',
  accent = 'blue',
  className,
}) => {
  const palette = ACCENT_CLASSES[accent];

  if (variant === 'hero') {
    return (
      <div
        aria-hidden="true"
        className={cn('pointer-events-none select-none absolute inset-0 overflow-hidden', className)}
      >
        <div
          className={cn(
            'bubble-float-a absolute -top-10 -right-8 w-44 h-44 rounded-full border backdrop-blur-xs',
            palette.orb,
          )}
        />
        <div
          className={cn(
            'bubble-float-b absolute top-10 right-24 w-24 h-24 rounded-full border',
            palette.orb,
          )}
        />
        <div
          className={cn(
            'bubble-float-c absolute -bottom-12 left-1/3 w-36 h-36 rounded-full blur-2xl',
            palette.ring,
          )}
        />
        <div
          className={cn(
            'bubble-float-b absolute -bottom-6 right-10 w-16 h-16 rounded-full border',
            palette.orb,
          )}
        />
      </div>
    );
  }

  if (variant === 'subtle') {
    return (
      <div
        aria-hidden="true"
        className={cn('pointer-events-none select-none absolute inset-0 overflow-hidden', className)}
      >
        <div
          className={cn(
            'bubble-float-a absolute -top-7 -right-7 w-24 h-24 rounded-full border',
            palette.orb,
          )}
        />
        <div
          className={cn(
            'bubble-float-c absolute -bottom-8 -left-6 w-20 h-20 rounded-full blur-xl',
            palette.ring,
          )}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none select-none absolute inset-0 overflow-hidden', className)}
    >
      <div
        className={cn(
          'bubble-float-a absolute -top-6 -right-5 w-24 h-24 rounded-full border',
          palette.orb,
        )}
      />
      <div
        className={cn(
          'bubble-float-b absolute bottom-3 right-6 w-10 h-10 rounded-full border',
          palette.orb,
        )}
      />
      <div
        className={cn(
          'bubble-float-c absolute -bottom-8 left-1/4 w-28 h-28 rounded-full blur-2xl',
          palette.ring,
        )}
      />
    </div>
  );
};
