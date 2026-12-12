import type { Locale } from './types';

export interface Phase2Dictionary {
  storage: {
    sectionTitle: string;
    sectionSubtitle: string;
    encryptedBadge: string;
    totalStoredImages: string;
    totalProjects: string;
    measuredUsage: string;
    availableQuota: string;
    noQuotaConfigured: string;
    maxFileLimitPrefix: string;
    originals: string;
    watermarks: string;
    avatars: string;
    previews: string;
    encryptionOverhead: string;
    plaintextBase: string;
  };
  upload: {
    selectMultipleHint: string;
    queueTitle: string;
    clearFinished: string;
    statusQueued: string;
    statusValidating: string;
    statusUploading: string;
    statusDone: string;
    statusFailed: string;
    statusCanceled: string;
    cancelButton: string;
    retryButton: string;
    quotaExceededError: string;
    fileTooLargeError: (maxMb: string) => string;
    encryptionNotConfiguredError: string;
    binaryRejectedError: string;
    duplicateSkippedNotice: string;
    uploadProgressLabel: (pct: number) => string;
  };
}

const EN_PHASE2: Phase2Dictionary = {
  storage: {
    sectionTitle: 'Encrypted Cloud Storage Usage',
    sectionSubtitle:
      'Measured directly from your Neon database records. Images are encrypted server-side with AES-256-GCM before storage.',
    encryptedBadge: 'AES-256-GCM Encrypted',
    totalStoredImages: 'Total stored images',
    totalProjects: 'Saved projects',
    measuredUsage: 'Measured encrypted usage',
    availableQuota: 'Available quota',
    noQuotaConfigured:
      'No application-level per-account storage cap is configured. Usage shown reflects your actual stored encrypted objects.',
    maxFileLimitPrefix: 'Max per-file upload limit:',
    originals: 'Original images',
    watermarks: 'Watermarks',
    avatars: 'Profile avatars',
    previews: 'Private previews',
    encryptionOverhead: 'Encrypted envelope overhead',
    plaintextBase: 'Original image data',
  },
  upload: {
    selectMultipleHint: 'Select one or multiple images (JPEG, PNG, WebP, GIF, BMP, AVIF, HEIC)',
    queueTitle: 'Upload queue',
    clearFinished: 'Clear finished',
    statusQueued: 'Queued',
    statusValidating: 'Validating',
    statusUploading: 'Encrypting & uploading',
    statusDone: 'Encrypted & saved',
    statusFailed: 'Failed',
    statusCanceled: 'Canceled',
    cancelButton: 'Cancel',
    retryButton: 'Retry',
    quotaExceededError:
      'This upload exceeds your configured account storage limit. Delete unused images or projects to free space.',
    fileTooLargeError: (maxMb) =>
      `This file exceeds the ${maxMb} MB cloud upload limit. Compress or resize it locally before uploading.`,
    encryptionNotConfiguredError:
      'Encrypted cloud storage is not configured on the server yet. Guest browser-local editing remains fully available.',
    binaryRejectedError:
      'The storage provider rejected encrypted binary uploads. Plaintext fallback is disabled to protect your images.',
    duplicateSkippedNotice: 'Already in the active upload queue.',
    uploadProgressLabel: (pct) => `Encrypting & uploading (${pct}%)…`,
  },
};

const ES_PHASE2: Phase2Dictionary = {
  storage: {
    sectionTitle: 'Uso del almacenamiento cifrado en la nube',
    sectionSubtitle:
      'Medido directamente desde tus registros en Neon. Las imágenes se cifran en el servidor con AES-256-GCM antes de guardarse.',
    encryptedBadge: 'Cifrado AES-256-GCM',
    totalStoredImages: 'Imágenes almacenadas',
    totalProjects: 'Proyectos guardados',
    measuredUsage: 'Uso cifrado medido',
    availableQuota: 'Cuota disponible',
    noQuotaConfigured:
      'No hay un límite de almacenamiento por cuenta configurado. El uso mostrado refleja tus objetos cifrados reales.',
    maxFileLimitPrefix: 'Límite máximo por archivo:',
    originals: 'Imágenes originales',
    watermarks: 'Marcas de agua',
    avatars: 'Avatares de perfil',
    previews: 'Vistas previas privadas',
    encryptionOverhead: 'Sobrecarga de cifrado',
    plaintextBase: 'Datos originales de imagen',
  },
  upload: {
    selectMultipleHint: 'Selecciona una o varias imágenes (JPEG, PNG, WebP, GIF, BMP, AVIF, HEIC)',
    queueTitle: 'Cola de subida',
    clearFinished: 'Limpiar finalizados',
    statusQueued: 'En cola',
    statusValidating: 'Validando',
    statusUploading: 'Cifrando y subiendo',
    statusDone: 'Cifrado y guardado',
    statusFailed: 'Error',
    statusCanceled: 'Cancelado',
    cancelButton: 'Cancelar',
    retryButton: 'Reintentar',
    quotaExceededError:
      'Esta subida supera el límite de almacenamiento configurado para tu cuenta. Elimina imágenes o proyectos sin uso para liberar espacio.',
    fileTooLargeError: (maxMb) =>
      `Este archivo supera el límite de subida en la nube de ${maxMb} MB. Comprímelo o redimensiónalo localmente antes de subirlo.`,
    encryptionNotConfiguredError:
      'El almacenamiento cifrado en la nube aún no está configurado en el servidor. La edición local para invitados sigue disponible.',
    binaryRejectedError:
      'El proveedor de almacenamiento rechazó la subida binaria cifrada. El envío sin cifrar está desactivado para proteger tus imágenes.',
    duplicateSkippedNotice: 'Ya está en la cola activa de subida.',
    uploadProgressLabel: (pct) => `Cifrando y subiendo (${pct}%)…`,
  },
};

export function getPhase2Dictionary(locale: Locale): Phase2Dictionary {
  return locale === 'es' ? ES_PHASE2 : EN_PHASE2;
}
