import {
  deleteAttachmentBinary,
  deleteDayLocal,
  deleteFinalPdfBlob,
  deletePhotoBinary,
  deleteReportLocal,
  getAllReportsLocal,
  getAttachmentBinary,
  getDaysLocal,
  getPhotoBinary,
  getReportLocal,
  saveAttachmentBinary,
  saveDayLocal,
  savePhotoBinary,
  saveReportLocal,
} from './mediaDb';
import type { AnexoMeta, MissionDay, MissionReport, PhotoMeta } from '../types/report';
import { createDefaultReportTemplate } from '../types/report';

export function makeSafeId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`.slice(0, 80);
}

const LEGACY_DEFAULT_COMMANDER = 'Alessandro de Freitas da Silva - Subtenente PMAC';
const LEGACY_DEFAULT_BPA_TEAM =
  'Subtenente PMAC Alessandro de Freitas da Silva - RG: 2883\n2° Sargento PMAC Jose Natalino Vieira de Souza – RG: 2223\nSoldado PMAC Anderson Campelo de Souza - RG: 5078\nSoldado PMAC Francisca Maria figueiredo Teles de Souza - RG: 4947';

function sanitizeReportDefaults(report: MissionReport): MissionReport {
  let next = report;

  if (next.equipamentos?.comandanteNome?.trim() === LEGACY_DEFAULT_COMMANDER) {
    next = {
      ...next,
      equipamentos: {
        ...next.equipamentos,
        comandanteNome: '',
      },
    };
  }

  if (
    next.equipes?.some(
      (eq) => eq.id === 'eq-bpa' && eq.integrantes?.trim() === LEGACY_DEFAULT_BPA_TEAM
    )
  ) {
    next = {
      ...next,
      equipes: next.equipes.map((eq) =>
        eq.id === 'eq-bpa' && eq.integrantes?.trim() === LEGACY_DEFAULT_BPA_TEAM
          ? { ...eq, integrantes: '' }
          : eq
      ),
    };
  }

  return next;
}

export async function listAllReports(): Promise<MissionReport[]> {
  const rawList = await getAllReportsLocal();
  const list = rawList.map(sanitizeReportDefaults);
  list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return list;
}

export async function createNewReport(): Promise<MissionReport> {
  const now = new Date().toISOString();
  const template = createDefaultReportTemplate();
  const report: MissionReport = {
    id: makeSafeId('rep'),
    ...template,
    createdAt: now,
    updatedAt: now,
  };
  await saveReportLocal(report);
  return report;
}

export async function getReportWithDays(
  reportId: string
): Promise<{ report: MissionReport; days: MissionDay[] }> {
  const rawReport = await getReportLocal(reportId);
  if (!rawReport) {
    throw new Error('Relatório não encontrado no armazenamento local.');
  }
  const report = sanitizeReportDefaults(rawReport);
  if (report !== rawReport) {
    await saveReportLocal(report);
  }
  const days = await getDaysLocal(reportId);
  return { report, days };
}

export async function saveReportChanges(report: MissionReport): Promise<MissionReport> {
  const updated: MissionReport = {
    ...report,
    updatedAt: new Date().toISOString(),
  };
  await saveReportLocal(updated);
  return updated;
}

export async function finalizeReport(report: MissionReport): Promise<MissionReport> {
  const now = new Date().toISOString();
  const finalized: MissionReport = {
    ...report,
    status: 'finalizado',
    finalizedAt: now,
    updatedAt: now,
  };
  await saveReportLocal(finalized);
  return finalized;
}

export async function saveMissionDay(day: MissionDay): Promise<MissionDay> {
  const now = new Date().toISOString();
  const saved: MissionDay = {
    ...day,
    createdAt: day.createdAt || now,
    updatedAt: now,
  };
  await saveDayLocal(saved);
  return saved;
}

export async function deleteMissionDay(day: MissionDay): Promise<void> {
  await deleteDayLocal(day.id);
  for (const p of day.photosMeta) {
    await deletePhotoBinary(p.id);
  }
}

export async function deleteReportAndAssets(report: MissionReport): Promise<void> {
  const days = await getDaysLocal(report.id);
  for (const day of days) {
    for (const p of day.photosMeta || []) {
      await deletePhotoBinary(p.id);
    }
    await deleteDayLocal(day.id);
  }
  for (const a of report.anexosMeta || []) {
    await deleteAttachmentBinary(a.id);
  }
  await deleteFinalPdfBlob(report.id);
  await deleteReportLocal(report.id);
}

export async function duplicateReportAsDraft(sourceReportId: string): Promise<MissionReport> {
  const { report, days } = await getReportWithDays(sourceReportId);
  const now = new Date().toISOString();
  const newReportId = makeSafeId('rep');

  const clonedAnexos: AnexoMeta[] = [];
  for (const a of report.anexosMeta) {
    const newAnexoId = makeSafeId('anx');
    const bin = await getAttachmentBinary(a.id);
    if (bin) {
      await saveAttachmentBinary({ ...bin, id: newAnexoId });
    }
    clonedAnexos.push({ ...a, id: newAnexoId });
  }

  const newReport: MissionReport = {
    ...report,
    id: newReportId,
    status: 'em_andamento',
    title: `${report.title} (Cópia)`,
    anexosMeta: clonedAnexos,
    createdAt: now,
    updatedAt: now,
    finalizedAt: undefined,
  };
  await saveReportLocal(newReport);

  for (const day of days) {
    const newDayId = makeSafeId('day');
    const clonedPhotos: PhotoMeta[] = [];
    for (const p of day.photosMeta) {
      const newPhotoId = makeSafeId('pho');
      const bin = await getPhotoBinary(p.id);
      if (bin) {
        await savePhotoBinary({ ...bin, id: newPhotoId });
      }
      clonedPhotos.push({ ...p, id: newPhotoId });
    }
    await saveDayLocal({
      ...day,
      id: newDayId,
      reportId: newReportId,
      photosMeta: clonedPhotos,
      createdAt: now,
      updatedAt: now,
    });
  }

  return newReport;
}
