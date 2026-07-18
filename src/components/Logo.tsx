// Новая версия знака «МЕЛ» — «бабл»-буквы: та же моностроковая геометрия
// (BR-2), но с сильно увеличенной толщиной линии и расширенными
// промежутками между буквами, чтобы скруглённые торцы не сливались.
const BLOB_STROKE = 42;

const MEL_PATH = {
  m: 'M0,100 L0,0 L35,55 L70,0 L70,100',
  e: ['M130,0 L130,100', 'M130,0 L180,0', 'M130,50 L172,50', 'M130,100 L180,100'],
  l: 'M240,100 L260,0 L300,0 L300,100',
};

interface WordmarkProps {
  color?: string;
  className?: string;
  strokeWidth?: number;
  subtitle?: string;
  showBar?: boolean;
}

/** Словесный знак «МЕЛ». */
export function MelWordmark({ color = '#ffffff', className, strokeWidth = BLOB_STROKE, subtitle, showBar }: WordmarkProps) {
  const letters = (
    <>
      <path d={MEL_PATH.m} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      {MEL_PATH.e.map((d) => (
        <path key={d} d={d} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <path d={MEL_PATH.l} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );

  if (!subtitle) {
    return (
      <svg viewBox="-28 -28 356 156" className={className} fill="none">
        {letters}
      </svg>
    );
  }

  return (
    <svg viewBox="-28 -28 356 220" className={className} fill="none">
      {letters}
      <text x="1" y="185" fontFamily="Manrope, sans-serif" fontWeight={700} fontSize="26" letterSpacing="6" fill={color}>
        {subtitle}
      </text>
      {showBar && <line x1="1" y1="205" x2="71" y2="205" stroke="#c6ff3d" strokeWidth="9" strokeLinecap="round" />}
    </svg>
  );
}

interface MarkProps {
  className?: string;
  color?: string;
  strokeWidth?: number;
}

/** Только буква «М» — используется в иконке приложения. */
export function MelMark({ className, color = '#ffffff', strokeWidth = BLOB_STROKE }: MarkProps) {
  return (
    <svg viewBox="-24 -24 118 148" className={className} fill="none">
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
      <g transform="translate(65,60) scale(0.72)">
        <path
          d={MEL_PATH.m}
          fill="none"
          stroke={stroke}
          strokeWidth={BLOB_STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
