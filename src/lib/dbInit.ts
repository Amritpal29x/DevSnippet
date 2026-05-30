import { initDb } from '@/db/db';

let didInit = false;
let initPromise: Promise<void> | null = null;

export async function ensureDbInitialized() {
  if (didInit) return initPromise;
  if (!initPromise) {
    initPromise = initDb().then(() => {
      didInit = true;
    });
  }
  return initPromise;
}

