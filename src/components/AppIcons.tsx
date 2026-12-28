import type { CSSProperties } from 'react';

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
export const Flame = createPngIcon('flame');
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
