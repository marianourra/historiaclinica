import { useId } from "react";
import { logoDrawStrokes } from "./logoMarkPaths";

const LOADER_CYCLE = 3.4;
const LOADER_STROKES = logoDrawStrokes(LOADER_CYCLE * 0.66);
const LOADER_CSS = LOADER_STROKES.map((stroke, index) => {
  const start = (stroke.delay / LOADER_CYCLE) * 100;
  const end = ((stroke.delay + stroke.duration) / LOADER_CYCLE) * 100;
  const from = start < 0.05 ? "0%" : `0%, ${start.toFixed(2)}%`;
  return `.brand-loader-stroke:nth-child(${index + 1}){animation-name:brand-loader-s${index}}@keyframes brand-loader-s${index}{${from}{stroke-dashoffset:1}${end.toFixed(2)}%,88%{stroke-dashoffset:0}93%,100%{stroke-dashoffset:1}}`;
}).join("");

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
      <style>{LOADER_CSS}</style>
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
            {LOADER_STROKES.map((stroke) => (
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
