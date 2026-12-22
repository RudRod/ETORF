import 'server-only';

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 Mo
export const MAX_FILES_PER_UPLOAD = 10;

export interface UploadValidation {
  ok: boolean;
  error?: string;
}

export function validateUpload(
  files: { size: number; type?: string }[]
): UploadValidation {
  if (files.length === 0) {
    return { ok: false, error: 'Aucun fichier fourni' };
  }

  if (files.length > MAX_FILES_PER_UPLOAD) {
    return {
      ok: false,
      error: `Maximum ${MAX_FILES_PER_UPLOAD} fichiers par envoi`,
    };
  }

  for (const file of files) {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      return {
        ok: false,
        error: `Fichier trop volumineux (${sizeMb} Mo). Maximum ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} Mo par fichier.`,
      };
    }
  }

  return { ok: true };
}

export function validateFileType(
  mimeType: string,
  allowedTypes: string[] = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
): boolean {
  return allowedTypes.includes(mimeType);
}
