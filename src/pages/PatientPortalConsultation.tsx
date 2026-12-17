import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { BackLink } from "../components/BackLink";
import { InfantBirthHeader } from "../components/InfantBirthHeader";
import { PercentileMark } from "../components/PercentileMark";
import { useAuth } from "../context/AuthContext";
import {
  consultationTypeLabel,
  hasInfantBirthData,
  illnessLabel,
  infantBirthFromPatient,
  normalizeInfantBirthData,
  vitalFieldsFor,
} from "../lib/consultations";
import { bodyMassIndex, formatDateTime } from "../lib/format";
import { percentileContext, vitalAssessment, type VitalAssessment } from "../lib/percentiles";
import { supabase } from "../lib/supabase";
import type { Consultation, Patient, VitalSigns } from "../lib/types";

type ConsultationView = Consultation & { patient?: Patient | null };

export function PatientPortalConsultation() {
  const { consultationId } = useParams();
  const { profile } = useAuth();
  const [consultation, setConsultation] = useState<ConsultationView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!consultationId || !profile?.patient_id) return;
    let active = true;
    supabase
      .from("consultations")
      .select("*, doctor:profiles(full_name, specialty), patient:patients(*)")
      .eq("id", consultationId)
      .eq("patient_id", profile.patient_id)
      .maybeSingle()
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) setError(loadError.message);
        else setConsultation((data as ConsultationView | null) ?? null);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [consultationId, profile?.patient_id]);

  if (loading) return <p className="text-muted">Cargando consulta...</p>;
  if (error) return <p className="text-danger">{error}</p>;
  if (!consultation) return <p>No encontramos esta consulta.</p>;

  const vitals = (consultation.vital_signs ?? {}) as VitalSigns;
  const patient = consultation.patient;
  const type = consultation.consultation_type;
  const vitalFields = vitalFieldsFor(type);
  const percentiles = percentileContext(patient, consultation.consultation_date, vitals);

  return (
    <article className="mx-auto max-w-3xl">
      <BackLink to="/portal">← Volver a mi historia</BackLink>
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-teal">
        {consultationTypeLabel(type)}
      </p>
      <h1 className="font-display mt-2 text-4xl">
        {consultation.diagnosis || "Consulta sin diagnóstico"}
      </h1>
      <p className="mt-2 text-sm text-muted">
        {formatDateTime(consultation.consultation_date)}
        {consultation.doctor?.full_name ? ` · ${consultation.doctor.full_name}` : ""}
      </p>

      {type === "lactante" && (
        <div className="mt-6">
          <InfantBirthHeader
            data={
              hasInfantBirthData(consultation.infant_birth_data)
                ? normalizeInfantBirthData(consultation.infant_birth_data)
                : infantBirthFromPatient(patient)
            }
          />
        </div>
      )}

      <div className="mt-6 grid gap-4">
        <Block title="Motivo" body={consultation.reason} />
        <Block title={illnessLabel(type)} body={consultation.current_illness} />
        {vitalFields.length > 0 && (
          <div className="card p-5">
            <h2 className="field-label">Signos vitales</h2>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {vitalFields.map((field) => {
                const value = field.computed
                  ? vitals.imc || bodyMassIndex(vitals.weight, vitals.height)
                  : vitals[field.key];
                return (
                  <Vital
                    key={field.key}
                    label={field.label}
                    value={value}
                    suffix={field.suffix}
                    percentile={vitalAssessment(field.key, value, percentiles)}
                  />
                );
              })}
            </div>
          </div>
        )}
        <Block title="Examen físico" body={consultation.physical_exam} />
        <Block title="Diagnóstico" body={consultation.diagnosis} />
        <Block title="Tratamiento" body={consultation.treatment} />
        <Block title="Observaciones" body={consultation.notes} />
      </div>
    </article>
  );
}

function Block({ title, body }: { title: string; body: string | null }) {
  return (
    <section className="card p-5">
      <h2 className="field-label">{title}</h2>
      <p className="whitespace-pre-wrap text-sm leading-7">{body || "—"}</p>
    </section>
  );
}

function Vital({
  label,
  value,
  suffix,
  percentile,
}: {
  label: string;
  value?: string;
  suffix?: string;
  percentile?: VitalAssessment | null;
}) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="flex items-baseline gap-2 text-sm font-semibold">
        <span>{value ? `${value}${suffix ? ` ${suffix}` : ""}` : "—"}</span>
        <PercentileMark value={percentile} />
      </p>
    </div>
  );
}
