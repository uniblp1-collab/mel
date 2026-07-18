const MEL_PATH = {
  m: 'M0,100 L0,0 L35,55 L70,0 L70,100',
  e: ['M100,0 L100,100', 'M100,0 L150,0', 'M100,50 L144,50', 'M100,100 L150,100'],
  l: 'M180,100 L200,0 L240,0 L240,100',
};

interface WordmarkProps {
  color?: string;
  className?: string;
  strokeWidth?: number;
}

/** Словесный знак «МЕЛ» — моностроковые буквы, круглые торцы (см. BR-2). */
export function MelWordmark({ color = '#ffffff', className, strokeWidth = 18 }: WordmarkProps) {
  return (
    <svg viewBox="-14 -14 268 128" className={className} fill="none">
      <path d={MEL_PATH.m} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      {MEL_PATH.e.map((d) => (
        <path key={d} d={d} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <path d={MEL_PATH.l} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface MarkProps {
  className?: string;
  color?: string;
  strokeWidth?: number;
}

/** Только буква «М» — используется в иконке приложения. */
export function MelMark({ className, color = '#ffffff', strokeWidth = 20 }: MarkProps) {
  return (
    <svg viewBox="0 0 70 100" className={className} fill="none">
      <path d={MEL_PATH.m} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface IconProps {
  size?: number;
  variant?: 'dark' | 'accent' | 'light';
  className?: string;
}

export function MelIcon({ size = 40, variant = 'dark', className }: IconProps) {
  const bg = variant === 'dark' ? '#12141a' : variant === 'accent' ? '#c6ff3d' : '#ffffff';
  const stroke = variant === 'accent' || variant === 'light' ? '#12141a' : '#ffffff';
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" className={className}>
      <rect width="200" height="200" rx="46" fill={bg} />
      <g transform="translate(63,58) scale(0.74)">
        <path
          d={MEL_PATH.m}
          fill="none"
          stroke={stroke}
          strokeWidth={20}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <line x1="66" y1="152" x2="134" y2="152" stroke={variant === 'dark' ? '#c6ff3d' : stroke} strokeWidth={11} strokeLinecap="round" />
    </svg>
  );
}
