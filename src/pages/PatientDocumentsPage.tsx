import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { BackLink } from "../components/BackLink";
import { BrandLoader } from "../components/BrandLoader";
import { PatientDocuments } from "../components/PatientDocuments";
import { fullName } from "../lib/format";
import { supabase } from "../lib/supabase";
import type { Patient } from "../lib/types";

export function PatientDocumentsPage() {
  const { patientId } = useParams();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!patientId) return;
    let active = true;
    supabase
      .from("patients")
      .select("*")
      .eq("id", patientId)
      .maybeSingle()
      .then(({ data, error: patientError }) => {
        if (!active) return;
        if (patientError) setError(patientError.message);
        else setPatient((data as Patient | null) ?? null);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [patientId]);

  if (loading) return <BrandLoader label="Cargando documentos..." />;
  if (error) return <p className="text-danger">{error}</p>;
  if (!patient) return <p>No encontramos este paciente.</p>;

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink to={`/pacientes/${patient.id}`}>← Volver a la historia</BackLink>
      <PatientDocuments
        patientId={patient.id}
        patientName={fullName(patient.first_name, patient.last_name)}
      />
    </div>
  );
}
