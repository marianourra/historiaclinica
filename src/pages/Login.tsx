import { useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { LogoDraw } from "../components/LogoDraw";
import { useAuth } from "../context/AuthContext";
import { authErrorMessage } from "../lib/authErrors";

const REMEMBER_KEY = "consultorio_virtual_remember";

function loadRemembered(): string | null {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { identifier?: string; password?: string };
    if (typeof parsed?.identifier !== "string" || !parsed.identifier.trim()) return null;
    if ("password" in parsed) {
      localStorage.setItem(REMEMBER_KEY, JSON.stringify({ identifier: parsed.identifier }));
    }
    return parsed.identifier;
  } catch {
    /* ignore corrupt storage */
  }
  return null;
}

function saveRemembered(identifier: string) {
  localStorage.setItem(REMEMBER_KEY, JSON.stringify({ identifier }));
}

function clearRemembered() {
  localStorage.removeItem(REMEMBER_KEY);
}

export function Login() {
  const { session, profile, loading, profileLoading, passwordRecovery, signIn, requestPasswordReset } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<"login" | "recover" | "sent">("login");

  useEffect(() => {
    const saved = loadRemembered();
    if (saved) {
      setIdentifier(saved);
      setRemember(true);
    }
    setHydrated(true);
  }, []);

  if (passwordRecovery) return <Navigate to="/restablecer" replace />;

  if (session && !loading && !profileLoading) {
    return (
      <Navigate
        to={profile?.role === "paciente" ? "/portal" : "/"}
        replace
      />
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      if (mode === "recover") {
        await requestPasswordReset(identifier);
        setMode("sent");
        return;
      }
      await signIn(identifier, password);
      if (remember) {
        saveRemembered(identifier.trim());
      } else {
        clearRemembered();
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="login-scene">
      <div className="login-orb login-orb-a" aria-hidden />
      <div className="login-orb login-orb-b" aria-hidden />
      <div className="login-orb login-orb-c" aria-hidden />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl items-center px-4 py-8 sm:px-5 sm:py-12">
      <div className="mx-auto grid w-full items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <section className="login-enter mx-auto w-full max-w-xl text-center">
          <LogoDraw className="mx-auto mb-7 w-36 sm:w-40" />
          <h1 className="font-display text-4xl leading-tight text-ink sm:text-5xl">
            Consultorio virtual
          </h1>
          <p className="mx-auto mt-4 max-w-md text-base leading-7 text-muted">
            Historias clínicas, agenda de turnos y portal para pacientes en un
            solo lugar.
          </p>
        </section>

        <form
          onSubmit={onSubmit}
          className="login-enter login-enter-late card mx-auto w-full max-w-md p-6 sm:p-9"
        >
          <h2 className="font-display text-2xl text-ink">
            {mode === "login" ? "Ingresar" : "Recuperar contraseña"}
          </h2>
          <p className="mt-1 mb-7 text-sm text-muted">
            {mode === "sent"
              ? "Si encontramos esa cuenta, te enviamos un correo con un enlace para elegir una contraseña nueva. Revisá la bandeja de entrada y el correo no deseado."
              : mode === "recover"
                ? "Escribí tu usuario o correo. Te enviamos un enlace para restablecer la contraseña."
                : "Iniciá sesión con tu usuario o correo."}
          </p>

          {mode !== "sent" && (
          <label className="mb-4 block">
            <span className="field-label">Usuario o correo</span>
            <input
              className="field"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              required
              disabled={!hydrated}
            />
          </label>
          )}

          {mode === "login" && (
          <label className="mb-4 block">
            <span className="field-label">Contraseña</span>
            <input
              className="field"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              disabled={!hydrated}
            />
          </label>
          )}

          {mode === "login" && (
          <div className="mb-4 text-right">
            <button
              type="button"
              className="text-sm font-semibold text-teal hover:text-teal-dark"
              onClick={() => {
                setMode("recover");
                setError(null);
              }}
            >
              Olvidé mi contraseña
            </button>
          </div>
          )}

          {mode === "login" && (
          <label className="mb-6 flex cursor-pointer items-start gap-3 select-none">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-line accent-teal"
              checked={remember}
              onChange={(e) => {
                const next = e.target.checked;
                setRemember(next);
                if (!next) clearRemembered();
              }}
            />
            <span className="text-sm leading-5 text-ink">
              Recordar usuario
              <span className="mt-0.5 block text-xs text-muted">
                Solo se guarda el usuario en este dispositivo.
              </span>
            </span>
          </label>
          )}

          {error && (
            <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}

          {mode === "sent" ? (
            <button
              type="button"
              className="btn-primary w-full"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
            >
              Volver a ingresar
            </button>
          ) : (
            <button className="btn-primary w-full" disabled={pending || !hydrated}>
              {pending
                ? mode === "recover"
                  ? "Enviando..."
                  : "Ingresando..."
                : mode === "recover"
                  ? "Enviar enlace"
                  : "Entrar"}
            </button>
          )}
          {mode === "recover" && (
            <button
              type="button"
              className="mt-4 w-full text-sm font-semibold text-teal hover:text-teal-dark"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
            >
              Volver a ingresar
            </button>
          )}
        </form>
      </div>
      </div>
    </div>
  );
}
