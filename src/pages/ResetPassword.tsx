import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { LogoDraw } from "../components/LogoDraw";
import { BrandLoaderScreen } from "../components/BrandLoader";
import { useAuth } from "../context/AuthContext";
import { authErrorMessage } from "../lib/authErrors";

function linkWasRejected() {
  const params = new URLSearchParams(window.location.search);
  return Boolean(params.get("error") || params.get("error_code"));
}

export function ResetPassword() {
  const { loading, session, passwordRecovery, updatePassword, signOut } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const rejected = linkWasRejected();

  if (loading && !rejected && !done) return <BrandLoaderScreen />;

  const canChoose = !rejected && (passwordRecovery || Boolean(session));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("La contraseña tiene que tener al menos 6 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setPending(true);
    try {
      await updatePassword(password);
      await signOut();
      setDone(true);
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
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-md items-center px-4 py-8">
        <div className="card w-full p-6 sm:p-9">
          <LogoDraw className="mx-auto mb-6 w-28" />
          <h1 className="font-display text-3xl text-ink">
            {done ? "Contraseña actualizada" : "Nueva contraseña"}
          </h1>
          {done ? (
            <>
              <p className="mt-3 text-sm leading-6 text-muted">
                Ya podés ingresar con la contraseña nueva.
              </p>
              <Link to="/ingresar" className="btn-primary mt-6 w-full">
                Ir a ingresar
              </Link>
            </>
          ) : canChoose ? (
            <form onSubmit={onSubmit} className="mt-6">
              <p className="mb-6 text-sm leading-6 text-muted">
                Elegí una contraseña nueva para tu cuenta.
              </p>
              <label className="mb-4 block">
                <span className="field-label">Nueva contraseña</span>
                <input
                  className="field"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={6}
                  required
                />
              </label>
              <label className="mb-6 block">
                <span className="field-label">Repetir contraseña</span>
                <input
                  className="field"
                  type="password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  autoComplete="new-password"
                  minLength={6}
                  required
                />
              </label>
              {error && (
                <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-danger">
                  {error}
                </p>
              )}
              <button className="btn-primary w-full" disabled={pending}>
                {pending ? "Guardando..." : "Guardar contraseña"}
              </button>
            </form>
          ) : (
            <>
              <p className="mt-3 text-sm leading-6 text-muted">
                Este enlace venció o ya se usó. Pedí uno nuevo desde el ingreso.
              </p>
              <Link to="/ingresar" className="btn-primary mt-6 w-full">
                Ir a ingresar
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
