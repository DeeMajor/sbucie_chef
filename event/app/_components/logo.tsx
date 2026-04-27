type Props = {
  size?: "sm" | "md" | "lg";
  invert?: boolean;
  className?: string;
};

/**
 * Chef Sbucie Hospitality wordmark (placeholder).
 * Minimal two-tier lockup. Replace component body with `<img>` once the
 * real logo asset is dropped into public/.
 */
export function Logo({ size = "md", invert = false, className = "" }: Props) {
  const tone = invert ? "text-cream" : "text-rose-deep";
  const subTone = invert ? "text-cream/55" : "text-ink/55";

  const wordSize =
    size === "lg"
      ? "text-4xl sm:text-5xl"
      : size === "md"
        ? "text-2xl sm:text-3xl"
        : "text-xl";
  const subSize =
    size === "lg" ? "text-[11px]" : size === "md" ? "text-[9px] sm:text-[10px]" : "text-[8px]";

  return (
    <span
      className={`inline-flex flex-col items-center leading-none select-none ${className}`}
      aria-label="Chef Sbucie Hospitality"
    >
      <span
        className={`font-display italic font-medium ${tone} ${wordSize} tracking-tight whitespace-nowrap`}
      >
        Chef Sbucie
      </span>
      <span
        className={`font-caps ${subTone} ${subSize} tracking-[0.55em] uppercase mt-2 sm:mt-2.5`}
      >
        Hospitality
      </span>
    </span>
  );
}
