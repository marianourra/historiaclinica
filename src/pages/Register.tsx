import { Link, Navigate } from "react-router-dom";
import { BrandLogo } from "../components/BrandLogo";
import { useAuth } from "../context/AuthContext";

export function Register() {
  const { session } = useAuth();

  if (session) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto flex min-h-screen max-w-lg items-center px-4 py-8 sm:px-5 sm:py-10">
      <div className="card w-full p-6 sm:p-8">
        <BrandLogo className="mb-6 h-auto w-28" />
        <h1 className="font-display text-3xl">Alta de usuarios</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Las cuentas las crea el administrador del consultorio. No hay registro
          público, para que nadie pueda darse de alta como médico.
        </p>
        <Link to="/ingresar" className="btn-primary mt-6 w-full">
          Ir a ingresar
        </Link>
      </div>
    </div>
  );
}
