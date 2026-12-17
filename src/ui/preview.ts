import { byId } from './dom';
import { downloadDataUrl } from './photo';

/**
 * Diálogo reutilizable que muestra una imagen (foto o diploma) antes de
 * descargarla. El usuario decide: así una pulsación por error no oculta el
 * archivo en Descargas sin querer.
 */
export interface PreviewRequest {
  title: string;
  hint: string;
  /** Imagen a previsualizar (data URL PNG). */
  dataUrl: string;
  /** Nombre de archivo sugerido si el usuario confirma la descarga. */
  filename: string;
}

let pending: PreviewRequest | null = null;

/** Descarga la imagen pendiente y devuelve el nombre de archivo, si había una. */
export function takePendingDownload(): string | null {
  const req = pending;
  pending = null;
  if (!req) return null;
  downloadDataUrl(req.dataUrl, req.filename);
  return req.filename;
}

/** ¿Hay una vista previa abierta esperando decisión? (para pruebas). */
export function hasPendingPreview(): boolean {
  return pending !== null;
}

/** Abre el diálogo con la imagen dada. El botón «Descargar» la guarda. */
export function showPreview(req: PreviewRequest): void {
  pending = req;
  const dialog = byId<HTMLDialogElement>('dialog-preview');
  byId('title-preview').textContent = req.title;
  byId('preview-hint').textContent = req.hint;
  byId<HTMLImageElement>('preview-img').src = req.dataUrl;
  if (!dialog.open) dialog.showModal();
}
