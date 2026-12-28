export type AppIconName = 'flame' | 'trophy' | 'handle' | 'target' | 'cold';

interface AppIconProps {
  name: AppIconName;
  className?: string;
  alt?: string;
}

const BASE = import.meta.env.BASE_URL;

/**
 * Custom matte-3D transparent PNG feature icons matching the CourtLog brand mark.
 */
export function AppIcon({ name, className = 'h-5 w-5', alt = '' }: AppIconProps) {
  return (
    <img
      src={`${BASE}icons/${name}.png`}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      draggable={false}
      className={`inline-block shrink-0 object-contain select-none ${className}`}
    />
  );
}
