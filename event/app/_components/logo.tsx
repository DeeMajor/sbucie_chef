type Props = {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
};

const SIZES = {
  sm: { w: 64, cls: "w-16" },
  md: { w: 96, cls: "w-24" },
  lg: { w: 144, cls: "w-36 sm:w-44" },
  xl: { w: 224, cls: "w-44 sm:w-56" },
} as const;

/**
 * Chef Sbucie Hospitality logo (public/logo.png — transparent background).
 */
export function Logo({ size = "md", className = "" }: Props) {
  const s = SIZES[size];
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src="/bloom-evolve/logo.png"
      alt="Chef Sbucie Hospitality"
      width={s.w}
      height={s.w}
      className={`${s.cls} h-auto select-none ${className}`}
    />
  );
}
