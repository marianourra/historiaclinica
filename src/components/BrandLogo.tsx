import { useId } from "react";
import { logoDrawStrokes } from "./logoMarkPaths";

const HOVER_STROKES = logoDrawStrokes(2.8);

type BrandLogoProps = {
  className?: string;
  interactive?: boolean;
};

function MarkSketch({ className }: { className: string }) {
  const maskId = useId().replace(/:/g, "");

  return (
    <svg viewBox="0 0 189 149" className={className} aria-hidden>
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="189" height="149">
          {HOVER_STROKES.map((stroke) => (
            <path
              key={stroke.d}
              d={stroke.d}
              pathLength={1}
              className="brand-hover-stroke"
              style={{
                animationDelay: `${stroke.delay}s`,
                animationDuration: `${stroke.duration}s`,
              }}
            />
          ))}
        </mask>
      </defs>
      <image href="/brand/mark.png" width="189" height="149" mask={`url(#${maskId})`} />
      <image href="/brand/mark.png" width="189" height="149" className="brand-hover-finish" />
    </svg>
  );
}

export function BrandLogo({ className = "h-auto w-36", interactive = false }: BrandLogoProps) {
  if (!interactive) {
    return <img src="/brand/logo.png" alt="Antú Bastos, pediatra" className={className} />;
  }

  return (
    <span className={`block ${className}`} role="img" aria-label="Antú Bastos, pediatra">
      <MarkSketch className="mx-auto block h-auto w-[82%]" />
      <img src="/brand/wordmark.png" alt="" className="mx-auto mt-1.5 block h-auto w-[95%]" />
    </span>
  );
}

export function BrandLockup({
  subtitle = "Consultorio virtual",
}: {
  subtitle?: string;
}) {
  return (
    <span className="flex min-w-0 max-w-full items-center gap-2">
      <MarkSketch className="h-auto w-9 shrink-0 sm:w-10" />
      <span className="min-w-0">
        <img
          src="/brand/wordmark.png"
          alt="Antú Bastos, pediatra"
          className="h-6 w-auto max-w-full object-contain object-left sm:h-7 sm:max-w-[9.5rem]"
        />
        {subtitle ? (
          <span className="mt-0.5 block text-[11px] leading-none text-muted">{subtitle}</span>
        ) : null}
      </span>
    </span>
  );
}
