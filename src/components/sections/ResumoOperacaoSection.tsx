import React, { useEffect, useState } from 'react';
import { Check, Pencil, Sparkles } from 'lucide-react';
import { useDebouncedAutoSave } from '../../lib/usePendingSave';
import type { MissionDay, MissionReport, ReportResumoOperacao } from '../../types/report';

interface ResumoOperacaoSectionProps {
  report: MissionReport;
  days: MissionDay[];
  readOnly: boolean;
  onUpdate: (partial: Partial<MissionReport>, silent?: boolean) => Promise<void>;
}

const RESUMO_FIELDS: { key: keyof ReportResumoOperacao; label: string }[] = [
  { key: 'abordagens', label: 'Abordagens' },
  { key: 'visitasComunitarias', label: 'Visitas Comunitárias' },
  { key: 'autosInfracao', label: 'Autos de infração' },
  { key: 'autosInfracaoReais', label: 'Autos de infração em Reais' },
  { key: 'embargos', label: 'Embargos' },
  { key: 'areaEmbargada', label: 'Área embargada (ha)' },
  { key: 'notificacoes', label: 'Notificações' },
  { key: 'termosApreensao', label: 'Termos de apreensão' },
  { key: 'vistorias', label: 'Vistorias' },
  { key: 'tcos', label: 'TCOs' },
  { key: 'bos', label: 'B.Os' },
];

export function ResumoOperacaoSection({
  report,
  days,
  readOnly,
  onUpdate,
}: ResumoOperacaoSectionProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(report.resumoOperacao);

  const [editingAcoesGerais, setEditingAcoesGerais] = useState(false);
  const [acoesGeraisDraft, setAcoesGeraisDraft] = useState(report.historico.acoesDesenvolvidas);

  const autoSave = useDebouncedAutoSave(250);
  const acoesAutoSave = useDebouncedAutoSave(250);

  useEffect(() => {
    setDraft(report.resumoOperacao);
    setAcoesGeraisDraft(report.historico.acoesDesenvolvidas);
  }, [report.id]);

  const handleFieldChange = (key: keyof ReportResumoOperacao, val: string) => {
    const next = { ...draft, [key]: val };
    setDraft(next);
    autoSave.schedule(() => {
      void onUpdate({ resumoOperacao: next }, true);
    });
  };

  const finishEdit = async () => {
    autoSave.cancel();
    await onUpdate({ resumoOperacao: draft });
    setEditing(false);
  };

  const updateAcoesGeraisDraft = (val: string) => {
    setAcoesGeraisDraft(val);
    acoesAutoSave.schedule(() => {
      void onUpdate(
        {
          historico: {
            ...report.historico,
            acoesDesenvolvidas: val,
          },
        },
        true
      );
    });
  };

  const compileFromDays = () => {
    if (days.length === 0) return;
    const compiled = days
      .map((d) => `Dia ${d.dataStr} (${d.diaSemana}): ${d.acoesDesenvolvidas}`)
      .join('\n\n');
    updateAcoesGeraisDraft(compiled);
  };

  const finishAcoesGerais = async () => {
    acoesAutoSave.cancel();
    await onUpdate({
      historico: {
        ...report.historico,
        acoesDesenvolvidas: acoesGeraisDraft,
      },
    });
    setEditingAcoesGerais(false);
  };

  return (
    <div className="space-y-6">
      {/* 4 – Ações Desenvolvidas (Síntese da Operação) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              4 – Ações Desenvolvidas (Síntese da Operação)
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Consolidado geral das ações realizadas que aparece após o cronograma no PDF oficial.
            </p>
          </div>
          {!readOnly && !editingAcoesGerais && (
            <button
              type="button"
              onClick={() => setEditingAcoesGerais(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="w-4 h-4" />
              Editar
            </button>
          )}
        </div>

        {!editingAcoesGerais ? (
          <div className="pt-4">
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3.5 text-base text-slate-800 whitespace-pre-line leading-relaxed">
              {acoesGeraisDraft}
            </div>
          </div>
        ) : (
          <div className="pt-4 space-y-3">
            {days.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={compileFromDays}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  Preencher com resumo dos dias
                </button>
              </div>
            )}
            <textarea
              rows={5}
              value={acoesGeraisDraft}
              onChange={(e) => updateAcoesGeraisDraft(e.target.value)}
              className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void finishAcoesGerais()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                <Check className="w-4 h-4" />
                Concluir Edição
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 6- Resumo da Operação */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">6- Resumo da Operação</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Quantitativos oficiais contabilizados durante toda a missão.
            </p>
          </div>
          {!readOnly && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="w-4 h-4" />
              Editar
            </button>
          )}
        </div>

        {!editing ? (
          <div className="pt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {RESUMO_FIELDS.map((field) => (
              <div
                key={field.key}
                className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3"
              >
                <div className="text-xs font-semibold text-slate-600">{field.label}</div>
                <div className="text-xl font-semibold text-slate-900 font-mono-tabular mt-1">
                  {draft[field.key] || '00'}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="pt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {RESUMO_FIELDS.map((field) => (
                <div key={field.key}>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    {field.label}
                  </label>
                  <input
                    type="text"
                    value={draft[field.key]}
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                    className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void finishEdit()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                <Check className="w-4 h-4" />
                Concluir Edição
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
