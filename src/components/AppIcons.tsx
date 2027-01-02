import { useId, type CSSProperties } from 'react';
export {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUp,
  BarChart2,
  BarChart3,
  Calendar,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Download,
  ExternalLink,
  EyeOff,
  FastForward,
  FileSpreadsheet,
  HelpCircle,
  Home,
  List,
  Maximize2,
  Minimize2,
  Minus,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Share2,
  SkipForward,
  Sliders,
  SlidersHorizontal,
  Snowflake,
  Square,
  Timer,
  Trash2,
  TrendingUp,
  Trophy,
  Undo2,
  Unlink,
  Upload,
  User,
  Users,
  Video,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';

export interface AppIconProps {
  className?: string;
  size?: number | string;
  strokeWidth?: number;
  style?: CSSProperties;
  'aria-hidden'?: boolean | 'true' | 'false';
  'aria-label'?: string;
}

export function RecordRingIcon({
  className = 'h-5 w-5',
  size,
  style,
  'aria-hidden': ariaHidden = true,
  'aria-label': ariaLabel,
}: AppIconProps) {
  const sizeStyle: CSSProperties | undefined =
    size !== undefined ? { width: size, height: size } : undefined;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : ariaHidden}
      className={`inline-block shrink-0 align-middle select-none ${className}`}
      style={{ ...sizeStyle, ...style }}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="4.2" fill="currentColor" />
    </svg>
  );
}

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
        d="M12.1 10.2C12.1 10.2 14.9 12.7 15.1 15.6C15.2 17.7 13.8 19.6 11.9 19.6C10.1 19.6 8.8 18 8.9 15.9C9.0 14.1 10.4 12.4 12.1 10.2Z"
      />
    </svg>
  );
}
