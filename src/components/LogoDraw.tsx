import { logoDrawStrokes } from "./logoMarkPaths";

const STROKES = logoDrawStrokes(2.8, 0.4);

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
