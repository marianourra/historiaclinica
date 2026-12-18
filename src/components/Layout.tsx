import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { BrandLockup, BrandLogo } from "./BrandLogo";
import { BrandLoaderScreen } from "./BrandLoader";
import { useAuth } from "../context/AuthContext";
import { initials } from "../lib/format";

function navClass({ isActive }: { isActive: boolean }) {
  return `rounded-xl px-3 py-2.5 text-sm font-medium transition ${
    isActive
      ? "bg-sage text-teal-dark"
      : "text-muted hover:bg-white/70 hover:text-ink"
  }`;
}

function drawerClass({ isActive }: { isActive: boolean }) {
  return `rounded-xl px-3 py-3 text-base font-medium transition ${
    isActive ? "bg-sage text-teal-dark" : "text-ink hover:bg-white/70"
  }`;
}

function topNavClass({ isActive }: { isActive: boolean }) {
  return `rounded-full px-3 py-1.5 text-sm font-medium ${
    isActive ? "bg-sage text-teal-dark" : "text-muted hover:text-ink"
  }`;
}

function MenuButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-white text-ink"
      aria-expanded={open}
      aria-controls="site-menu"
      onClick={onClick}
    >
      <span className="sr-only">{open ? "Cerrar menú" : "Abrir menú"}</span>
      {open ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      )}
    </button>
  );
}

function MobileMenu({ open, children }: { open: boolean; children: ReactNode }) {
  if (!open) return null;
  return (
    <div
      id="site-menu"
      className="absolute inset-x-0 top-full z-40 max-h-[min(32rem,calc(100dvh-4.5rem))] overflow-y-auto border-b border-line bg-card px-4 py-4 shadow-lg lg:hidden"
    >
      {children}
    </div>
  );
}

export function Layout() {
  const { profile, user, signOut, loading, profileLoading } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    if (!menuOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  // The role is unknown until the profile arrives. A missing profile used to
  // count as doctor and flashed that menu on every patient reload.
  if (loading || profileLoading) {
    return <BrandLoaderScreen />;
  }

  if (!profile) {
    return (
      <div className="grid min-h-screen place-items-center px-5">
        <div className="text-center">
          <p className="text-sm text-muted">No pudimos cargar el perfil.</p>
          <button className="btn-ghost mt-4" onClick={() => void signOut()}>
            Salir
          </button>
        </div>
      </div>
    );
  }

  const name = profile.full_name || user?.email || "Usuario";
  const isAdmin = Boolean(profile.is_admin);
  const isPatient = profile.role === "paciente";
  const isDoctor = !isPatient;
  const useSidebar = isAdmin || isPatient;
  const roleLabel = isPatient
    ? "Paciente"
    : profile.specialty || (isAdmin ? "Administrador" : "Médico");

  const patientLinks = (
    <>
      <NavLink to="/portal" end className={drawerClass}>
        Mi historia
      </NavLink>
      <NavLink to="/portal/turnos" end className={drawerClass}>
        Mis turnos
      </NavLink>
      <NavLink to="/portal/turnos/nuevo" className={drawerClass}>
        Pedir turno
      </NavLink>
    </>
  );

  const clinicalLinks = (
    <>
      <NavLink to="/" end className={drawerClass}>
        Pacientes
      </NavLink>
      <NavLink to="/pacientes/nuevo" className={drawerClass}>
        Nuevo paciente
      </NavLink>
      <NavLink to="/agenda" end className={drawerClass}>
        Turnos
      </NavLink>
      <NavLink to="/agenda/horarios" className={drawerClass}>
        Configurar horarios
      </NavLink>
      {isAdmin && (
        <NavLink to="/admin/parametrizacion" className={drawerClass}>
          Parametrización
        </NavLink>
      )}
    </>
  );

  return (
    <div className={`min-h-screen ${useSidebar ? "lg:grid lg:grid-cols-[240px_1fr]" : ""}`}>
      {useSidebar && (
        <aside className="hidden border-line/80 bg-card/90 lg:sticky lg:top-0 lg:block lg:h-screen lg:border-r">
          <div className="flex h-full flex-col px-4 py-5">
            <NavLink
              to={isPatient ? "/portal" : "/"}
              className="brand-hover mb-6 block text-center"
            >
              <BrandLogo interactive className="mx-auto h-auto w-32" />
              <span className="mt-2 block text-center text-xs text-muted">
                {isPatient ? "Portal del paciente" : "Administración"}
              </span>
            </NavLink>
            <nav className="flex flex-col gap-1">
              {isPatient ? (
                <>
                  <NavLink to="/portal" end className={navClass}>
                    Mi historia
                  </NavLink>
                  <NavLink to="/portal/turnos" end className={navClass}>
                    Mis turnos
                  </NavLink>
                  <NavLink to="/portal/turnos/nuevo" className={navClass}>
                    Pedir turno
                  </NavLink>
                </>
              ) : (
                <>
                  <NavLink to="/" end className={navClass}>
                    Pacientes
                  </NavLink>
                  <NavLink to="/pacientes/nuevo" className={navClass}>
                    Nuevo paciente
                  </NavLink>
                  <NavLink to="/agenda" end className={navClass}>
                    Turnos
                  </NavLink>
                  <NavLink to="/agenda/horarios" className={navClass}>
                    Configurar horarios
                  </NavLink>
                  {isAdmin && (
                    <NavLink to="/admin/parametrizacion" className={navClass}>
                      Parametrización
                    </NavLink>
                  )}
                </>
              )}
            </nav>
            <div className="mt-auto border-t border-line pt-4">
              <p className="px-1 text-sm font-semibold">{name}</p>
              <p className="px-1 text-xs text-muted">{roleLabel}</p>
              <button className="btn-ghost mt-3 w-full" onClick={() => void signOut()}>
                Salir
              </button>
            </div>
          </div>
        </aside>
      )}

      <div className="min-w-0">
        {menuOpen && (
          <button
            type="button"
            className="fixed inset-0 z-30 bg-ink/40 lg:hidden"
            aria-label="Cerrar menú"
            onClick={() => setMenuOpen(false)}
          />
        )}
        {isDoctor && !isAdmin && (
          <header className="sticky top-0 z-40 border-b border-line/80 bg-card/85 backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-5 lg:py-4">
              <NavLink to="/" className="brand-hover min-w-0">
                <BrandLockup />
              </NavLink>
              <nav className="hidden items-center gap-2 lg:flex">
                <NavLink to="/" end className={topNavClass}>
                  Pacientes
                </NavLink>
                <NavLink to="/pacientes/nuevo" className={topNavClass}>
                  Nuevo paciente
                </NavLink>
                <NavLink to="/agenda" end className={topNavClass}>
                  Turnos
                </NavLink>
                <NavLink to="/agenda/horarios" className={topNavClass}>
                  Configurar horarios
                </NavLink>
              </nav>
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="hidden text-right lg:block">
                  <p className="text-sm font-semibold">{name}</p>
                  <p className="text-xs text-muted">
                    {profile.specialty || profile.username || "Médico"}
                  </p>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-full bg-sage text-sm font-bold text-teal-dark">
                  {initials(name)}
                </div>
                <button className="btn-ghost hidden lg:inline-flex" onClick={() => void signOut()}>
                  Salir
                </button>
                <div className="lg:hidden">
                  <MenuButton open={menuOpen} onClick={() => setMenuOpen((open) => !open)} />
                </div>
              </div>
            </div>
            <MobileMenu open={menuOpen}>
              <nav className="flex flex-col gap-1">{clinicalLinks}</nav>
              <div className="mt-4 border-t border-line pt-4">
                <p className="px-1 text-sm font-semibold">{name}</p>
                <p className="px-1 text-xs text-muted">{roleLabel}</p>
                <button className="btn-ghost mt-3 w-full" onClick={() => void signOut()}>
                  Salir
                </button>
              </div>
            </MobileMenu>
          </header>
        )}

        {useSidebar && (
          <header className="sticky top-0 z-40 border-b border-line/80 bg-card/85 backdrop-blur-md lg:hidden">
            <div className="grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2 px-3 py-2">
              <MenuButton open={menuOpen} onClick={() => setMenuOpen((open) => !open)} />
              <NavLink
                to={isPatient ? "/portal" : "/"}
                className="brand-hover flex min-w-0 justify-center"
              >
                <BrandLockup subtitle={isPatient ? "Portal del paciente" : "Administración"} />
              </NavLink>
              <span />
            </div>
            <MobileMenu open={menuOpen}>
              <nav className="flex flex-col gap-1">{isPatient ? patientLinks : clinicalLinks}</nav>
              <div className="mt-4 border-t border-line pt-4">
                <p className="px-1 text-sm font-semibold">{name}</p>
                <p className="px-1 text-xs text-muted">{roleLabel}</p>
                <button className="btn-ghost mt-3 w-full" onClick={() => void signOut()}>
                  Salir
                </button>
              </div>
            </MobileMenu>
          </header>
        )}

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-5 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
