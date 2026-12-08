import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Crop,
  ImagePlus,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {
  brDateToIso,
  cropDataUrl,
  fileToResizedDataUrl,
  isoDateToBrAndWeekday,
  rotateDataUrl90,
} from '../../lib/imageUtils';
import { deletePhotoBinary, getPhotoBinary, savePhotoBinary } from '../../lib/mediaDb';
import { makeSafeId } from '../../lib/reportService';
import { useDebouncedAutoSave } from '../../lib/usePendingSave';
import type { MissionDay, MissionReport, PhotoMeta } from '../../types/report';
import { PhotoCropModal } from '../PhotoCropModal';

interface CronogramaSectionProps {
  report: MissionReport;
  days: MissionDay[];
  readOnly: boolean;
  onSaveDay: (day: MissionDay, silent?: boolean) => Promise<void>;
  onDeleteDay: (day: MissionDay) => Promise<void>;
}

interface WorkingPhoto {
  meta: PhotoMeta;
  dataUrl: string;
}

export function CronogramaSection({
  report,
  days,
  readOnly,
  onSaveDay,
  onDeleteDay,
}: CronogramaSectionProps) {
  const [editingDay, setEditingDay] = useState<MissionDay | null>(null);
  const [isoDate, setIsoDate] = useState('');
  const [workingPhotos, setWorkingPhotos] = useState<WorkingPhoto[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [cropTargetIndex, setCropTargetIndex] = useState<number | null>(null);

  const [photoThumbs, setPhotoThumbs] = useState<Record<string, string>>({});
  const dayAutoSave = useDebouncedAutoSave(250);

  useEffect(() => {
    let active = true;
    const loadThumbs = async () => {
      const next: Record<string, string> = {};
      for (const day of days) {
        for (const p of day.photosMeta) {
          const bin = await getPhotoBinary(p.id);
          if (bin?.dataUrl) {
            next[p.id] = bin.dataUrl;
          }
        }
      }
      if (active) setPhotoThumbs(next);
    };
    void loadThumbs();
    return () => {
      active = false;
    };
  }, [days]);

  const scheduleDayAutoSave = (day: MissionDay, photos: WorkingPhoto[]) => {
    if (readOnly) return;
    dayAutoSave.schedule(() => {
      void onSaveDay(
        {
          ...day,
          photosMeta: photos.map((wp) => wp.meta),
        },
        true
      );
    });
  };

  const openNewDay = async () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const { dataStr, diaSemana } = isoDateToBrAndWeekday(todayIso);
    const now = new Date().toISOString();
    const newDay: MissionDay = {
      id: makeSafeId('day'),
      reportId: report.id,
      orderIndex: days.length,
      dataStr,
      diaSemana,
      acoesDesenvolvidas: '',
      veiculoHi: days.length > 0 ? days[days.length - 1].veiculoHf || '' : '',
      veiculoHf: '',
      photosMeta: [],
      createdAt: now,
      updatedAt: now,
    };
    setIsoDate(todayIso);
    setWorkingPhotos([]);
    setEditingDay(newDay);
    await onSaveDay(newDay, true);
  };

  const openEditDay = async (day: MissionDay) => {
    setIsoDate(brDateToIso(day.dataStr));
    setEditingDay({ ...day });
    setLoadingPhotos(true);
    try {
      const loaded: WorkingPhoto[] = [];
      for (const meta of day.photosMeta) {
        const bin = await getPhotoBinary(meta.id);
        loaded.push({
          meta: { ...meta },
          dataUrl: bin?.dataUrl || '',
        });
      }
      setWorkingPhotos(loaded);
    } finally {
      setLoadingPhotos(false);
    }
  };

  const updateEditingDay = (patch: Partial<MissionDay>) => {
    if (!editingDay) return;
    const next = { ...editingDay, ...patch };
    setEditingDay(next);
    scheduleDayAutoSave(next, workingPhotos);
  };

  const handleDateChange = (newIso: string) => {
    setIsoDate(newIso);
    if (editingDay && newIso) {
      const { dataStr, diaSemana } = isoDateToBrAndWeekday(newIso);
      updateEditingDay({ dataStr, diaSemana });
    }
  };

  const persistDayWithPhotos = async (day: MissionDay, photos: WorkingPhoto[]) => {
    dayAutoSave.cancel();
    await onSaveDay(
      {
        ...day,
        photosMeta: photos.map((wp) => wp.meta),
      },
      true
    );
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0 || !editingDay) return;
    const additions: WorkingPhoto[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const resized = await fileToResizedDataUrl(file);
      const id = makeSafeId('pho');
      await savePhotoBinary({
        id,
        dataUrl: resized.dataUrl,
        width: resized.width,
        height: resized.height,
      });
      additions.push({
        meta: {
          id,
          caption: '',
          width: resized.width,
          height: resized.height,
        },
        dataUrl: resized.dataUrl,
      });
    }
    const nextPhotos = [...workingPhotos, ...additions].slice(0, 24);
    setWorkingPhotos(nextPhotos);
    await persistDayWithPhotos(editingDay, nextPhotos);
  };

  const handleRotatePhoto = async (index: number) => {
    if (!editingDay) return;
    const target = workingPhotos[index];
    if (!target?.dataUrl) return;
    const rotated = await rotateDataUrl90(target.dataUrl);
    await savePhotoBinary({
      id: target.meta.id,
      dataUrl: rotated.dataUrl,
      width: rotated.width,
      height: rotated.height,
    });
    const nextPhotos = workingPhotos.map((item, idx) =>
      idx === index
        ? {
            ...item,
            dataUrl: rotated.dataUrl,
            meta: { ...item.meta, width: rotated.width, height: rotated.height },
          }
        : item
    );
    setWorkingPhotos(nextPhotos);
    await persistDayWithPhotos(editingDay, nextPhotos);
  };

  const handleApplyCrop = async (cropNorm: { x: number; y: number; w: number; h: number }) => {
    if (cropTargetIndex === null || !editingDay) return;
    const target = workingPhotos[cropTargetIndex];
    if (!target?.dataUrl) return;
    const cropped = await cropDataUrl(target.dataUrl, cropNorm);
    await savePhotoBinary({
      id: target.meta.id,
      dataUrl: cropped.dataUrl,
      width: cropped.width,
      height: cropped.height,
    });
    const nextPhotos = workingPhotos.map((item, idx) =>
      idx === cropTargetIndex
        ? {
            ...item,
            dataUrl: cropped.dataUrl,
            meta: { ...item.meta, width: cropped.width, height: cropped.height },
          }
        : item
    );
    setWorkingPhotos(nextPhotos);
    await persistDayWithPhotos(editingDay, nextPhotos);
    setCropTargetIndex(null);
  };

  const handleDeletePhoto = async (index: number) => {
    if (!editingDay) return;
    const target = workingPhotos[index];
    const nextPhotos = workingPhotos.filter((_, idx) => idx !== index);
    setWorkingPhotos(nextPhotos);
    if (target) {
      await deletePhotoBinary(target.meta.id);
    }
    await persistDayWithPhotos(editingDay, nextPhotos);
  };

  const handleCaptionChange = (index: number, caption: string) => {
    if (!editingDay) return;
    const nextPhotos = workingPhotos.map((item, idx) =>
      idx === index ? { ...item, meta: { ...item.meta, caption } } : item
    );
    setWorkingPhotos(nextPhotos);
    scheduleDayAutoSave(editingDay, nextPhotos);
  };

  const finishDayEdit = async () => {
    if (!editingDay) return;
    dayAutoSave.cancel();
    await onSaveDay(
      {
        ...editingDay,
        photosMeta: workingPhotos.map((wp) => wp.meta),
      },
      false
    );
    setEditingDay(null);
    setWorkingPhotos([]);
  };

  return (
    <div className="space-y-6">
      {/* Daily Log Header & List (Diário de Bordo style) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Capítulo I — Cronograma da Missão
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Registre diariamente as ações desenvolvidas, hodômetro da viatura e fotos com legenda. Salvamento automático ativo.
            </p>
          </div>
          {!readOnly && !editingDay && (
            <button
              type="button"
              onClick={() => void openNewDay()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Adicionar Dia
            </button>
          )}
        </div>

        {/* Day Editor Panel */}
        {editingDay ? (
          <div className="pt-5 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Editando Dia — {editingDay.dataStr}
              </h3>
              <button
                type="button"
                onClick={() => void finishDayEdit()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Check className="w-4 h-4" />
                Concluir Dia
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Selecionar Data
                </label>
                <input
                  type="date"
                  value={isoDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Data Formatada
                </label>
                <input
                  type="text"
                  value={editingDay.dataStr}
                  onChange={(e) => updateEditingDay({ dataStr: e.target.value })}
                  placeholder="19/02/2024"
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Dia da Semana
                </label>
                <input
                  type="text"
                  value={editingDay.diaSemana}
                  onChange={(e) => updateEditingDay({ diaSemana: e.target.value })}
                  placeholder="Segunda-feira"
                  className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    HI (Viatura)
                  </label>
                  <input
                    type="text"
                    value={editingDay.veiculoHi}
                    onChange={(e) => updateEditingDay({ veiculoHi: e.target.value })}
                    placeholder="6726"
                    className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    HF (Viatura)
                  </label>
                  <input
                    type="text"
                    value={editingDay.veiculoHf}
                    onChange={(e) => updateEditingDay({ veiculoHf: e.target.value })}
                    placeholder="7189"
                    className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Ações Desenvolvidas no Dia
              </label>
              <textarea
                rows={4}
                value={editingDay.acoesDesenvolvidas}
                onChange={(e) => updateEditingDay({ acoesDesenvolvidas: e.target.value })}
                placeholder="Descreva os deslocamentos, fiscalizações, reuniões, abordagens e fatos registrados neste dia..."
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
              />
            </div>

            {/* Photos Upload & Editor */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                    Fotos do Dia ({workingPhotos.length})
                  </h4>
                  <p className="text-sm text-slate-500">
                    As imagens ficam salvas localmente no dispositivo e são ajustadas automaticamente no PDF final.
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg cursor-pointer transition-colors whitespace-nowrap shrink-0">
                  <ImagePlus className="w-4 h-4" />
                  Anexar Fotos
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleFilesSelected(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {loadingPhotos ? (
                <div className="p-6 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  Carregando fotos do dia...
                </div>
              ) : workingPhotos.length === 0 ? (
                <label className="flex flex-col items-center justify-center p-8 border border-dashed border-slate-300 rounded-lg bg-slate-50/70 cursor-pointer hover:bg-slate-100/70 transition-colors">
                  <ImagePlus className="w-7 h-7 text-slate-400 mb-2" />
                  <span className="text-sm font-medium text-slate-700">
                    Clique para selecionar fotos deste dia
                  </span>
                  <span className="text-xs text-slate-500 mt-0.5">
                    PNG ou JPG — você poderá cortar, girar, apagar e legendar cada imagem
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleFilesSelected(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {workingPhotos.map((wp, idx) => (
                    <div
                      key={wp.meta.id}
                      className="border border-slate-200 rounded-lg bg-slate-50 overflow-hidden flex flex-col"
                    >
                      <div className="relative bg-slate-900 h-56 flex items-center justify-center overflow-hidden">
                        {wp.dataUrl ? (
                          <img
                            src={wp.dataUrl}
                            alt={wp.meta.caption || `Foto ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <span className="text-sm text-slate-400">Imagem não encontrada</span>
                        )}
                      </div>

                      <div className="p-3.5 space-y-2.5 bg-white border-t border-slate-200">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-600 font-mono-tabular">
                            Imagem {String(idx + 1).padStart(2, '0')} · {wp.meta.width}×{wp.meta.height}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setCropTargetIndex(idx)}
                              disabled={!wp.dataUrl}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md disabled:opacity-40 transition-colors"
                              title="Cortar imagem"
                            >
                              <Crop className="w-4 h-4" />
                              Cortar
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRotatePhoto(idx)}
                              disabled={!wp.dataUrl}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md disabled:opacity-40 transition-colors"
                              title="Girar 90°"
                            >
                              <RotateCw className="w-4 h-4" />
                              Girar
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeletePhoto(idx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition-colors"
                              title="Apagar imagem"
                            >
                              <Trash2 className="w-4 h-4" />
                              Apagar
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={wp.meta.caption}
                          onChange={(e) => handleCaptionChange(idx, e.target.value)}
                          placeholder="Inserir legenda da imagem, caso deseje"
                          className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => void finishDayEdit()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                <Check className="w-4 h-4" />
                Concluir Edição do Dia
              </button>
            </div>
          </div>
        ) : days.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
            <div>
              <p className="text-base font-medium text-slate-700">Nenhum dia registrado ainda</p>
              <p className="text-sm text-slate-500 mt-0.5">
                Adicione o primeiro dia da missão para informar ações desenvolvidas e anexar fotos.
              </p>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() => void openNewDay()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Registrar Primeiro Dia
              </button>
            )}
          </div>
        ) : (
          <div className="pt-4 space-y-3">
            {days.map((day, idx) => {
              const hi = Number(day.veiculoHi);
              const hf = Number(day.veiculoHf);
              const kmDelta = !Number.isNaN(hi) && !Number.isNaN(hf) && hf > hi ? hf - hi : null;

              return (
                <div
                  key={day.id}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 hover:border-slate-300 transition-colors"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center text-sm font-semibold font-mono-tabular shrink-0 mt-0.5">
                        {String(idx + 1).padStart(2, '0')}
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="text-base font-semibold text-slate-900">
                            Dia {day.dataStr}
                          </span>
                          <span className="text-sm text-slate-500 font-mono-tabular">
                            {day.diaSemana}
                          </span>
                          {kmDelta !== null && (
                            <span className="text-sm text-slate-600 bg-slate-100 px-2 py-0.5 rounded font-mono-tabular">
                              +{kmDelta} km
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-100">
                          <div className="sm:col-span-2">
                            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                              Ações Desenvolvidas
                            </div>
                            <p className="text-sm text-slate-700 line-clamp-2 mt-0.5">
                              {day.acoesDesenvolvidas || 'Sem descrição registrada.'}
                            </p>
                          </div>

                          <div>
                            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                              Registro & Viatura
                            </div>
                            <div className="text-sm text-slate-700 font-mono-tabular mt-0.5">
                              {day.photosMeta.length}{' '}
                              {day.photosMeta.length === 1 ? 'foto' : 'fotos'}
                              {(day.veiculoHi || day.veiculoHf) && (
                                <span className="text-slate-500">
                                  {' '}
                                  · HI {day.veiculoHi || '--'} / HF {day.veiculoHf || '--'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {day.photosMeta.length > 0 && (
                          <div className="flex items-center gap-2 pt-1 overflow-x-auto">
                            {day.photosMeta.slice(0, 6).map((pm, pIdx) => (
                              <div
                                key={pm.id}
                                className="w-12 h-12 rounded-md border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center"
                                title={pm.caption || `Foto ${pIdx + 1}`}
                              >
                                {photoThumbs[pm.id] ? (
                                  <img
                                    src={photoThumbs[pm.id]}
                                    alt={pm.caption || `Foto ${pIdx + 1}`}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="text-xs text-slate-400 font-mono-tabular">
                                    {pIdx + 1}
                                  </span>
                                )}
                              </div>
                            ))}
                            {day.photosMeta.length > 6 && (
                              <span className="text-sm text-slate-500 font-mono-tabular px-1">
                                +{day.photosMeta.length - 6}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {!readOnly && (
                      <div className="flex items-center gap-1.5 shrink-0 self-end md:self-center">
                        <button
                          type="button"
                          onClick={() => void openEditDay(day)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Pencil className="w-4 h-4" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteDay(day)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          aria-label="Excluir dia"
                          title="Excluir dia"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {cropTargetIndex !== null && workingPhotos[cropTargetIndex]?.dataUrl && (
        <PhotoCropModal
          dataUrl={workingPhotos[cropTargetIndex].dataUrl}
          onApply={handleApplyCrop}
          onClose={() => setCropTargetIndex(null)}
        />
      )}
    </div>
  );
}
