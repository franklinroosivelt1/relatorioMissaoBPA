import React, { useRef, useState } from 'react';
import { Check, X } from 'lucide-react';

interface PhotoCropModalProps {
  dataUrl: string;
  onApply: (cropNorm: { x: number; y: number; w: number; h: number }) => Promise<void>;
  onClose: () => void;
}

type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se' | null;

export function PhotoCropModal({ dataUrl, onApply, onClose }: PhotoCropModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [crop, setCrop] = useState({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
  const [dragMode, setDragMode] = useState<DragMode>(null);
  const [applying, setApplying] = useState(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    initial: { x: number; y: number; w: number; h: number };
  } | null>(null);

  const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

  const startDrag = (mode: DragMode, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragMode(mode);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      initial: { ...crop },
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragMode || !dragStartRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - dragStartRef.current.clientX) / rect.width;
    const dy = (e.clientY - dragStartRef.current.clientY) / rect.height;
    const init = dragStartRef.current.initial;
    const minSize = 0.08;

    if (dragMode === 'move') {
      const nx = clamp(init.x + dx, 0, 1 - init.w);
      const ny = clamp(init.y + dy, 0, 1 - init.h);
      setCrop({ ...init, x: nx, y: ny });
    } else if (dragMode === 'nw') {
      const nx = clamp(init.x + dx, 0, init.x + init.w - minSize);
      const ny = clamp(init.y + dy, 0, init.y + init.h - minSize);
      setCrop({ x: nx, y: ny, w: init.x + init.w - nx, h: init.y + init.h - ny });
    } else if (dragMode === 'ne') {
      const nw = clamp(init.w + dx, minSize, 1 - init.x);
      const ny = clamp(init.y + dy, 0, init.y + init.h - minSize);
      setCrop({ x: init.x, y: ny, w: nw, h: init.y + init.h - ny });
    } else if (dragMode === 'sw') {
      const nx = clamp(init.x + dx, 0, init.x + init.w - minSize);
      const nh = clamp(init.h + dy, minSize, 1 - init.y);
      setCrop({ x: nx, y: init.y, w: init.x + init.w - nx, h: nh });
    } else if (dragMode === 'se') {
      const nw = clamp(init.w + dx, minSize, 1 - init.x);
      const nh = clamp(init.h + dy, minSize, 1 - init.y);
      setCrop({ x: init.x, y: init.y, w: nw, h: nh });
    }
  };

  const endDrag = () => {
    setDragMode(null);
    dragStartRef.current = null;
  };

  const handleConfirm = async () => {
    setApplying(true);
    try {
      await onApply(crop);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Cortar Imagem</h3>
            <p className="text-sm text-slate-500">Arraste a área selecionada ou os cantos para ajustar o recorte.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 bg-slate-900 flex items-center justify-center overflow-auto flex-1">
          <div
            ref={containerRef}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="relative inline-block select-none touch-none max-w-full"
          >
            <img
              src={dataUrl}
              alt="Pré-visualização para recorte"
              referrerPolicy="no-referrer"
              className="max-h-[58vh] w-auto block pointer-events-none select-none"
            />
            {/* Dark overlay masks outside crop area */}
            <div
              className="absolute inset-0 pointer-events-none bg-slate-950/55"
              style={{
                clipPath: `polygon(
                  0% 0%, 100% 0%, 100% 100%, 0% 100%,
                  0% ${crop.y * 100}%,
                  ${crop.x * 100}% ${crop.y * 100}%,
                  ${crop.x * 100}% ${(crop.y + crop.h) * 100}%,
                  ${(crop.x + crop.w) * 100}% ${(crop.y + crop.h) * 100}%,
                  ${(crop.x + crop.w) * 100}% ${crop.y * 100}%,
                  0% ${crop.y * 100}%
                )`,
              }}
            />

            {/* Interactive crop box */}
            <div
              onPointerDown={(e) => startDrag('move', e)}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
              }}
              className="absolute border-2 border-white cursor-move shadow-sm"
            >
              {/* Rule of thirds grid lines */}
              <div className="absolute inset-x-0 top-1/3 border-t border-white/30 pointer-events-none" />
              <div className="absolute inset-x-0 top-2/3 border-t border-white/30 pointer-events-none" />
              <div className="absolute inset-y-0 left-1/3 border-l border-white/30 pointer-events-none" />
              <div className="absolute inset-y-0 left-2/3 border-l border-white/30 pointer-events-none" />

              {/* Corner handles */}
              <div
                onPointerDown={(e) => startDrag('nw', e)}
                className="absolute -top-2 -left-2 w-4 h-4 bg-white border-2 border-emerald-700 rounded-sm cursor-nwse-resize"
              />
              <div
                onPointerDown={(e) => startDrag('ne', e)}
                className="absolute -top-2 -right-2 w-4 h-4 bg-white border-2 border-emerald-700 rounded-sm cursor-nesw-resize"
              />
              <div
                onPointerDown={(e) => startDrag('sw', e)}
                className="absolute -bottom-2 -left-2 w-4 h-4 bg-white border-2 border-emerald-700 rounded-sm cursor-nesw-resize"
              />
              <div
                onPointerDown={(e) => startDrag('se', e)}
                className="absolute -bottom-2 -right-2 w-4 h-4 bg-white border-2 border-emerald-700 rounded-sm cursor-nwse-resize"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => setCrop({ x: 0, y: 0, w: 1, h: 1 })}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors"
          >
            Selecionar Tudo
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={applying}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors"
            >
              <Check className="w-4 h-4" />
              {applying ? 'Aplicando...' : 'Aplicar Corte'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
