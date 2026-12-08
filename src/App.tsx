import React, { useCallback, useEffect, useState } from 'react';
import { FilePlus2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ReportEditorView } from './components/ReportEditorView';
import { ReportsListView } from './components/ReportsListView';
import { getFinalPdfBlob, saveFinalPdfBlob } from './lib/mediaDb';
import { generateMissionReportPdf } from './lib/pdfGenerator';
import {
  createNewReport,
  deleteMissionDay,
  deleteReportAndAssets,
  duplicateReportAsDraft,
  finalizeReport,
  getReportWithDays,
  listAllReports,
  saveMissionDay,
  saveReportChanges,
} from './lib/reportService';
import type { MissionDay, MissionReport } from './types/report';

type ActiveRoute = 'em_andamento' | 'historico' | 'editor';

const SESSION_STATE_KEY = 'bpa_offline_nav_state_v1';

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function WorkspaceApp() {
  const [route, setRoute] = useState<ActiveRoute>('em_andamento');
  const [reports, setReports] = useState<MissionReport[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [creating, setCreating] = useState(false);

  const [activeReport, setActiveReport] = useState<MissionReport | null>(null);
  const [activeDays, setActiveDays] = useState<MissionDay[]>([]);
  const [loadingEditor, setLoadingEditor] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3500);
  };

  const persistNavState = (nextRoute: ActiveRoute, reportId?: string | null) => {
    try {
      localStorage.setItem(
        SESSION_STATE_KEY,
        JSON.stringify({ route: nextRoute, reportId: reportId ?? null })
      );
    } catch {
      // ignore quota errors on localStorage
    }
  };

  const refreshList = useCallback(async () => {
    setLoadingList(true);
    try {
      const list = await listAllReports();
      setReports(list);
      return list;
    } finally {
      setLoadingList(false);
    }
  }, []);

  // Boot directly into main screen and restore previous open report if any
  useEffect(() => {
    const init = async () => {
      const list = await refreshList();
      try {
        const savedRaw = localStorage.getItem(SESSION_STATE_KEY);
        if (savedRaw) {
          const saved = JSON.parse(savedRaw) as { route?: ActiveRoute; reportId?: string | null };
          if (saved.route === 'editor' && saved.reportId) {
            const exists = list.some((r) => r.id === saved.reportId);
            if (exists) {
              setRoute('editor');
              setLoadingEditor(true);
              try {
                const { report, days } = await getReportWithDays(saved.reportId);
                setActiveReport(report);
                setActiveDays(days);
              } finally {
                setLoadingEditor(false);
              }
              return;
            }
          } else if (saved.route === 'historico') {
            setRoute('historico');
          }
        }
      } catch {
        // ignore invalid saved state
      }
    };
    void init();
  }, [refreshList]);

  const navigateTo = (nextRoute: ActiveRoute, reportId?: string | null) => {
    setRoute(nextRoute);
    persistNavState(nextRoute, reportId ?? (nextRoute === 'editor' ? activeReport?.id : null));
  };

  const handleCreateNewReport = async () => {
    setCreating(true);
    try {
      const created = await createNewReport();
      setReports((prev) => [created, ...prev]);
      setActiveReport(created);
      setActiveDays([]);
      navigateTo('editor', created.id);
      showToast('Novo relatório criado com os dados pré-preenchidos.');
    } finally {
      setCreating(false);
    }
  };

  const handleOpenReport = async (reportId: string) => {
    navigateTo('editor', reportId);
    setLoadingEditor(true);
    try {
      const { report, days } = await getReportWithDays(reportId);
      setActiveReport(report);
      setActiveDays(days);
    } finally {
      setLoadingEditor(false);
    }
  };

  const handleUpdateReport = async (partial: Partial<MissionReport>, silent = false) => {
    if (!activeReport) return;
    const merged: MissionReport = {
      ...activeReport,
      ...partial,
    };
    const saved = await saveReportChanges(merged);
    setActiveReport(saved);
    setReports((prev) => prev.map((r) => (r.id === saved.id ? saved : r)));
    if (!silent) {
      showToast('Alterações salvas automaticamente.');
    }
  };

  const handleSaveDay = async (day: MissionDay, silent = false) => {
    if (!activeReport) return;
    const saved = await saveMissionDay(day);
    const exists = activeDays.some((d) => d.id === saved.id);
    const nextDays = exists
      ? activeDays.map((d) => (d.id === saved.id ? saved : d))
      : [...activeDays, saved];
    nextDays.sort((a, b) => a.orderIndex - b.orderIndex);
    setActiveDays(nextDays);

    const daysCount = nextDays.length;
    const photosCount = nextDays.reduce((acc, d) => acc + d.photosMeta.length, 0);
    const updatedReport = await saveReportChanges({ ...activeReport, daysCount, photosCount });
    setActiveReport(updatedReport);
    setReports((prev) => prev.map((r) => (r.id === updatedReport.id ? updatedReport : r)));
    if (!silent) {
      showToast('Registro diário salvo no dispositivo.');
    }
  };

  const handleDeleteDay = async (day: MissionDay) => {
    if (!activeReport) return;
    await deleteMissionDay(day);
    const nextDays = activeDays.filter((d) => d.id !== day.id);
    setActiveDays(nextDays);
    const daysCount = nextDays.length;
    const photosCount = nextDays.reduce((acc, d) => acc + d.photosMeta.length, 0);
    const updatedReport = await saveReportChanges({ ...activeReport, daysCount, photosCount });
    setActiveReport(updatedReport);
    setReports((prev) => prev.map((r) => (r.id === updatedReport.id ? updatedReport : r)));
    showToast('Dia removido do cronograma.');
  };

  const handleDeleteReport = async (report: MissionReport) => {
    await deleteReportAndAssets(report);
    setReports((prev) => prev.filter((r) => r.id !== report.id));
    if (activeReport?.id === report.id) {
      setActiveReport(null);
      setActiveDays([]);
      navigateTo(report.status === 'finalizado' ? 'historico' : 'em_andamento', null);
    }
    showToast('Relatório e anexos excluídos do dispositivo.');
  };

  const handleGeneratePreviewPdf = async () => {
    if (!activeReport) return;
    const { blob, fileName } = await generateMissionReportPdf(activeReport, activeDays);
    triggerBlobDownload(blob, fileName);
    showToast('Prévia do relatório em PDF gerada.');
  };

  const handleFinalizeAndGeneratePdf = async () => {
    if (!activeReport) return;
    const { blob, fileName } = await generateMissionReportPdf(activeReport, activeDays);
    await saveFinalPdfBlob({
      reportId: activeReport.id,
      fileName,
      blob,
      generatedAt: new Date().toISOString(),
    });
    await finalizeReport(activeReport);
    triggerBlobDownload(blob, fileName);
    await refreshList();
    setActiveReport(null);
    setActiveDays([]);
    navigateTo('historico', null);
    showToast('Relatório finalizado e arquivado no Histórico de Registros.');
  };

  const handleDownloadFromHistory = async (report: MissionReport) => {
    const cached = await getFinalPdfBlob(report.id);
    if (cached?.blob) {
      triggerBlobDownload(cached.blob, cached.fileName);
      showToast('Download do PDF oficial iniciado.');
      return;
    }
    const { report: fullRep, days } = await getReportWithDays(report.id);
    const { blob, fileName } = await generateMissionReportPdf(fullRep, days);
    await saveFinalPdfBlob({
      reportId: report.id,
      fileName,
      blob,
      generatedAt: new Date().toISOString(),
    });
    triggerBlobDownload(blob, fileName);
    showToast('PDF oficial gerado localmente e baixado.');
  };

  const handleDuplicateReport = async (reportId: string) => {
    const cloned = await duplicateReportAsDraft(reportId);
    setReports((prev) => [cloned, ...prev]);
    await handleOpenReport(cloned.id);
    showToast('Cópia criada em Relatórios Em Andamento.');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar (3-zone contract, responsive on mobile) */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 md:py-0 md:h-16 flex flex-wrap md:flex-nowrap items-center justify-between gap-x-4 gap-y-2">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => navigateTo('em_andamento')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            BPA Operações
          </button>

          {/* Zone 3: 1 Primary CTA (top-right on both mobile and desktop) */}
          <div className="flex items-center gap-2 shrink-0 md:order-3">
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreateNewReport()}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <FilePlus2 className="w-4 h-4 shrink-0" />
              {creating ? 'Criando...' : 'Novo Relatório'}
            </button>
          </div>

          {/* Zone 2: Concise Navigation Links */}
          <nav className="w-full md:w-auto md:flex-1 md:justify-center flex items-center gap-5 overflow-x-auto pt-1.5 md:pt-0 border-t border-slate-100 md:border-t-0 md:order-2">
            <button
              type="button"
              onClick={() => navigateTo('em_andamento')}
              className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                route === 'em_andamento'
                  ? 'border-emerald-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Relatórios Em Andamento
            </button>
            <button
              type="button"
              onClick={() => navigateTo('historico')}
              className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                route === 'historico'
                  ? 'border-emerald-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Histórico de Registros
            </button>
            {activeReport && (
              <button
                type="button"
                onClick={() => navigateTo('editor', activeReport.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  route === 'editor'
                    ? 'border-emerald-700 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Editor Atual
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1">
        {route === 'editor' && activeReport ? (
          <ReportEditorView
            report={activeReport}
            days={activeDays}
            loading={loadingEditor}
            onBack={() => {
              navigateTo(activeReport.status === 'finalizado' ? 'historico' : 'em_andamento', null);
            }}
            onUpdateReport={handleUpdateReport}
            onSaveDay={handleSaveDay}
            onDeleteDay={handleDeleteDay}
            onGeneratePreviewPdf={handleGeneratePreviewPdf}
            onFinalizeAndGeneratePdf={handleFinalizeAndGeneratePdf}
          />
        ) : (
          <ReportsListView
            mode={route === 'historico' ? 'historico' : 'em_andamento'}
            reports={reports}
            loading={loadingList}
            creating={creating}
            onCreateNew={() => void handleCreateNewReport()}
            onOpenReport={(id) => void handleOpenReport(id)}
            onDeleteReport={handleDeleteReport}
            onDownloadPdf={handleDownloadFromHistory}
            onDuplicateReport={handleDuplicateReport}
          />
        )}
      </div>

      {/* Clean Institutional Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-500">
          <span className="leading-snug text-center sm:text-left">
            Divisão de recursos tecnológicos do
            <br />
            Batalhão de Policiamento Ambiental
          </span>
          <span>Armazenamento local offline ativo no dispositivo</span>
        </div>
      </footer>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-sm font-medium px-4 py-2.5 rounded-lg shadow-lg">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
