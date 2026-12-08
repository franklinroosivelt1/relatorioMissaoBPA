import React, { useEffect, useState } from 'react';
import {
  Check,
  FileText,
  FileUp,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { fileToBase64, formatBytes } from '../../lib/imageUtils';
import { deleteAttachmentBinary, getAttachmentBinary, saveAttachmentBinary } from '../../lib/mediaDb';
import { makeSafeId } from '../../lib/reportService';
import { useDebouncedAutoSave } from '../../lib/usePendingSave';
import type { AnexoMeta, EquipeGrupo, MissionDay, MissionReport } from '../../types/report';

interface EquipamentosEquipesAnexosSectionProps {
  report: MissionReport;
  days: MissionDay[];
  readOnly: boolean;
  onUpdate: (partial: Partial<MissionReport>, silent?: boolean) => Promise<void>;
}

const BPA_EQUIPE_MASK = 'SGT Fulano - RG: 1234\nCB Beltrano - RG: 4321\nSGT Sicrano - RG: 5679';

function isBpaTeam(team: EquipeGrupo): boolean {
  return team.id === 'eq-bpa' || team.orgao.trim().toUpperCase() === 'BPA';
}

export function EquipamentosEquipesAnexosSection({
  report,
  days,
  readOnly,
  onUpdate,
}: EquipamentosEquipesAnexosSectionProps) {
  const [editingEquip, setEditingEquip] = useState(false);
  const [editingComandante, setEditingComandante] = useState(false);
  const [equipDraft, setEquipDraft] = useState(report.equipamentos);

  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [teamDraft, setTeamDraft] = useState<EquipeGrupo | null>(null);
  const [addingNewTeam, setAddingNewTeam] = useState(false);
  const [newTeamOrgao, setNewTeamOrgao] = useState('');
  const [newTeamIntegrantes, setNewTeamIntegrantes] = useState('');

  const [uploadingAnexo, setUploadingAnexo] = useState(false);
  const [anexoTitlesDraft, setAnexoTitlesDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(report.anexosMeta.map((a) => [a.id, a.title || '']))
  );

  const autoSave = useDebouncedAutoSave(250);
  const anexoAutoSave = useDebouncedAutoSave(250);

  useEffect(() => {
    setEquipDraft(report.equipamentos);
  }, [report.id]);

  useEffect(() => {
    setAnexoTitlesDraft(
      Object.fromEntries(report.anexosMeta.map((a) => [a.id, a.title || '']))
    );
  }, [report.id, report.anexosMeta.length]);

  const updateEquipField = (key: keyof typeof equipDraft, val: string) => {
    const next = { ...equipDraft, [key]: val };
    setEquipDraft(next);
    autoSave.schedule(() => {
      void onUpdate({ equipamentos: next }, true);
    });
  };

  const finishEquipEdit = async () => {
    autoSave.cancel();
    await onUpdate({ equipamentos: equipDraft });
    setEditingEquip(false);
  };

  const finishComandanteEdit = async () => {
    autoSave.cancel();
    await onUpdate({ equipamentos: equipDraft });
    setEditingComandante(false);
  };

  const startEditTeam = (team: EquipeGrupo) => {
    setEditingTeamId(team.id);
    setTeamDraft({ ...team });
  };

  const updateTeamDraftField = (key: 'orgao' | 'integrantes', val: string) => {
    if (!teamDraft) return;
    const nextTeam = { ...teamDraft, [key]: val };
    setTeamDraft(nextTeam);
    autoSave.schedule(() => {
      const updated = report.equipes.map((t) => (t.id === nextTeam.id ? nextTeam : t));
      void onUpdate({ equipes: updated }, true);
    });
  };

  const saveTeamEdit = async () => {
    if (!teamDraft) return;
    autoSave.cancel();
    const updated = report.equipes.map((t) => (t.id === teamDraft.id ? teamDraft : t));
    await onUpdate({ equipes: updated });
    setEditingTeamId(null);
    setTeamDraft(null);
  };

  const handleAddTeam = async () => {
    if (!newTeamOrgao.trim()) return;
    const created: EquipeGrupo = {
      id: makeSafeId('eq'),
      orgao: newTeamOrgao.trim().toUpperCase(),
      integrantes: newTeamIntegrantes.trim(),
    };
    await onUpdate({ equipes: [...report.equipes, created] });
    setNewTeamOrgao('');
    setNewTeamIntegrantes('');
    setAddingNewTeam(false);
  };

  const handleDeleteTeam = async (id: string) => {
    const updated = report.equipes.filter((t) => t.id !== id);
    await onUpdate({ equipes: updated });
  };

  const handleAnexoFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingAnexo(true);
    try {
      const additions: AnexoMeta[] = [];
      for (const file of Array.from(files)) {
        const id = makeSafeId('anx');
        const dataBase64 = await fileToBase64(file);
        await saveAttachmentBinary({
          id,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          dataBase64,
        });
        additions.push({
          id,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
        });
      }
      anexoAutoSave.cancel();
      const syncedExisting = report.anexosMeta.map((a) => ({
        ...a,
        title: anexoTitlesDraft[a.id] ?? a.title ?? '',
      }));
      await onUpdate({ anexosMeta: [...syncedExisting, ...additions].slice(0, 30) });
    } finally {
      setUploadingAnexo(false);
    }
  };

  const handleAnexoTitleChange = (anexoId: string, title: string) => {
    const nextDrafts = { ...anexoTitlesDraft, [anexoId]: title };
    setAnexoTitlesDraft(nextDrafts);
    anexoAutoSave.schedule(() => {
      const updatedAnexos = report.anexosMeta.map((a) =>
        a.id === anexoId ? { ...a, title } : { ...a, title: nextDrafts[a.id] ?? a.title ?? '' }
      );
      void onUpdate({ anexosMeta: updatedAnexos }, true);
    });
  };

  const handleRemoveAnexo = async (anexo: AnexoMeta) => {
    anexoAutoSave.cancel();
    await deleteAttachmentBinary(anexo.id);
    await onUpdate({
      anexosMeta: report.anexosMeta
        .filter((a) => a.id !== anexo.id)
        .map((a) => ({ ...a, title: anexoTitlesDraft[a.id] ?? a.title ?? '' })),
    });
  };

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

  const diarioRows = days.filter((d) => d.veiculoHi || d.veiculoHf);

  return (
    <div className="space-y-6">
      {/* 7 - Equipamentos utilizados na operação */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              7 - Equipamentos Utilizados na Operação
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Equipamentos da guarnição BPA e viatura utilizada no Diário de Bordo.
            </p>
          </div>
          {!readOnly && !editingEquip && (
            <button
              type="button"
              onClick={() => setEditingEquip(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="w-4 h-4" />
              Editar
            </button>
          )}
        </div>

        {!editingEquip ? (
          <div className="pt-4 space-y-3">
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Equipamentos BPA
              </div>
              <div className="text-base text-slate-800 mt-1 whitespace-pre-line leading-relaxed">
                {equipDraft.listaEquipamentos}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Viatura / Diário de Bordo
              </div>
              <div className="text-base font-medium text-slate-900 mt-1">
                {equipDraft.veiculoPlaca}
              </div>
              {diarioRows.length > 0 ? (
                <div className="mt-2 space-y-1 text-sm text-slate-700 font-mono-tabular">
                  {diarioRows.map((d) => (
                    <div key={d.id}>
                      {d.dataStr} – HI: {d.veiculoHi || '--'} HF: {d.veiculoHf || '--'}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-slate-500 mt-1">
                  Preencha HI e HF nos dias do Cronograma para gerar o Diário de Bordo automaticamente.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="pt-4 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Equipamentos Utilizados (BPA)
              </label>
              <textarea
                rows={6}
                value={equipDraft.listaEquipamentos}
                onChange={(e) => updateEquipField('listaEquipamentos', e.target.value)}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Viatura e Placa (Diário de Bordo)
              </label>
              <input
                type="text"
                value={equipDraft.veiculoPlaca}
                onChange={(e) => updateEquipField('veiculoPlaca', e.target.value)}
                className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void finishEquipEdit()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                <Check className="w-4 h-4" />
                Concluir Edição
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 8- Equipe */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">8- Equipes Participantes</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Relação de órgãos participantes (BPA, SEMA, IMAC, RESERVADO) e integrantes com identificação.
            </p>
          </div>
          {!readOnly && !addingNewTeam && (
            <button
              type="button"
              onClick={() => setAddingNewTeam(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Nova Equipe
            </button>
          )}
        </div>

        {addingNewTeam && (
          <div className="mt-4 p-4 border border-emerald-200 bg-emerald-50/50 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-emerald-900 inline-flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                Adicionar Nova Equipe / Órgão Participante
              </span>
              <button
                type="button"
                onClick={() => setAddingNewTeam(false)}
                className="text-sm text-slate-500 hover:text-slate-800"
              >
                Cancelar
              </button>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Nome do Órgão / Equipe (ex: IBAMA, ICMBio, Polícia Civil)
              </label>
              <input
                type="text"
                value={newTeamOrgao}
                onChange={(e) => setNewTeamOrgao(e.target.value)}
                placeholder="Ex: IBAMA"
                className="w-full px-3.5 py-2 text-base bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Pessoas envolvidas com identificação (um integrante por linha)
              </label>
              <textarea
                rows={4}
                value={newTeamIntegrantes}
                onChange={(e) => setNewTeamIntegrantes(e.target.value)}
                placeholder="Nome completo – Cargo / Patente – RG ou Matrícula"
                className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddingNewTeam(false)}
                className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!newTeamOrgao.trim()}
                onClick={() => void handleAddTeam()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                Adicionar Equipe
              </button>
            </div>
          </div>
        )}

        <div className="pt-4 space-y-3">
          {report.equipes.map((team) => {
            const isEditing = editingTeamId === team.id && teamDraft;
            return (
              <div
                key={team.id}
                className="bg-slate-50 border border-slate-200/80 rounded-lg p-4"
              >
                {!isEditing ? (
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 flex-1">
                      <div className="text-sm font-bold uppercase tracking-wide text-slate-900">
                        {team.orgao}
                      </div>
                      {team.integrantes.trim() ? (
                        <div className="text-base text-slate-800 whitespace-pre-line leading-relaxed">
                          {team.integrantes}
                        </div>
                      ) : isBpaTeam(team) ? (
                        <div className="text-base text-slate-400 whitespace-pre-line leading-relaxed">
                          {BPA_EQUIPE_MASK}
                        </div>
                      ) : (
                        <div className="text-base text-slate-400">
                          Sem integrantes listados.
                        </div>
                      )}
                    </div>
                    {!readOnly && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditTeam(team)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTeam(team.id)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Remover equipe"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Órgão / Equipe
                      </label>
                      <input
                        type="text"
                        value={teamDraft.orgao}
                        onChange={(e) => updateTeamDraftField('orgao', e.target.value)}
                        className="w-full px-3.5 py-2 text-base bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Integrantes com identificação
                      </label>
                      <textarea
                        rows={4}
                        value={teamDraft.integrantes}
                        onChange={(e) => updateTeamDraftField('integrantes', e.target.value)}
                        placeholder={
                          isBpaTeam(teamDraft)
                            ? BPA_EQUIPE_MASK
                            : 'Nome completo – Cargo / Patente – RG ou Matrícula'
                        }
                        className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => void saveTeamEdit()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                      >
                        <Check className="w-4 h-4" />
                        Concluir Edição
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 9– Anexos */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">9– Anexos</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Arquivos PDF ou imagens anexados aqui serão mantidos localmente e incorporados ao final do Relatório PDF gerado.
            </p>
          </div>
          {!readOnly && (
            <label className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg cursor-pointer transition-colors whitespace-nowrap shrink-0">
              <FileUp className="w-4 h-4" />
              {uploadingAnexo ? 'Anexando...' : 'Inserir Anexo'}
              <input
                type="file"
                accept=".pdf,image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleAnexoFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          )}
        </div>

        <div className="pt-4">
          {report.anexosMeta.length === 0 ? (
            <div className="py-8 px-4 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50/70">
              <p className="text-sm font-medium text-slate-600">
                Nenhum anexo inserido (o relatório exibirá S/A na seção 9).
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Formatos aceitos para incorporação automática no PDF final: PDF, PNG, JPG.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {report.anexosMeta.map((anexo, idx) => {
                const draftTitle = anexoTitlesDraft[anexo.id] ?? anexo.title ?? '';
                const displayTitle = draftTitle.trim() || anexo.name;
                return (
                  <div
                    key={anexo.id}
                    className="px-4 py-3.5 bg-white hover:bg-slate-50/70 transition-colors space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-base font-medium text-slate-900 truncate">
                            {String(idx + 1).padStart(2, '0')}. {displayTitle}
                          </div>
                          <div className="text-sm text-slate-500 font-mono-tabular truncate">
                            Arquivo: {anexo.name} · {formatBytes(anexo.sizeBytes)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleDownloadAnexo(anexo)}
                          className="px-3.5 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                        >
                          Baixar
                        </button>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveAnexo(anexo)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Remover anexo"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {!readOnly && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Título do anexo (substitui o nome do arquivo no relatório)
                        </label>
                        <input
                          type="text"
                          value={draftTitle}
                          onChange={(e) => handleAnexoTitleChange(anexo.id, e.target.value)}
                          placeholder="Informe um título para este anexo (ex: Termo de Embargo nº 01)"
                          className="w-full px-3.5 py-2 text-base bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Comandante da Guarnição (Assinatura Final do Relatório) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Comandante da Guarnição</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Identifique o policial responsável pela equipe que constará na assinatura ao final do relatório gerado.
            </p>
          </div>
          {!readOnly && !editingComandante && (
            <button
              type="button"
              onClick={() => setEditingComandante(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="w-4 h-4" />
              Editar
            </button>
          )}
        </div>

        {!editingComandante ? (
          <div className="pt-4">
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3.5">
              {equipDraft.comandanteNome.trim() ? (
                <div className="text-base font-medium text-slate-900">
                  {equipDraft.comandanteNome}
                </div>
              ) : (
                <div className="text-base text-slate-400">
                  Nome do Comandante da Operação
                </div>
              )}
              <div className="text-sm text-slate-600 mt-1">
                {equipDraft.comandanteFuncao || 'Comandante da Guarnição'}
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Comandante da Guarnição
                </label>
                <input
                  type="text"
                  value={equipDraft.comandanteNome}
                  onChange={(e) => updateEquipField('comandanteNome', e.target.value)}
                  placeholder="Nome do Comandante da Operação"
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Cargo / Título na Assinatura
                </label>
                <input
                  type="text"
                  value={equipDraft.comandanteFuncao}
                  onChange={(e) => updateEquipField('comandanteFuncao', e.target.value)}
                  placeholder="Comandante da Guarnição"
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void finishComandanteEdit()}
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
