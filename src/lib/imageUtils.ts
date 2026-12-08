function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function fileToResizedDataUrl(
  file: File,
  maxDim = 1600
): Promise<{ dataUrl: string; width: number; height: number }> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

  const img = await loadImage(rawUrl);
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.88),
    width,
    height,
  };
}

export async function rotateDataUrl90(
  dataUrl: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.height;
  canvas.height = img.width;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.9),
    width: canvas.width,
    height: canvas.height,
  };
}

export async function cropDataUrl(
  dataUrl: string,
  cropNorm: { x: number; y: number; w: number; h: number }
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(dataUrl);
  const sx = Math.max(0, Math.round(cropNorm.x * img.width));
  const sy = Math.max(0, Math.round(cropNorm.y * img.height));
  const sw = Math.max(16, Math.min(img.width - sx, Math.round(cropNorm.w * img.width)));
  const sh = Math.max(16, Math.min(img.height - sy, Math.round(cropNorm.h * img.height)));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível');
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.9),
    width: sw,
    height: sh,
  };
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

let cachedPmacHeader: string | null = null;
let cachedBpaFooter: string | null = null;

export async function getCleanPmacHeaderDataUrl(): Promise<string> {
  if (cachedPmacHeader) return cachedPmacHeader;
  const [rgbImg, maskImg] = await Promise.all([
    loadImage('/assets/branding/pmac-header.jpg'),
    loadImage('/assets/branding/pmac-header-mask.png'),
  ]);

  const w = rgbImg.width;
  const h = rgbImg.height;

  const cRgb = document.createElement('canvas');
  cRgb.width = w;
  cRgb.height = h;
  const ctxRgb = cRgb.getContext('2d')!;
  ctxRgb.drawImage(rgbImg, 0, 0);
  const rgbData = ctxRgb.getImageData(0, 0, w, h).data;

  const cMask = document.createElement('canvas');
  cMask.width = w;
  cMask.height = h;
  const ctxMask = cMask.getContext('2d')!;
  ctxMask.drawImage(maskImg, 0, 0);
  const maskData = ctxMask.getImageData(0, 0, w, h).data;

  const out = ctxRgb.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    const a = maskData[idx] / 255;
    if (a <= 0.02) {
      out.data[idx] = 255;
      out.data[idx + 1] = 255;
      out.data[idx + 2] = 255;
      out.data[idx + 3] = 255;
    } else {
      // Un-premultiply from black matte [0,0,0] and composite onto white
      const rTrue = Math.min(255, rgbData[idx] / a);
      const gTrue = Math.min(255, rgbData[idx + 1] / a);
      const bTrue = Math.min(255, rgbData[idx + 2] / a);
      out.data[idx] = Math.round(rTrue * a + 255 * (1 - a));
      out.data[idx + 1] = Math.round(gTrue * a + 255 * (1 - a));
      out.data[idx + 2] = Math.round(bTrue * a + 255 * (1 - a));
      out.data[idx + 3] = 255;
    }
  }

  ctxRgb.putImageData(out, 0, 0);
  cachedPmacHeader = cRgb.toDataURL('image/png');
  return cachedPmacHeader;
}

export async function getBpaFooterDataUrl(): Promise<string> {
  if (cachedBpaFooter) return cachedBpaFooter;
  const img = await loadImage('/assets/branding/bpa-footer.png');
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  cachedBpaFooter = canvas.toDataURL('image/png');
  return cachedBpaFooter;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isoDateToBrAndWeekday(isoDate: string): { dataStr: string; diaSemana: string } {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return { dataStr: isoDate, diaSemana: '' };
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const d = new Date(year, month - 1, day);
  const weekdays = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado',
  ];
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return {
    dataStr: `${dd}/${mm}/${year}`,
    diaSemana: weekdays[d.getDay()] || '',
  };
}

export function brDateToIso(brDate: string): string {
  const match = brDate.match(/^(\d{2})\/(\d{2})\/(\d{2,4})/);
  if (!match) return '';
  const dd = match[1];
  const mm = match[2];
  const yyyy = match[3].length === 2 ? `20${match[3]}` : match[3];
  return `${yyyy}-${mm}-${dd}`;
}
