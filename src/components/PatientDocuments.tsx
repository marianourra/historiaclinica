import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { BrandLoader } from "./BrandLoader";
import { ConfirmDialog } from "./ConfirmDialog";
import { useAuth } from "../context/AuthContext";
import { formatDateTime } from "../lib/format";
import {
  deletePatientDocument,
  documentPreviewKind,
  listPatientDocuments,
  signedDocumentUrl,
  uploadPatientDocument,
  type DocumentPreviewKind,
} from "../lib/patientDocuments";
import type { PatientDocument } from "../lib/types";

type PreviewState = {
  document: PatientDocument;
  kind: DocumentPreviewKind;
  url: string | null;
  text: string | null;
  loading: boolean;
  error: string | null;
};

function formatBytes(size: number | string | null) {
  const bytes = typeof size === "string" ? Number(size) : size;
  if (!bytes || Number.isNaN(bytes)) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function messageFrom(error: unknown) {
  const raw =
    error instanceof Error
      ? error.message
      : error && typeof error === "object" && "message" in error && typeof error.message === "string"
        ? error.message
        : "No se pudo completar la acción.";
  if (/row-level security|not authorized|permission/i.test(raw)) {
    return "No tenés permiso para adjuntar este archivo.";
  }
  if (/maximum allowed size|payload too large|exceeded/i.test(raw)) {
    return "El archivo supera los 20 MB.";
  }
  return raw;
}

export function PatientDocuments({
  patientId,
  patientName,
}: {
  patientId: string;
  patientName: string;
}) {
  const { user } = useAuth();
  const descriptionId = useId();
  const fileId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PatientDocument | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function refresh() {
    const rows = await listPatientDocuments(patientId);
    setDocuments(rows);
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    listPatientDocuments(patientId)
      .then((rows) => {
        if (active) setDocuments(rows);
      })
      .catch((err: unknown) => {
        if (active) setError(messageFrom(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [patientId]);

  useEffect(() => {
    if (!preview) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPreview(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user || !file || uploading) return;
    setFormError(null);
    setUploading(true);
    try {
      await uploadPatientDocument({
        patientId,
        file,
        description,
        createdBy: user.id,
      });
      setDescription("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setAttachOpen(false);
      await refresh();
    } catch (err) {
      setFormError(messageFrom(err));
    } finally {
      setUploading(false);
    }
  }

  async function openPreview(document: PatientDocument) {
    const kind = documentPreviewKind(document.content_type, document.file_name);
    setPreview({ document, kind, url: null, text: null, loading: true, error: null });
    try {
      const url = await signedDocumentUrl(document.storage_path);
      if (kind === "text") {
        const response = await fetch(url);
        if (!response.ok) throw new Error("No se pudo leer el archivo.");
        const text = await response.text();
        setPreview({ document, kind, url, text, loading: false, error: null });
        return;
      }
      setPreview({ document, kind, url, text: null, loading: false, error: null });
    } catch (err) {
      setPreview({
        document,
        kind,
        url: null,
        text: null,
        loading: false,
        error: messageFrom(err),
      });
    }
  }

  async function download(document: PatientDocument) {
    setBusyId(document.id);
    setError(null);
    try {
      const url = await signedDocumentUrl(document.storage_path, document.file_name);
      const link = window.document.createElement("a");
      link.href = url;
      link.rel = "noopener";
      link.click();
    } catch (err) {
      setError(messageFrom(err));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const removedId = deleteTarget.id;
      await deletePatientDocument(deleteTarget);
      if (preview?.document.id === removedId) setPreview(null);
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      setError(messageFrom(err));
      setDeleteTarget(null);
      await refresh();
    } finally {
      setDeleting(false);
    }
  }

  function closeAttach() {
    setAttachOpen(false);
    setFormError(null);
    setDescription("");
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="mt-3 grid gap-8">
      <section>
        <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <h1 className="font-display text-4xl">Documentos</h1>
            <p className="mt-2 text-sm text-muted">{patientName}</p>
          </div>
          <button
            type="button"
            className="btn-primary w-full sm:w-auto sm:shrink-0"
            aria-expanded={attachOpen}
            onClick={() => setAttachOpen(true)}
          >
            Adjuntar nuevo documento
          </button>
        </div>

        {attachOpen && (
      <form className="card mt-4 grid gap-3 p-6" onSubmit={onSubmit}>
        <h2 className="font-display text-2xl">Nuevo documento</h2>
        <div>
          <label className="field-label" htmlFor={descriptionId}>
            Descripción
          </label>
          <textarea
            id={descriptionId}
            className="field min-h-20"
            value={description}
            maxLength={500}
            required
            placeholder="Por ejemplo: laboratorio de control, diciembre 2026"
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        <div>
          <label className="field-label" htmlFor={fileId}>
            Archivo
          </label>
          <input
            id={fileId}
            ref={fileRef}
            className="block w-full text-sm text-ink file:mr-3 file:rounded-full file:border-0 file:bg-sage file:px-4 file:py-2 file:text-sm file:font-semibold file:text-ink"
            type="file"
            required
            accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.csv,.doc,.docx,application/pdf,image/*"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          <p className="mt-2 text-xs text-muted">Hasta 20 MB. PDF, imágenes, texto o Word.</p>
        </div>
        {formError && <p className="text-sm text-danger">{formError}</p>}
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" type="submit" disabled={uploading || !file}>
            {uploading ? "Adjuntando..." : "Adjuntar documento"}
          </button>
          <button className="btn-ghost" type="button" disabled={uploading} onClick={closeAttach}>
            Cancelar
          </button>
        </div>
      </form>
        )}
      </section>

      <section className="border-t border-line pt-6">
        <h2 className="font-display text-2xl">Documentos adjuntos</h2>
        <div className="mt-4 grid gap-3">
          {loading && <BrandLoader compact label="Cargando documentos..." />}
          {error && <p className="text-sm text-danger">{error}</p>}
          {!loading && documents.length === 0 && (
            <p className="text-sm text-muted">Todavía no hay documentos adjuntos.</p>
          )}
          {documents.map((document) => {
            const size = formatBytes(document.byte_size);
            return (
              <article key={document.id} className="rounded-2xl border border-line bg-white p-4">
                <p className="text-sm font-semibold">{document.description}</p>
                <p className="mt-1 text-sm text-muted">
                  {document.file_name}
                  {size ? ` · ${size}` : ""} · {formatDateTime(document.created_at)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => void openPreview(document)}
                  >
                    <EyeIcon />
                    Previsualizar
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={busyId === document.id}
                    onClick={() => void download(document)}
                  >
                    <DownloadIcon />
                    {busyId === document.id ? "Descargando..." : "Descargar"}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost text-danger"
                    disabled={deleting}
                    onClick={() => setDeleteTarget(document)}
                  >
                    <TrashIcon />
                    Eliminar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Vista previa de ${preview.document.file_name}`}
          onClick={() => setPreview(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-paper shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
              <div className="min-w-0">
                <p className="font-semibold">{preview.document.description}</p>
                <p className="mt-1 truncate text-sm text-muted">{preview.document.file_name}</p>
              </div>
              <button type="button" className="btn-ghost shrink-0" onClick={() => setPreview(null)}>
                Cerrar
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-white p-4">
              {preview.loading && <BrandLoader compact label="Abriendo archivo..." />}
              {preview.error && <p className="text-sm text-danger">{preview.error}</p>}
              {!preview.loading && !preview.error && preview.kind === "image" && preview.url && (
                <img
                  src={preview.url}
                  alt={preview.document.description}
                  className="mx-auto max-h-[70vh] w-auto max-w-full object-contain"
                />
              )}
              {!preview.loading && !preview.error && preview.kind === "pdf" && preview.url && (
                <iframe
                  title={preview.document.file_name}
                  src={preview.url}
                  className="h-[70vh] w-full rounded-xl border border-line"
                />
              )}
              {!preview.loading && !preview.error && preview.kind === "text" && (
                <pre className="whitespace-pre-wrap font-sans text-sm leading-6 text-ink">
                  {preview.text}
                </pre>
              )}
              {!preview.loading && !preview.error && preview.kind === "other" && (
                <p className="text-sm text-muted">
                  Este tipo de archivo no se puede leer en el navegador. Usá Descargar para abrirlo en tu
                  equipo.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        badge="Eliminar documento"
        title="¿Eliminás este documento?"
        message={
          deleteTarget
            ? `Se borra «${deleteTarget.description}» (${deleteTarget.file_name}). Esta acción no se puede deshacer.`
            : ""
        }
        confirmLabel="Sí, eliminar"
        pendingLabel="Eliminando..."
        danger
        pending={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2.5 12S6.5 6.5 12 6.5 21.5 12 21.5 12 17.5 17.5 12 17.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 7h16" strokeLinecap="round" />
      <path d="M9 7V5h6v2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 7l-1 13H7L6 7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 11v6M14 11v6" strokeLinecap="round" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 4v10" strokeLinecap="round" />
      <path d="m8 10 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 19h14" strokeLinecap="round" />
    </svg>
  );
}
