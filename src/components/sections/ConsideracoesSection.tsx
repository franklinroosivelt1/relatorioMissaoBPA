import React, { useEffect, useState } from 'react';
import { Check, Pencil } from 'lucide-react';
import { useDebouncedAutoSave } from '../../lib/usePendingSave';
import type { MissionReport } from '../../types/report';

interface ConsideracoesSectionProps {
  report: MissionReport;
  readOnly: boolean;
  onUpdate: (partial: Partial<MissionReport>, silent?: boolean) => Promise<void>;
}

export function ConsideracoesSection({
  report,
  readOnly,
  onUpdate,
}: ConsideracoesSectionProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(report.consideracoesFinais);
  const autoSave = useDebouncedAutoSave(250);

  useEffect(() => {
    setDraft(report.consideracoesFinais);
  }, [report.id]);

  const handleChange = (val: string) => {
    setDraft(val);
    autoSave.schedule(() => {
      void onUpdate({ consideracoesFinais: val }, true);
    });
  };

  const finishEdit = async () => {
    autoSave.cancel();
    await onUpdate({ consideracoesFinais: draft });
    setEditing(false);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">5 - Considerações Finais</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Recomendações e observações finais pré-preenchidas para a missão.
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
        <div className="pt-4">
          <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3.5 text-base text-slate-800 whitespace-pre-line leading-relaxed">
            {draft}
          </div>
        </div>
      ) : (
        <div className="pt-4 space-y-4">
          <textarea
            rows={7}
            value={draft}
            onChange={(e) => handleChange(e.target.value)}
            className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
          />
          <div className="flex items-center justify-end gap-2">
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
  );
}
