import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

function extractBase64(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

export async function dataUrlToFileObject(dataUrl: string, fileName: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], fileName, { type: blob.type || 'image/png' });
}

/**
 * Shares an image or PDF file natively via Capacitor Share (Android/iOS) or Web Share API.
 * Returns 'shared' if native/web file share succeeded, or 'fallback' if unsupported/cancelled.
 */
export async function shareFileOrFallback(options: {
  title: string;
  text?: string;
  fileName: string;
  dataUrl: string;
}): Promise<'shared' | 'fallback'> {
  const { title, text, fileName, dataUrl } = options;

  if (Capacitor.isNativePlatform()) {
    try {
      const base64 = extractBase64(dataUrl);
      const safeName = `${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const written = await Filesystem.writeFile({
        path: safeName,
        data: base64,
        directory: Directory.Cache,
      });
      await Share.share({
        title,
        text,
        files: [written.uri],
        dialogTitle: title,
      });
      return 'shared';
    } catch {
      return 'fallback';
    }
  }

  try {
    const file = await dataUrlToFileObject(dataUrl, fileName);
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ title, text, files: [file] });
      return 'shared';
    }
  } catch {
    // user cancelled or unsupported
  }

  return 'fallback';
}
