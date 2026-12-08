import React, { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCheck2,
  FileDown,
  Lock,
  MessageSquareText,
  Wrench,
} from 'lucide-react';
import type { MissionDay, MissionReport } from '../types/report';
import { ConsideracoesSection } from './sections/ConsideracoesSection';
import { CronogramaSection } from './sections/CronogramaSection';
import { DadosAdministrativosSection } from './sections/DadosAdministrativosSection';
import { EquipamentosEquipesAnexosSection } from './sections/EquipamentosEquipesAnexosSection';
import { ResumoOperacaoSection } from './sections/ResumoOperacaoSection';

export type EditorTab =
  | 'dados_administrativos'
  | 'cronograma'
  | 'consideracoes'
  | 'resumo'
  | 'equipamentos_anexos';

interface ReportEditorViewProps {
  report: MissionReport;
  days: MissionDay[];
  loading: boolean;
  onBack: () => void;
  onUpdateReport: (partial: Partial<MissionReport>, silent?: boolean) => Promise<void>;
  onSaveDay: (day: MissionDay, silent?: boolean) => Promise<void>;
  onDeleteDay: (day: MissionDay) => Promise<void>;
  onGeneratePreviewPdf: () => Promise<void>;
  onFinalizeAndGeneratePdf: () => Promise<void>;
}

const SECTIONS: {
  id: EditorTab;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'dados_administrativos',
    label: 'Dados Administrativos',
    sublabel: 'Seções 1, 2 e 3',
    icon: ClipboardList,
  },
  {
    id: 'cronograma',
    label: 'Cronograma da Missão',
    sublabel: 'Capítulo I · Diário e Fotos',
    icon: CalendarDays,
  },
  {
    id: 'consideracoes',
    label: 'Considerações Finais',
    sublabel: 'Seção 5',
    icon: MessageSquareText,
  },
  {
    id: 'resumo',
    label: 'Resumo da Operação',
    sublabel: 'Seções 4 e 6',
    icon: BarChart3,
  },
  {
    id: 'equipamentos_anexos',
    label: 'Equipamentos, Equipes e Anexos',
    sublabel: 'Seções 7, 8, 9 e Comandante',
    icon: Wrench,
  },
];

export function ReportEditorView({
  report,
  days,
  loading,
  onBack,
  onUpdateReport,
  onSaveDay,
  onDeleteDay,
  onGeneratePreviewPdf,
  onFinalizeAndGeneratePdf,
}: ReportEditorViewProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('dados_administrativos');
  const [generatingPreview, setGeneratingPreview] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [confirmFinalize, setConfirmFinalize] = useState(false);

  const readOnly = report.status === 'finalizado';
  const totalPhotos = days.reduce((acc, d) => acc + d.photosMeta.length, 0);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="bg-white border border-slate-200 rounded-xl p-8 animate-pulse space-y-4">
          <div className="h-6 w-1/3 bg-slate-200 rounded" />
          <div className="h-4 w-2/3 bg-slate-100 rounded" />
          <div className="h-48 w-full bg-slate-100 rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
      {/* Contextual Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shrink-0 mt-0.5"
            title="Voltar para a lista"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900 truncate">{report.title}</h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm text-slate-500 mt-0.5">
              <span>{readOnly ? 'Registro Finalizado (Somente Leitura)' : 'Em Andamento · Salvo automaticamente'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{days.length} dias</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{totalPhotos} fotos</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{report.anexosMeta.length} anexos</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={generatingPreview || finalizing}
            onClick={async () => {
              setGeneratingPreview(true);
              try {
                await onGeneratePreviewPdf();
              } finally {
                setGeneratingPreview(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {readOnly ? <Download className="w-4 h-4" /> : <FileDown className="w-4 h-4" />}
            {generatingPreview
              ? 'Gerando PDF...'
              : readOnly
              ? 'Baixar PDF Oficial'
              : 'Baixar Prévia PDF'}
          </button>

          {!readOnly && !confirmFinalize && (
            <button
              type="button"
              disabled={generatingPreview || finalizing}
              onClick={() => setConfirmFinalize(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <FileCheck2 className="w-4 h-4" />
              Gerar Relatório da Missão
            </button>
          )}

          {!readOnly && confirmFinalize && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
              <span className="text-sm font-medium text-emerald-900">
                Finalizar e arquivar no Histórico?
              </span>
              <button
                type="button"
                disabled={finalizing}
                onClick={async () => {
                  setFinalizing(true);
                  try {
                    await onFinalizeAndGeneratePdf();
                  } finally {
                    setFinalizing(false);
                    setConfirmFinalize(false);
                  }
                }}
                className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md disabled:opacity-60"
              >
                {finalizing ? 'Gerando...' : 'Confirmar e Gerar PDF'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmFinalize(false)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      {readOnly && (
        <div className="flex items-center gap-2.5 px-4 py-3 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-700">
          <Lock className="w-4 h-4 text-slate-500 shrink-0" />
          <span>
            Este relatório foi finalizado e arquivado no Histórico de Registros. Para fazer alterações em uma nova operação, duplique-o a partir do Histórico.
          </span>
        </div>
      )}

      {/* Workspace Split: Left Session Nav + Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 space-y-3 lg:sticky lg:top-6">
          <div className="bg-white border-2 border-emerald-700/35 ring-4 ring-emerald-500/10 rounded-xl p-3 shadow-md shadow-slate-900/5 space-y-2">
            <div className="px-2.5 pt-0.5 pb-2 border-b border-emerald-100">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Sessões do Relatório
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Selecione uma etapa para visualizar ou editar
              </p>
            </div>
            <div className="space-y-1.5">
              {SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const active = activeTab === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveTab(sec.id)}
                    className={`w-full flex items-start gap-3 px-3 py-3 rounded-lg text-left transition-all ${
                      active
                        ? 'bg-emerald-700 text-white shadow-sm ring-1 ring-emerald-800'
                        : 'text-slate-700 bg-slate-50/70 border border-slate-200/80 hover:bg-emerald-50/60 hover:border-emerald-300'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        active ? 'text-emerald-100' : 'text-emerald-700'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold leading-snug">{sec.label}</div>
                      <div
                        className={`text-xs mt-0.5 ${
                          active ? 'text-emerald-100' : 'text-slate-500'
                        }`}
                      >
                        {sec.sublabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Resumo do Preenchimento
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-700">
                <span>Dias registrados</span>
                <span className="font-mono-tabular font-semibold">{days.length}</span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>Fotos no cronograma</span>
                <span className="font-mono-tabular font-semibold">{totalPhotos}</span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>Equipes envolvidas</span>
                <span className="font-mono-tabular font-semibold">{report.equipes.length}</span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>Anexos finais</span>
                <span className="font-mono-tabular font-semibold">{report.anexosMeta.length}</span>
              </div>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 text-xs text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Armazenamento local ativo (offline)</span>
            </div>
          </div>
        </aside>

        <main className="lg:col-span-9 min-w-0">
          {activeTab === 'dados_administrativos' && (
            <DadosAdministrativosSection
              report={report}
              readOnly={readOnly}
              onUpdate={onUpdateReport}
            />
          )}

          {activeTab === 'cronograma' && (
            <CronogramaSection
              report={report}
              days={days}
              readOnly={readOnly}
              onSaveDay={onSaveDay}
              onDeleteDay={onDeleteDay}
            />
          )}

          {activeTab === 'consideracoes' && (
            <ConsideracoesSection
              report={report}
              readOnly={readOnly}
              onUpdate={onUpdateReport}
            />
          )}

          {activeTab === 'resumo' && (
            <ResumoOperacaoSection
              report={report}
              days={days}
              readOnly={readOnly}
              onUpdate={onUpdateReport}
            />
          )}

          {activeTab === 'equipamentos_anexos' && (
            <EquipamentosEquipesAnexosSection
              report={report}
              days={days}
              readOnly={readOnly}
              onUpdate={onUpdateReport}
            />
          )}
        </main>
      </div>
    </div>
  );
}
