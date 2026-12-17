import { LOGO_MARK_PATHS } from "./logoMarkPaths";

const DRAW_SECONDS = 2.8;
const DRAW_START = 0.4;
const TOTAL = LOGO_MARK_PATHS.reduce((sum, stroke) => sum + stroke.len, 0);

let elapsed = 0;
const STROKES = LOGO_MARK_PATHS.map((stroke) => {
  const delay = DRAW_START + (elapsed / TOTAL) * DRAW_SECONDS;
  const duration = Math.max(0.16, (stroke.len / TOTAL) * DRAW_SECONDS);
  elapsed += stroke.len;
  return { ...stroke, delay, duration };
});

export function LogoDraw({ className = "" }: { className?: string }) {
  return (
    <div className={className} role="img" aria-label="Antú Bastos, pediatra">
      <svg viewBox="0 0 189 149" className="block h-auto w-full" aria-hidden>
        <defs>
          <mask
            id="login-logo-mask"
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="189"
            height="149"
          >
            {STROKES.map((stroke) => (
              <path
                key={stroke.d}
                d={stroke.d}
                pathLength={1}
                className="login-logo-stroke"
                style={{
                  animationDelay: `${stroke.delay}s`,
                  animationDuration: `${stroke.duration}s`,
                }}
              />
            ))}
          </mask>
        </defs>
        <image
          href="/brand/mark.png"
          width="189"
          height="149"
          mask="url(#login-logo-mask)"
        />
        <image
          href="/brand/mark.png"
          width="189"
          height="149"
          className="login-logo-finish"
        />
      </svg>
      <img src="/brand/wordmark.png" alt="" className="login-logo-name" />
    </div>
  );
}
