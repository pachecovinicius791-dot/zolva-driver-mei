import { supabase } from '../lib/supabase';

const DB_NAME = 'zolva_driver_photos';
const STORE_NAME = 'photos';
const DB_VERSION = 1;
const BUCKET = 'driver-photos';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveLocalPhoto(id: string, dataUrl: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(dataUrl, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getLocalPhoto(id: string): Promise<string | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function savePhoto(id: string, dataUrl: string): Promise<void> {
  await saveLocalPhoto(id, dataUrl);
  try {
    const { data } = await supabase.auth.getUser();
    const userId = data.user?.id;
    if (!userId) return;
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    await supabase.storage.from(BUCKET).upload(`${userId}/${id}.png`, blob, {
      upsert: true,
      contentType: blob.type || 'image/png',
    });
  } catch {
    // Offline or not logged in; local IndexedDB copy is safely stored
  }
}

export async function getPhoto(id: string): Promise<string | null> {
  const local = await getLocalPhoto(id);
  if (local) return local;

  try {
    const { data } = await supabase.auth.getUser();
    const userId = data.user?.id;
    if (!userId) return null;
    const { data: blob, error } = await supabase.storage
      .from(BUCKET)
      .download(`${userId}/${id}.png`);
    if (error || !blob) return null;
    const dataUrl = await blobToDataUrl(blob);
    await saveLocalPhoto(id, dataUrl);
    return dataUrl;
  } catch {
    return null;
  }
}

export async function deletePhoto(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  try {
    const { data } = await supabase.auth.getUser();
    const userId = data.user?.id;
    if (!userId) return;
    await supabase.storage.from(BUCKET).remove([`${userId}/${id}.png`]);
  } catch {
    // ignore
  }
}
