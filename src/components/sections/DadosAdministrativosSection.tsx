import React, { useEffect, useState } from 'react';
import { Check, Pencil } from 'lucide-react';
import { useDebouncedAutoSave } from '../../lib/usePendingSave';
import type { MissionReport } from '../../types/report';

interface DadosAdministrativosSectionProps {
  report: MissionReport;
  readOnly: boolean;
  onUpdate: (partial: Partial<MissionReport>, silent?: boolean) => Promise<void>;
}

export function DadosAdministrativosSection({
  report,
  readOnly,
  onUpdate,
}: DadosAdministrativosSectionProps) {
  const [editingDados, setEditingDados] = useState(false);
  const [editingOpm, setEditingOpm] = useState(false);
  const [editingHistorico, setEditingHistorico] = useState(false);

  const [titleDraft, setTitleDraft] = useState(report.title);
  const [dadosDraft, setDadosDraft] = useState(report.dados);
  const [opmDraft, setOpmDraft] = useState(report.opm);
  const [historicoDraft, setHistoricoDraft] = useState(report.historico);

  const autoSave = useDebouncedAutoSave(250);

  useEffect(() => {
    setTitleDraft(report.title);
    setDadosDraft(report.dados);
    setOpmDraft(report.opm);
    setHistoricoDraft(report.historico);
  }, [report.id]);

  const scheduleAutoSave = (partial: Partial<MissionReport>) => {
    if (readOnly) return;
    autoSave.schedule(() => {
      void onUpdate(partial, true);
    });
  };

  const updateTitle = (val: string) => {
    setTitleDraft(val);
    scheduleAutoSave({ title: val, dados: dadosDraft });
  };

  const updateDadosField = (key: keyof typeof dadosDraft, val: string) => {
    const next = { ...dadosDraft, [key]: val };
    setDadosDraft(next);
    scheduleAutoSave({ title: titleDraft, dados: next });
  };

  const finishDadosEdit = async () => {
    autoSave.cancel();
    await onUpdate({ title: titleDraft, dados: dadosDraft });
    setEditingDados(false);
  };

  const updateOpmField = (key: keyof typeof opmDraft, val: string) => {
    const next = { ...opmDraft, [key]: val };
    setOpmDraft(next);
    scheduleAutoSave({ opm: next });
  };

  const finishOpmEdit = async () => {
    autoSave.cancel();
    await onUpdate({ opm: opmDraft });
    setEditingOpm(false);
  };

  const updateHistoricoField = (key: keyof typeof historicoDraft, val: string) => {
    const next = { ...historicoDraft, [key]: val };
    setHistoricoDraft(next);
    scheduleAutoSave({ historico: next });
  };

  const finishHistoricoEdit = async () => {
    autoSave.cancel();
    await onUpdate({ historico: historicoDraft });
    setEditingHistorico(false);
  };

  return (
    <div className="space-y-6">
      {/* 1 - Dados da Operação */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">1 - Dados da Operação</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Confira as informações gerais da missão ou clique em Editar para ajustar. Todas as alterações são salvas automaticamente.
            </p>
          </div>
          {!readOnly && !editingDados && (
            <button
              type="button"
              onClick={() => setEditingDados(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="w-4 h-4" />
              Editar
            </button>
          )}
        </div>

        {!editingDados ? (
          <div className="pt-4 space-y-3">
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Título do Relatório
              </div>
              <div className="text-base font-semibold text-slate-900 mt-0.5">{titleDraft}</div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Data
                </div>
                <div className="text-base text-slate-800 mt-0.5 font-mono-tabular">{dadosDraft.data}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Local
                </div>
                <div className="text-base text-slate-800 mt-0.5">{dadosDraft.local}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Origem / Cronograma
                </div>
                <div className="text-base text-slate-800 mt-0.5">{dadosDraft.origemCronograma}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Tipos de Ilícitos
                </div>
                <div className="text-base text-slate-800 mt-0.5">{dadosDraft.tiposIlicitos}</div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Locais dos Ilícitos
              </div>
              <div className="text-base text-slate-800 mt-0.5">{dadosDraft.locaisIlicitos}</div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Principais Providências
              </div>
              <div className="text-base text-slate-800 mt-0.5 whitespace-pre-line">
                {dadosDraft.principaisProvidencias}
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-4 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Título Principal do Relatório
              </label>
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => updateTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Data</label>
                <input
                  type="text"
                  value={dadosDraft.data}
                  onChange={(e) => updateDadosField('data', e.target.value)}
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Local</label>
                <input
                  type="text"
                  value={dadosDraft.local}
                  onChange={(e) => updateDadosField('local', e.target.value)}
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Origem / Cronograma
                </label>
                <input
                  type="text"
                  value={dadosDraft.origemCronograma}
                  onChange={(e) => updateDadosField('origemCronograma', e.target.value)}
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Tipos de Ilícitos
                </label>
                <input
                  type="text"
                  value={dadosDraft.tiposIlicitos}
                  onChange={(e) => updateDadosField('tiposIlicitos', e.target.value)}
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Locais dos Ilícitos
              </label>
              <input
                type="text"
                value={dadosDraft.locaisIlicitos}
                onChange={(e) => updateDadosField('locaisIlicitos', e.target.value)}
                className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Principais Providências
              </label>
              <textarea
                rows={3}
                value={dadosDraft.principaisProvidencias}
                onChange={(e) => updateDadosField('principaisProvidencias', e.target.value)}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void finishDadosEdit()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors"
              >
                <Check className="w-4 h-4" />
                Concluir Edição
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2 – Dados da OPM Participante */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">2 – Dados da OPM Participante</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Dados institucionais pré-preenchidos do Batalhão de Policiamento Ambiental.
            </p>
          </div>
          {!readOnly && !editingOpm && (
            <button
              type="button"
              onClick={() => setEditingOpm(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="w-4 h-4" />
              Editar
            </button>
          )}
        </div>

        {!editingOpm ? (
          <div className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3 md:col-span-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Nome
              </div>
              <div className="text-base font-medium text-slate-900 mt-0.5">{opmDraft.nome}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Endereço
              </div>
              <div className="text-base text-slate-800 mt-0.5">{opmDraft.endereco}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Município
              </div>
              <div className="text-base text-slate-800 mt-0.5">{opmDraft.municipio}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Referência
              </div>
              <div className="text-base text-slate-800 mt-0.5">{opmDraft.referencia}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                CNPJ / CPF
              </div>
              <div className="text-base text-slate-800 mt-0.5 font-mono-tabular">{opmDraft.cnpjCpf}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3 md:col-span-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Telefone
              </div>
              <div className="text-base text-slate-800 mt-0.5 font-mono-tabular">{opmDraft.telefone}</div>
            </div>
          </div>
        ) : (
          <div className="pt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-1">Nome</label>
                <input
                  type="text"
                  value={opmDraft.nome}
                  onChange={(e) => updateOpmField('nome', e.target.value)}
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Endereço</label>
                <input
                  type="text"
                  value={opmDraft.endereco}
                  onChange={(e) => updateOpmField('endereco', e.target.value)}
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Município</label>
                <input
                  type="text"
                  value={opmDraft.municipio}
                  onChange={(e) => updateOpmField('municipio', e.target.value)}
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Referência</label>
                <input
                  type="text"
                  value={opmDraft.referencia}
                  onChange={(e) => updateOpmField('referencia', e.target.value)}
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">CNPJ / CPF</label>
                <input
                  type="text"
                  value={opmDraft.cnpjCpf}
                  onChange={(e) => updateOpmField('cnpjCpf', e.target.value)}
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-1">Telefone</label>
                <input
                  type="text"
                  value={opmDraft.telefone}
                  onChange={(e) => updateOpmField('telefone', e.target.value)}
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void finishOpmEdit()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors"
              >
                <Check className="w-4 h-4" />
                Concluir Edição
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 3– Histórico e Objetivos */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">3– Histórico e Objetivos</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Contextualização da ordem de serviço, objetivo geral, específicos e observações.
            </p>
          </div>
          {!readOnly && !editingHistorico && (
            <button
              type="button"
              onClick={() => setEditingHistorico(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="w-4 h-4" />
              Editar
            </button>
          )}
        </div>

        {!editingHistorico ? (
          <div className="pt-4 space-y-3">
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Introdução / Histórico
              </div>
              <div className="text-base text-slate-800 mt-1 whitespace-pre-line">
                {historicoDraft.introducao}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Objetivo Geral da Operação
              </div>
              <div className="text-base text-slate-800 mt-1 whitespace-pre-line leading-relaxed">
                {historicoDraft.objetivoGeral}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Objetivos Específicos da Operação
              </div>
              <div className="text-base text-slate-800 mt-1 whitespace-pre-line leading-relaxed">
                {historicoDraft.objetivosEspecificos}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Composição das Equipes
                </div>
                <div className="text-base text-slate-800 mt-1 whitespace-pre-line">
                  {historicoDraft.composicaoEquipes}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Obs.1
                </div>
                <div className="text-base text-slate-800 mt-1">{historicoDraft.obs1}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Obs.2
                </div>
                <div className="text-base text-slate-800 mt-1">{historicoDraft.obs2}</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-4 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Introdução / Histórico
              </label>
              <textarea
                rows={3}
                value={historicoDraft.introducao}
                onChange={(e) => updateHistoricoField('introducao', e.target.value)}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Objetivo Geral da Operação
              </label>
              <textarea
                rows={4}
                value={historicoDraft.objetivoGeral}
                onChange={(e) => updateHistoricoField('objetivoGeral', e.target.value)}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Objetivos Específicos da Operação
              </label>
              <textarea
                rows={6}
                value={historicoDraft.objetivosEspecificos}
                onChange={(e) => updateHistoricoField('objetivosEspecificos', e.target.value)}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  As equipes estavam compostas por:
                </label>
                <textarea
                  rows={3}
                  value={historicoDraft.composicaoEquipes}
                  onChange={(e) => updateHistoricoField('composicaoEquipes', e.target.value)}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Obs.1</label>
                <textarea
                  rows={3}
                  value={historicoDraft.obs1}
                  onChange={(e) => updateHistoricoField('obs1', e.target.value)}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Obs.2</label>
                <textarea
                  rows={3}
                  value={historicoDraft.obs2}
                  onChange={(e) => updateHistoricoField('obs2', e.target.value)}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void finishHistoricoEdit()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors"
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
