import { useId, type CSSProperties } from 'react';

export interface AppIconProps {
  className?: string;
  size?: number | string;
  strokeWidth?: number;
  style?: CSSProperties;
  'aria-hidden'?: boolean | 'true' | 'false';
  'aria-label'?: string;
}

const BASE = import.meta.env.BASE_URL || './';

function createPngIcon(fileName: string) {
  const src = `${BASE}icons/${fileName}.png`;
  return function PngIcon({
    className = 'h-4 w-4',
    size,
    style,
    'aria-hidden': ariaHidden = true,
    'aria-label': ariaLabel,
  }: AppIconProps) {
    const sizeStyle: CSSProperties | undefined =
      size !== undefined ? { width: size, height: size } : undefined;
    return (
      <span
        role={ariaLabel ? 'img' : undefined}
        aria-label={ariaLabel}
        aria-hidden={ariaLabel ? undefined : ariaHidden}
        className={`inline-block shrink-0 align-middle select-none ${className}`}
        style={{
          backgroundColor: 'currentColor',
          WebkitMaskImage: `url("${src}")`,
          maskImage: `url("${src}")`,
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskPosition: 'center',
          WebkitMaskSize: 'contain',
          maskSize: 'contain',
          ...sizeStyle,
          ...style,
        }}
      />
    );
  };
}

export const Activity = createPngIcon('activity');
export const AlertTriangle = createPngIcon('alert-triangle');
export const ArrowDown = createPngIcon('arrow-down');
export const ArrowLeft = createPngIcon('arrow-left');
export const ArrowLeftRight = createPngIcon('arrow-left-right');
export const ArrowUp = createPngIcon('arrow-up');
export const BarChart2 = createPngIcon('bar-chart-2');
export const BarChart3 = createPngIcon('bar-chart-3');
export const Calendar = createPngIcon('calendar');
export const CalendarDays = createPngIcon('calendar-days');
export const Check = createPngIcon('check');
export const ChevronDown = createPngIcon('chevron-down');
export const ChevronLeft = createPngIcon('chevron-left');
export const ChevronRight = createPngIcon('chevron-right');
export const ChevronUp = createPngIcon('chevron-up');
export const Clock = createPngIcon('clock');
export const Cloud = createPngIcon('cloud');
export const CloudOff = createPngIcon('cloud-off');
export const Copy = createPngIcon('copy');
export const Download = createPngIcon('download');
export const ExternalLink = createPngIcon('external-link');
export const EyeOff = createPngIcon('eye-off');
export const FastForward = createPngIcon('fast-forward');
export const FileSpreadsheet = createPngIcon('file-spreadsheet');
export function Flame({
  className = 'h-5 w-5',
  size,
  style,
  'aria-hidden': ariaHidden = true,
  'aria-label': ariaLabel,
}: AppIconProps) {
  const uid = useId();
  const outerId = `${uid}-fo`;
  const innerId = `${uid}-fi`;
  const sizeStyle: CSSProperties | undefined =
    size !== undefined ? { width: size, height: size } : undefined;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : ariaHidden}
      className={`streak-flame-svg inline-block shrink-0 align-middle select-none ${className}`}
      style={{ ...sizeStyle, ...style }}
    >
      <defs>
        <linearGradient id={outerId} x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF9A3C" />
          <stop offset="48%" stopColor="#FF5A1F" />
          <stop offset="100%" stopColor="#D93206" />
        </linearGradient>
        <linearGradient id={innerId} x1="12" y1="9" x2="12" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0A8" />
          <stop offset="55%" stopColor="#FFB830" />
          <stop offset="100%" stopColor="#FF6B1A" />
        </linearGradient>
      </defs>
      {/* Rising sparks */}
      <circle cx="9.2" cy="5.5" r="1.15" fill="#FF9E44" className="streak-flame-spark-1" />
      <circle cx="15.4" cy="4.8" r="0.95" fill="#FFD166" className="streak-flame-spark-2" />
      {/* Outer flickering flame */}
      <path
        className="streak-flame-outer"
        fill={`url(#${outerId})`}
        d="M12.3 2.2C12.3 2.2 16.9 6.3 17.6 10.6C18.1 9.6 18.4 8.7 18.4 8.7C19.8 10.5 20.5 12.6 20.2 14.9C19.7 18.8 16.3 21.8 12.1 21.8C7.7 21.8 4.2 18.6 4.2 14.3C4.2 11.1 6.1 8.6 7.8 6.8C7.8 6.8 7.9 8.7 8.9 9.7C9.2 6.7 10.8 4.1 12.3 2.2Z"
      />
      {/* Bright inner core */}
      <path
        className="streak-flame-inner"
        fill={`url(#${innerId})`}
        d="M12.1 10.2C12.1 10.2 14.9 12.7 15.1 15.6C15.2 17.7 13.8 19.6 11.9 19.6C10.1 19.6 8.8 18 8.9 15.9C9 14.1 10.4 12.4 12.1 10.2Z"
      />
    </svg>
  );
}
export const HelpCircle = createPngIcon('help-circle');
export const Home = createPngIcon('home');
export const List = createPngIcon('list');
export const Maximize2 = createPngIcon('maximize-2');
export const Minus = createPngIcon('minus');
export const MoreHorizontal = createPngIcon('more-horizontal');
export const Pause = createPngIcon('pause');
export const Pencil = createPngIcon('pencil');
export const Play = createPngIcon('play');
export const Plus = createPngIcon('plus');
export const RecordRingIcon = createPngIcon('record-ring-icon');
export const RefreshCw = createPngIcon('refresh-cw');
export const RotateCcw = createPngIcon('rotate-ccw');
export const Save = createPngIcon('save');
export const Search = createPngIcon('search');
export const Share2 = createPngIcon('share-2');
export const SkipForward = createPngIcon('skip-forward');
export const Sliders = createPngIcon('sliders');
export const SlidersHorizontal = createPngIcon('sliders-horizontal');
export const Snowflake = createPngIcon('snowflake');
export const Square = createPngIcon('square');
export const Target = createPngIcon('target');
export const Timer = createPngIcon('timer');
export const Trash2 = createPngIcon('trash-2');
export const TrendingUp = createPngIcon('trending-up');
export const Trophy = createPngIcon('trophy');
export const Undo2 = createPngIcon('undo-2');
export const Unlink = createPngIcon('unlink');
export const Upload = createPngIcon('upload');
export const User = createPngIcon('user');
export const Users = createPngIcon('users');
export const Volume2 = createPngIcon('volume-2');
export const VolumeX = createPngIcon('volume-x');
export const X = createPngIcon('x');
export const Zap = createPngIcon('zap');
