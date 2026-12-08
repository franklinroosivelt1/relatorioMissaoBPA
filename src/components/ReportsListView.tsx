import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Eye,
  FileCheck2,
  FilePlus2,
  FileText,
  FolderOpen,
  Paperclip,
  Search,
  Trash2,
} from 'lucide-react';
import { formatBytes } from '../lib/imageUtils';
import { getAttachmentBinary } from '../lib/mediaDb';
import type { AnexoMeta, MissionReport } from '../types/report';

interface ReportsListViewProps {
  mode: 'em_andamento' | 'historico';
  reports: MissionReport[];
  loading: boolean;
  creating: boolean;
  onCreateNew: () => void;
  onOpenReport: (reportId: string) => void;
  onDeleteReport: (report: MissionReport) => Promise<void>;
  onDownloadPdf: (report: MissionReport) => Promise<void>;
  onDuplicateReport: (reportId: string) => Promise<void>;
}

function formatIsoDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function ReportsListView({
  mode,
  reports,
  loading,
  creating,
  onCreateNew,
  onOpenReport,
  onDeleteReport,
  onDownloadPdf,
  onDuplicateReport,
}: ReportsListViewProps) {
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedAnexosId, setExpandedAnexosId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const targetStatus = mode === 'em_andamento' ? 'em_andamento' : 'finalizado';
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (r.status !== targetStatus) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.dados.local.toLowerCase().includes(q) ||
        r.dados.origemCronograma.toLowerCase().includes(q) ||
        r.dados.data.toLowerCase().includes(q)
      );
    });
  }, [reports, mode, search]);

  const handleDownloadAnexo = async (anexo: AnexoMeta) => {
    const bin = await getAttachmentBinary(anexo.id);
    if (!bin) return;
    const byteChars = atob(bin.dataBase64);
    const bytes = new Uint8Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
    const blob = new Blob([bytes], { type: bin.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = bin.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {mode === 'em_andamento' ? 'Relatórios Em Andamento' : 'Histórico de Registros'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {mode === 'em_andamento'
              ? 'Operações em curso salvas localmente no dispositivo com preenchimento diário e geração de PDF.'
              : 'Relatórios finalizados arquivados localmente com todos os seus anexos e documento PDF.'}
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por operação, local ou data..."
            className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
          />
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((k) => (
            <div
              key={k}
              className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse flex items-center justify-between gap-4"
            >
              <div className="space-y-2 flex-1">
                <div className="h-4 w-2/3 bg-slate-200 rounded" />
                <div className="h-3 w-1/2 bg-slate-100 rounded" />
              </div>
              <div className="h-9 w-32 bg-slate-100 rounded-lg" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-16 px-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            {mode === 'em_andamento' ? (
              <FolderOpen className="w-6 h-6" />
            ) : (
              <FileCheck2 className="w-6 h-6" />
            )}
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              {search
                ? 'Nenhum relatório corresponde à busca'
                : mode === 'em_andamento'
                ? 'Nenhum relatório em andamento'
                : 'Nenhum registro finalizado ainda'}
            </h2>
            <p className="text-sm text-slate-500">
              {mode === 'em_andamento'
                ? 'Crie um novo relatório de missão para registrar os dados administrativos e o cronograma diário.'
                : 'Ao finalizar um relatório e gerar o PDF definitivo, ele ficará arquivado aqui com todos os seus anexos.'}
            </p>
          </div>
          {mode === 'em_andamento' && !search && (
            <button
              type="button"
              disabled={creating}
              onClick={onCreateNew}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-60 transition-colors"
            >
              <FilePlus2 className="w-4 h-4" />
              {creating ? 'Criando...' : 'Novo Relatório'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((report, idx) => {
            const isConfirmingDelete = confirmDeleteId === report.id;
            const isBusy = busyId === report.id;
            const showAnexos = expandedAnexosId === report.id;

            return (
              <div
                key={report.id}
                className="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center text-xs font-semibold font-mono-tabular shrink-0 mt-0.5">
                      {String(idx + 1).padStart(2, '0')}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <h3 className="text-base font-semibold text-slate-900 truncate">
                        {report.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-500">
                        <span>{report.dados.local || 'Local não informado'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          Período: {report.dados.data || '—'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {report.daysCount} {report.daysCount === 1 ? 'dia' : 'dias'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {report.photosCount} {report.photosCount === 1 ? 'foto' : 'fotos'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {report.anexosMeta.length}{' '}
                          {report.anexosMeta.length === 1 ? 'anexo' : 'anexos'}
                        </span>
                        {mode === 'historico' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular text-emerald-700 font-medium">
                              Finalizado em {formatIsoDate(report.finalizedAt || report.updatedAt)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {mode === 'em_andamento' ? (
                      <button
                        type="button"
                        onClick={() => onOpenReport(report.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Continuar Edição
                      </button>
                    ) : (
                      <>
                        {report.anexosMeta.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAnexosId(showAnexos ? null : report.id)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <Paperclip className="w-4 h-4" />
                            Anexos ({report.anexosMeta.length})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenReport(report.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Eye className="w-4 h-4" />
                          Visualizar
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(report.id);
                            try {
                              await onDuplicateReport(report.id);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                          title="Criar uma cópia editável em Andamento"
                        >
                          <Copy className="w-4 h-4" />
                          Duplicar
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(report.id);
                            try {
                              await onDownloadPdf(report);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-60 transition-colors whitespace-nowrap"
                        >
                          <Download className="w-4 h-4" />
                          {isBusy ? 'Gerando...' : 'Baixar PDF'}
                        </button>
                      </>
                    )}

                    {/* Delete button available in BOTH Em Andamento and Histórico de Registros */}
                    {!isConfirmingDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(report.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                        title="Excluir relatório e liberar espaço local"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span className="sr-only sm:not-sr-only">Excluir</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-lg">
                        <span className="text-xs font-medium text-red-800">Excluir?</span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(report.id);
                            try {
                              await onDeleteReport(report);
                            } finally {
                              setBusyId(null);
                              setConfirmDeleteId(null);
                            }
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded"
                        >
                          Sim
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded"
                        >
                          Não
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Expanded Attachments in History */}
                {mode === 'historico' && showAnexos && report.anexosMeta.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Anexos arquivados neste registro
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {report.anexosMeta.map((anx, aIdx) => (
                        <div
                          key={anx.id}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 bg-slate-50 border border-slate-200/80 rounded-lg"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-slate-800 truncate">
                                {String(aIdx + 1).padStart(2, '0')}. {anx.title?.trim() || anx.name}
                              </div>
                              <div className="text-xs text-slate-500 font-mono-tabular">
                                {formatBytes(anx.sizeBytes)}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDownloadAnexo(anx)}
                            className="px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 rounded transition-colors shrink-0"
                          >
                            Baixar
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
