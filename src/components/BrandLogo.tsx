type BrandLogoProps = {
  className?: string;
};

export function BrandLogo({ className = "h-auto w-36" }: BrandLogoProps) {
  return (
    <img
      src="/brand/logo.png"
      alt="Antú Bastos, pediatra"
      className={className}
    />
  );
}

export function BrandLockup({
  subtitle = "Consultorio virtual",
}: {
  subtitle?: string;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <img
        src="/brand/mark.png"
        alt=""
        className="h-10 w-10 shrink-0 object-contain"
      />
      <span className="min-w-0">
        <img
          src="/brand/wordmark.png"
          alt="Antú Bastos, pediatra"
          className="h-7 w-auto max-w-[9.5rem] object-contain object-left"
        />
        {subtitle ? (
          <span className="mt-0.5 block text-[11px] leading-none text-muted">
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
