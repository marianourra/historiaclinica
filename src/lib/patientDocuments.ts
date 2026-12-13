import { supabase } from "./supabase";
import type { PatientDocument } from "./types";

export const PATIENT_DOCUMENTS_BUCKET = "patient-documents";
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

export type DocumentPreviewKind = "image" | "pdf" | "text" | "other";

export function documentPreviewKind(
  contentType: string | null,
  fileName: string,
): DocumentPreviewKind {
  const type = (contentType ?? "").toLowerCase();
  const name = fileName.toLowerCase();
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/.test(name)) return "image";
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (type.startsWith("text/") || /\.(txt|csv)$/.test(name)) return "text";
  return "other";
}

export async function listPatientDocuments(patientId: string): Promise<PatientDocument[]> {
  const { data, error } = await supabase
    .from("patient_documents")
    .select("*")
    .eq("patient_id", patientId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as PatientDocument[];
}

function safeFileName(name: string) {
  const cleaned = name
    .replace(/[^\w.\-() áéíóúüñÁÉÍÓÚÜÑ]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 120);
  return cleaned || "archivo";
}

export async function uploadPatientDocument(input: {
  patientId: string;
  file: File;
  description: string;
  createdBy: string;
}) {
  const description = input.description.trim();
  if (!description) throw new Error("Escribí una descripción del archivo.");
  if (input.file.size <= 0) throw new Error("El archivo está vacío.");
  if (input.file.size > MAX_DOCUMENT_BYTES) throw new Error("El archivo supera los 20 MB.");

  const path = `${input.patientId}/${crypto.randomUUID()}-${safeFileName(input.file.name)}`;
  const { error: uploadError } = await supabase.storage
    .from(PATIENT_DOCUMENTS_BUCKET)
    .upload(path, input.file, {
      contentType: input.file.type || "application/octet-stream",
      upsert: false,
    });
  if (uploadError) throw uploadError;

  const { error: insertError } = await supabase.from("patient_documents").insert({
    patient_id: input.patientId,
    storage_path: path,
    file_name: input.file.name,
    description,
    content_type: input.file.type || null,
    byte_size: input.file.size,
    created_by: input.createdBy,
  });
  if (insertError) {
    await supabase.storage.from(PATIENT_DOCUMENTS_BUCKET).remove([path]);
    throw insertError;
  }
}

export async function deletePatientDocument(document: PatientDocument) {
  const { error: rowError } = await supabase
    .from("patient_documents")
    .delete()
    .eq("id", document.id);
  if (rowError) throw rowError;

  const { error: storageError } = await supabase.storage
    .from(PATIENT_DOCUMENTS_BUCKET)
    .remove([document.storage_path]);
  if (storageError) throw storageError;
}

export async function signedDocumentUrl(path: string, downloadName?: string) {
  const { data, error } = await supabase.storage
    .from(PATIENT_DOCUMENTS_BUCKET)
    .createSignedUrl(path, 60 * 10, downloadName ? { download: downloadName } : undefined);
  if (error || !data?.signedUrl) throw error ?? new Error("No se pudo abrir el archivo.");
  return data.signedUrl;
}
