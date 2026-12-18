import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BrandLoader } from "../components/BrandLoader";
import { useAuth } from "../context/AuthContext";
import { consultationTypeLabel } from "../lib/consultations";
import {
  formatAge,
  formatDateTime,
  fullName,
  sexLabel,
} from "../lib/format";
import { usePatientPhoto, uploadPatientPhoto } from "../lib/patientPhoto";
import { supabase } from "../lib/supabase";
import type { Consultation, Patient } from "../lib/types";

export function PatientPortal() {
  const { profile } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoPending, setPhotoPending] = useState(false);
  const photoUrl = usePatientPhoto(patient?.photo_path);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!profile?.patient_id) {
        setError(
          "Tu usuario no está vinculado a una ficha de paciente. Pedile al consultorio que lo configure.",
        );
        setLoading(false);
        return;
      }
      const [patientRes, consultRes] = await Promise.all([
        supabase.from("patients").select("*").eq("id", profile.patient_id).maybeSingle(),
        supabase
          .from("consultations_patient")
          .select(
            "id, consultation_date, consultation_type, reason, doctor_full_name, doctor_specialty",
          )
          .order("consultation_date", { ascending: false }),
      ]);
      if (!active) return;
      if (patientRes.error) {
        setError(patientRes.error.message);
        return;
      }
      if (consultRes.error) {
        setError(consultRes.error.message);
        return;
      }
      setPatient(patientRes.data as Patient | null);
      setConsultations(
        ((consultRes.data ?? []) as Array<Consultation & {
          doctor_full_name?: string | null;
          doctor_specialty?: string | null;
        }>).map((row) => ({
          ...row,
          doctor: row.doctor_full_name
            ? { full_name: row.doctor_full_name, specialty: row.doctor_specialty ?? null }
            : null,
        })),
      );
    }
    load().finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [profile?.patient_id]);

  if (loading) return <BrandLoader label="Cargando tu información..." />;

  if (error) {
    return (
      <div className="card p-8">
        <h1 className="font-display text-3xl">Portal del paciente</h1>
        <p className="mt-3 text-sm text-danger">{error}</p>
      </div>
    );
  }

  if (!patient) {
    return <p className="text-muted">No encontramos tu ficha.</p>;
  }

  const age = formatAge(patient.birth_date);

  async function onPhotoPick(file: File | null) {
    if (!file || !patient) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Elegí una imagen.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("La foto no puede superar los 5 MB.");
      return;
    }
    setPhotoError(null);
    setPhotoPending(true);
    try {
      const path = await uploadPatientPhoto(patient.id, file, patient.photo_path);
      const { error: saveError } = await supabase.rpc("set_my_patient_photo", {
        next_path: path,
      });
      if (saveError) throw new Error(saveError.message);
      setPatient({ ...patient, photo_path: path });
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "No se pudo actualizar la foto.");
    } finally {
      setPhotoPending(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="mb-4 flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 items-start gap-4">
          <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-sage/40 sm:h-20 sm:w-20">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={`Foto de ${patient.first_name}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="px-2 text-center text-[10px] text-muted">Sin foto</span>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">
              Mi historia
            </p>
            <h1 className="font-display mt-1 text-4xl">
              {fullName(patient.first_name, patient.last_name)}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {patient.document_type} {patient.document_number}
              {age != null ? ` · ${age}` : ""} · {sexLabel(patient.sex)}
            </p>
            <label className="btn-ghost mt-3 cursor-pointer">
              {photoPending ? "Guardando foto..." : "Cambiar foto"}
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                disabled={photoPending}
                onChange={(event) => void onPhotoPick(event.target.files?.[0] ?? null)}
              />
            </label>
            {photoError && <p className="mt-2 text-sm text-danger">{photoError}</p>}
          </div>
        </div>
        <Link to="/portal/turnos/nuevo" className="btn-primary w-full sm:w-auto">
          Pedir turno
        </Link>
      </div>

      <div className="grid min-h-0 flex-1 grid-rows-2 gap-4 lg:grid-cols-2 lg:grid-rows-1">
        <section className="card flex min-h-0 flex-col overflow-hidden p-5 sm:p-6">
          <h2 className="font-display shrink-0 text-2xl">Antecedentes</h2>
          <p className="mt-1 shrink-0 text-sm text-muted">
            Información básica de tu historia clínica.
          </p>
          <dl className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-y-contain text-sm">
            <div>
              <dt className="field-label">Alergias</dt>
              <dd>{patient.allergies || "Sin datos"}</dd>
            </div>
            <div>
              <dt className="field-label">Antecedentes médicos</dt>
              <dd className="whitespace-pre-wrap">
                {patient.medical_history || "Sin datos"}
              </dd>
            </div>
            <div>
              <dt className="field-label">Medicación actual</dt>
              <dd className="whitespace-pre-wrap">
                {patient.current_medications || "Sin datos"}
              </dd>
            </div>
            <div>
              <dt className="field-label">Obra social</dt>
              <dd>{patient.insurance || "Sin datos"}</dd>
            </div>
            <div>
              <dt className="field-label">Grupo sanguíneo</dt>
              <dd>{patient.blood_type || "Sin datos"}</dd>
            </div>
          </dl>
        </section>

        <section className="card flex min-h-0 flex-col overflow-hidden p-5 sm:p-6">
          <h2 className="font-display shrink-0 text-2xl">Historial de consultas</h2>
          <p className="mt-1 shrink-0 text-sm text-muted">
            {consultations.length} consultas registradas
          </p>
          {consultations.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Todavía no hay consultas en esta historia.</p>
          ) : (
            <div className="mt-4 min-h-0 flex-1 overflow-y-auto overscroll-y-contain pr-1">
            <div className="grid gap-3 pb-1">
              {consultations.map((consultation) => (
                <div key={consultation.id} className="rounded-2xl border border-line bg-white p-4">
                  <Link
                    to={`/portal/consultas/${consultation.id}`}
                    className="block hover:text-teal-dark"
                  >
                    <p className="line-clamp-2 text-sm font-semibold">
                      {consultation.reason || "Consulta"}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {consultationTypeLabel(consultation.consultation_type)} ·{" "}
                      {formatDateTime(consultation.consultation_date)}
                    </p>
                    {consultation.doctor?.full_name && (
                      <p className="mt-2 text-xs text-teal">{consultation.doctor.full_name}</p>
                    )}
                  </Link>
                </div>
              ))}
            </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
