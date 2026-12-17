import { useId } from "react";
import { LOGO_MARK_PATHS } from "./logoMarkPaths";

export function BrandLoader({
  label,
  className = "",
  compact = false,
}: {
  label?: string;
  className?: string;
  compact?: boolean;
}) {
  const maskId = useId().replace(/:/g, "");

  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? "gap-2 py-5" : "gap-3 py-10"
      } ${className}`}
      role="status"
      aria-live="polite"
      aria-label={label ? undefined : "Cargando"}
    >
      <svg
        viewBox="0 0 189 149"
        className={`brand-loader-art block h-auto ${compact ? "w-12" : "w-16"}`}
        aria-hidden
      >
        <defs>
          <mask
            id={maskId}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="189"
            height="149"
          >
            {LOGO_MARK_PATHS.map((stroke) => (
              <path
                key={stroke.d}
                d={stroke.d}
                pathLength={1}
                className="brand-loader-stroke"
              />
            ))}
          </mask>
        </defs>
        <image
          href="/brand/mark.png"
          width="189"
          height="149"
          mask={`url(#${maskId})`}
        />
        <image
          href="/brand/mark.png"
          width="189"
          height="149"
          className="brand-loader-finish"
        />
      </svg>
      {label ? <p className="text-sm text-muted">{label}</p> : null}
    </div>
  );
}

export function BrandLoaderScreen() {
  return (
    <div className="grid min-h-screen place-items-center">
      <BrandLoader />
    </div>
  );
}
