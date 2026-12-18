import { useEffect, useState } from "react";
import { supabase } from "./supabase";

const BUCKET = "patient-photos";

export function usePatientPhoto(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!path) {
      setUrl(null);
      return;
    }
    supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, 60 * 60)
      .then(({ data, error }) => {
        if (!active) return;
        setUrl(error || !data?.signedUrl ? null : data.signedUrl);
      });
    return () => {
      active = false;
    };
  }, [path]);

  return url;
}

async function clearPatientPhotos(patientId: string, keepPath?: string | null) {
  const { data: files, error } = await supabase.storage.from(BUCKET).list(patientId);
  if (error) throw new Error(error.message);
  const toRemove = (files ?? [])
    .map((file) => `${patientId}/${file.name}`)
    .filter((filePath) => filePath !== keepPath);
  if (toRemove.length === 0) return;
  const { error: removeError } = await supabase.storage.from(BUCKET).remove(toRemove);
  if (removeError) throw new Error(removeError.message);
}

export async function uploadPatientPhoto(
  patientId: string,
  file: File,
  previousPath?: string | null,
) {
  const extension =
    (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${patientId}/photo-${Date.now()}.${extension}`;

  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    upsert: false,
    contentType: file.type || "image/jpeg",
    cacheControl: "3600",
  });
  if (error) throw new Error(error.message);

  try {
    await clearPatientPhotos(patientId, path);
  } catch {
    if (previousPath && previousPath !== path) {
      try {
        await removePatientPhoto(previousPath);
      } catch {
        /* keep the new photo even if cleanup fails */
      }
    }
  }

  return path;
}

export async function removePatientPhoto(path: string) {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw new Error(error.message);
}

export async function clearAllPatientPhotos(patientId: string) {
  await clearPatientPhotos(patientId);
}
