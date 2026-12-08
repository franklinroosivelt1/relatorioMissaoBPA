import type { MissionDay, MissionReport } from '../types/report';

// Local-first IndexedDB storage for all reports, daily logs, edited photos, attachments, and generated PDFs.

const DB_NAME = 'bpa_relatorios_local_db';
const DB_VERSION = 2;
const STORE_REPORTS = 'reports';
const STORE_DAYS = 'days';
const STORE_PHOTOS = 'photos';
const STORE_ATTACHMENTS = 'attachments';
const STORE_FINAL_PDFS = 'final_pdfs';

export interface StoredPhoto {
  id: string;
  dataUrl: string;
  width: number;
  height: number;
}

export interface StoredAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
}

export interface StoredFinalPdf {
  reportId: string;
  fileName: string;
  blob: Blob;
  generatedAt: string;
}

function openLocalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_REPORTS)) {
        db.createObjectStore(STORE_REPORTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_DAYS)) {
        const daysStore = db.createObjectStore(STORE_DAYS, { keyPath: 'id' });
        daysStore.createIndex('by_report', 'reportId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ATTACHMENTS)) {
        db.createObjectStore(STORE_ATTACHMENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_FINAL_PDFS)) {
        db.createObjectStore(STORE_FINAL_PDFS, { keyPath: 'reportId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function putItem<T>(storeName: string, value: T): Promise<void> {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getItem<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function getAllItems<T>(storeName: string): Promise<T[]> {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

async function getDaysByReportId(reportId: string): Promise<MissionDay[]> {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DAYS, 'readonly');
    const index = tx.objectStore(STORE_DAYS).index('by_report');
    const req = index.getAll(reportId);
    req.onsuccess = () => resolve((req.result as MissionDay[]) || []);
    req.onerror = () => reject(req.error);
  });
}

async function deleteItem(storeName: string, key: string): Promise<void> {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllReportsLocal(): Promise<MissionReport[]> {
  return getAllItems<MissionReport>(STORE_REPORTS);
}

export async function getReportLocal(id: string): Promise<MissionReport | undefined> {
  return getItem<MissionReport>(STORE_REPORTS, id);
}

export async function saveReportLocal(report: MissionReport): Promise<void> {
  await putItem(STORE_REPORTS, report);
}

export async function deleteReportLocal(id: string): Promise<void> {
  await deleteItem(STORE_REPORTS, id);
}

export async function getDaysLocal(reportId: string): Promise<MissionDay[]> {
  const list = await getDaysByReportId(reportId);
  list.sort((a, b) => a.orderIndex - b.orderIndex);
  return list;
}

export async function saveDayLocal(day: MissionDay): Promise<void> {
  await putItem(STORE_DAYS, day);
}

export async function deleteDayLocal(dayId: string): Promise<void> {
  await deleteItem(STORE_DAYS, dayId);
}

export async function savePhotoBinary(photo: StoredPhoto): Promise<void> {
  await putItem(STORE_PHOTOS, photo);
}

export async function getPhotoBinary(id: string): Promise<StoredPhoto | undefined> {
  return getItem<StoredPhoto>(STORE_PHOTOS, id);
}

export async function deletePhotoBinary(id: string): Promise<void> {
  await deleteItem(STORE_PHOTOS, id);
}

export async function saveAttachmentBinary(attachment: StoredAttachment): Promise<void> {
  await putItem(STORE_ATTACHMENTS, attachment);
}

export async function getAttachmentBinary(id: string): Promise<StoredAttachment | undefined> {
  return getItem<StoredAttachment>(STORE_ATTACHMENTS, id);
}

export async function deleteAttachmentBinary(id: string): Promise<void> {
  await deleteItem(STORE_ATTACHMENTS, id);
}

export async function saveFinalPdfBlob(entry: StoredFinalPdf): Promise<void> {
  await putItem(STORE_FINAL_PDFS, entry);
}

export async function getFinalPdfBlob(reportId: string): Promise<StoredFinalPdf | undefined> {
  return getItem<StoredFinalPdf>(STORE_FINAL_PDFS, reportId);
}

export async function deleteFinalPdfBlob(reportId: string): Promise<void> {
  await deleteItem(STORE_FINAL_PDFS, reportId);
}
