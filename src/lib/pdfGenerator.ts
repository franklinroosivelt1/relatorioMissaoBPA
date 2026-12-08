import { jsPDF } from 'jspdf';
import { PDFDocument } from 'pdf-lib';
import { getBpaFooterDataUrl, getCleanPmacHeaderDataUrl } from './imageUtils';
import { getAttachmentBinary, getPhotoBinary } from './mediaDb';
import type { MissionDay, MissionReport } from '../types/report';

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 10;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 190mm
const CONTENT_TOP = 33;
const CONTENT_BOTTOM = 272;
const HEADER_IMG_W = 38;
const HEADER_IMG_H = 24.6;
const FOOTER_IMG_W = 210;
const FOOTER_IMG_H = 18.86;

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getImageFormat(dataUrl: string): 'JPEG' | 'PNG' {
  return dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
}

export async function generateMissionReportPdf(
  report: MissionReport,
  days: MissionDay[]
): Promise<{ blob: Blob; fileName: string }> {
  const [headerImg, footerImg] = await Promise.all([
    getCleanPmacHeaderDataUrl(),
    getBpaFooterDataUrl(),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const drawPageChrome = () => {
    doc.addImage(headerImg, 'PNG', (PAGE_W - HEADER_IMG_W) / 2, 5.5, HEADER_IMG_W, HEADER_IMG_H);
    doc.addImage(footerImg, 'PNG', 0, PAGE_H - FOOTER_IMG_H, FOOTER_IMG_W, FOOTER_IMG_H);
  };

  drawPageChrome();

  let y = CONTENT_TOP;
  let boxedFrameActive = false;
  let boxedFrameTop = CONTENT_TOP;

  const closeBoxedFrameSegment = (bottomY: number) => {
    if (!boxedFrameActive) return;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.25);
    doc.rect(MARGIN_X, boxedFrameTop, CONTENT_W, bottomY - boxedFrameTop);
  };

  const addNewPage = () => {
    if (boxedFrameActive) {
      closeBoxedFrameSegment(CONTENT_BOTTOM);
    }
    doc.addPage();
    drawPageChrome();
    y = CONTENT_TOP;
    if (boxedFrameActive) {
      boxedFrameTop = CONTENT_TOP;
    }
  };

  const ensureSpace = (neededH: number) => {
    if (y + neededH > CONTENT_BOTTOM) {
      addNewPage();
    }
  };

  const drawGraySectionHeader = (title: string, x = MARGIN_X, w = CONTENT_W, h = 6.5) => {
    ensureSpace(h + 4);
    doc.setFillColor(217, 217, 217);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.25);
    doc.rect(x, y, w, h, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(0, 0, 0);
    doc.text(title, x + w / 2, y + 4.5, { align: 'center' });
    y += h;
  };

  const drawTwoColRow = (
    leftText: string,
    rightText: string,
    leftW = 46,
    options?: { leftBold?: boolean; leftCenter?: boolean; fontSize?: number; padY?: number }
  ) => {
    const fontSize = options?.fontSize ?? 9.5;
    const padY = options?.padY ?? 2;
    const lineH = fontSize * 0.43;
    const rightW = CONTENT_W - leftW;

    doc.setFont('helvetica', options?.leftBold === false ? 'normal' : 'bold');
    doc.setFontSize(fontSize);
    const leftLines = doc.splitTextToSize(leftText || ' ', leftW - 4) as string[];

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    const rightLines = doc.splitTextToSize(rightText || ' ', rightW - 4) as string[];

    const rowH = Math.max(leftLines.length, rightLines.length) * lineH + padY * 2;
    ensureSpace(rowH);

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.25);
    doc.rect(MARGIN_X, y, leftW, rowH);
    doc.rect(MARGIN_X + leftW, y, rightW, rowH);

    doc.setFont('helvetica', options?.leftBold === false ? 'normal' : 'bold');
    doc.setFontSize(fontSize);
    doc.setTextColor(0, 0, 0);
    if (options?.leftCenter) {
      const startY = y + rowH / 2 - ((leftLines.length - 1) * lineH) / 2 + 1.2;
      doc.text(leftLines, MARGIN_X + leftW / 2, startY, { align: 'center' });
    } else {
      doc.text(leftLines, MARGIN_X + 2, y + padY + lineH - 0.6);
    }

    doc.setFont('helvetica', 'normal');
    doc.text(rightLines, MARGIN_X + leftW + 2, y + padY + lineH - 0.6);

    y += rowH;
  };

  const writeParagraphs = (
    text: string,
    opts?: { indentMm?: number; fontSize?: number; boldPrefix?: string; padX?: number; gapAfter?: number }
  ) => {
    const fontSize = opts?.fontSize ?? 10;
    const lineH = 4.6;
    const padX = opts?.padX ?? 4;
    const maxW = CONTENT_W - padX * 2;
    const paragraphs = (text || '').split('\n');

    doc.setFontSize(fontSize);
    doc.setTextColor(0, 0, 0);

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const para = paragraphs[pIdx].trimEnd();
      if (!para) {
        y += 2;
        continue;
      }

      const fullText = pIdx === 0 && opts?.boldPrefix ? `${opts.boldPrefix} ${para}` : para;
      const prefix = opts?.indentMm ? '      ' : '';
      const lines = doc.splitTextToSize(prefix + fullText, maxW) as string[];

      for (let lIdx = 0; lIdx < lines.length; lIdx++) {
        ensureSpace(lineH);
        const line = lines[lIdx];
        if (pIdx === 0 && lIdx === 0 && opts?.boldPrefix && line.includes(opts.boldPrefix)) {
          const bp = opts.boldPrefix;
          const lead = line.slice(0, line.indexOf(bp));
          const rest = line.slice(line.indexOf(bp) + bp.length);
          let curX = MARGIN_X + padX;
          if (lead) {
            doc.setFont('helvetica', 'normal');
            doc.text(lead, curX, y + 3.5);
            curX += doc.getTextWidth(lead);
          }
          doc.setFont('helvetica', 'bold');
          doc.text(bp, curX, y + 3.5);
          curX += doc.getTextWidth(bp);
          doc.setFont('helvetica', 'normal');
          doc.text(rest, curX, y + 3.5);
        } else {
          doc.setFont('helvetica', 'normal');
          doc.text(line, MARGIN_X + padX, y + 3.5);
        }
        y += lineH;
      }
      y += 1.2;
    }

    if (opts?.gapAfter) y += opts.gapAfter;
  };

  // --- TITLE ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(0, 0, 0);
  const titleLines = doc.splitTextToSize(report.title.toUpperCase(), CONTENT_W) as string[];
  doc.text(titleLines, PAGE_W / 2, y + 2, { align: 'center' });
  y += titleLines.length * 5.2 + 3;

  // --- SECTION 1: DADOS ---
  drawGraySectionHeader('1 - Dados');
  drawTwoColRow('Data', report.dados.data);
  drawTwoColRow('Origem/ Cronograma', report.dados.origemCronograma);
  drawTwoColRow('Local', report.dados.local);
  drawTwoColRow('Tipos de ilícitos', report.dados.tiposIlicitos);
  drawTwoColRow('Locais dos ilícitos', report.dados.locaisIlicitos);
  drawTwoColRow('Principais\nProvidências', report.dados.principaisProvidencias);

  y += 4;

  // --- SECTION 2: DADOS DA OPM PARTICIPANTE ---
  drawGraySectionHeader('2 – Dados da OPM Participante');
  const drawInlineCell = (x: number, w: number, label: string, val: string, h: number) => {
    doc.rect(x, y, w, h);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(label, x + 2, y + 4.3);
    const labelW = doc.getTextWidth(label + ' ');
    doc.setFont('helvetica', 'normal');
    const restLines = doc.splitTextToSize(val || '', w - labelW - 4) as string[];
    doc.text(restLines, x + 2 + labelW, y + 4.3);
  };

  // Row 1: Nome
  ensureSpace(6.5);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.25);
  drawInlineCell(MARGIN_X, CONTENT_W, 'Nome:', report.opm.nome, 6.5);
  y += 6.5;

  // Row 2: Endereço + Município
  doc.setFontSize(9.5);
  const endLines = doc.splitTextToSize(`Endereço: ${report.opm.endereco}`, 91) as string[];
  const row2H = Math.max(6.5, endLines.length * 4.3 + 2.5);
  ensureSpace(row2H);
  doc.rect(MARGIN_X, y, 95, row2H);
  doc.setFont('helvetica', 'bold');
  doc.text('Endereço:', MARGIN_X + 2, y + 4.3);
  const endLabelW = doc.getTextWidth('Endereço: ');
  doc.setFont('helvetica', 'normal');
  const endWrap = doc.splitTextToSize(report.opm.endereco, 91 - endLabelW) as string[];
  doc.text(endWrap, MARGIN_X + 2 + endLabelW, y + 4.3);
  drawInlineCell(MARGIN_X + 95, 95, 'Município:', report.opm.municipio, row2H);
  y += row2H;

  // Row 3: Referência + CNPJ
  ensureSpace(6.5);
  drawInlineCell(MARGIN_X, 95, 'Referência:', report.opm.referencia, 6.5);
  drawInlineCell(MARGIN_X + 95, 95, 'CNPJ/ CPF:', report.opm.cnpjCpf, 6.5);
  y += 6.5;

  // Row 4: Telefone
  ensureSpace(6.5);
  drawInlineCell(MARGIN_X, CONTENT_W, 'Telefone:', report.opm.telefone, 6.5);
  y += 6.5 + 4;

  // --- SECTION 3 + CAPÍTULO I + SECTION 4 (CONTINUOUS BORDERED FRAME) ---
  ensureSpace(35);
  boxedFrameTop = y;
  boxedFrameActive = true;

  drawGraySectionHeader('3– Histórico');
  y += 2;
  writeParagraphs(report.historico.introducao, { indentMm: 6, gapAfter: 2 });

  ensureSpace(8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Objetivo geral da operação:', MARGIN_X + 12, y + 3.5);
  y += 6;
  writeParagraphs(report.historico.objetivoGeral, { indentMm: 6, gapAfter: 2 });

  ensureSpace(8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Objetivos específicos da operação:', MARGIN_X + 12, y + 3.5);
  y += 6;
  writeParagraphs(report.historico.objetivosEspecificos, { indentMm: 6, gapAfter: 2 });

  ensureSpace(7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('As equipes estavam compostas por:', MARGIN_X + 8, y + 3.5);
  y += 5.5;
  writeParagraphs(report.historico.composicaoEquipes, { indentMm: 6, gapAfter: 2 });

  if (report.historico.obs1.trim()) {
    writeParagraphs(report.historico.obs1, { indentMm: 6, boldPrefix: 'Obs.1:', gapAfter: 1.5 });
  }
  if (report.historico.obs2.trim()) {
    writeParagraphs(report.historico.obs2, { indentMm: 6, boldPrefix: 'Obs.2:', gapAfter: 4 });
  }

  // Capítulo I / CRONOGRAMA DA MISSÃO
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  const capText = 'Capítulo I';
  doc.text(capText, PAGE_W / 2, y + 4, { align: 'center' });
  const capW = doc.getTextWidth(capText);
  doc.setLineWidth(0.3);
  doc.line(PAGE_W / 2 - capW / 2, y + 4.8, PAGE_W / 2 + capW / 2, y + 4.8);
  y += 8;

  doc.setFontSize(10.5);
  const cronText = 'CRONOGRAMA DA MISSÃO';
  doc.text(cronText, PAGE_W / 2, y + 3.5, { align: 'center' });
  const cronW = doc.getTextWidth(cronText);
  doc.line(PAGE_W / 2 - cronW / 2, y + 4.3, PAGE_W / 2 + cronW / 2, y + 4.3);
  y += 8;

  // Daily Logs + Auto-resized Photos
  let globalPhotoIndex = 1;

  for (const day of days) {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text(`Dia: ${day.dataStr} (${day.diaSemana})`, MARGIN_X + 4, y + 3.5);
    y += 6.5;

    if (day.acoesDesenvolvidas.trim()) {
      writeParagraphs(day.acoesDesenvolvidas, { indentMm: 6, gapAfter: 3 });
    }

    if (day.photosMeta.length > 0) {
      // Load photo binaries for this day
      const loadedPhotos: { dataUrl: string; width: number; height: number; caption: string }[] = [];
      for (const pm of day.photosMeta) {
        const bin = await getPhotoBinary(pm.id);
        if (bin?.dataUrl) {
          loadedPhotos.push({
            dataUrl: bin.dataUrl,
            width: bin.width || pm.width || 800,
            height: bin.height || pm.height || 600,
            caption: pm.caption?.trim() || '',
          });
        }
      }

      // Render photos in clean 2-column rows (or 1-column centered if single photo)
      let idx = 0;
      while (idx < loadedPhotos.length) {
        const remainingInDay = loadedPhotos.length - idx;
        const perRow = remainingInDay === 1 && idx === 0 ? 1 : remainingInDay >= 2 ? 2 : 1;
        const rowPhotos = loadedPhotos.slice(idx, idx + perRow);
        idx += perRow;

        const padX = 8;
        const gapX = 4;
        const availW = CONTENT_W - padX * 2;
        const cellW = perRow === 1 ? Math.min(115, availW) : (availW - gapX) / 2;

        // Compute target height for each photo preserving aspect ratio, capped at 72mm (or 85mm for single)
        const maxPhotoH = perRow === 1 ? 82 : 64;
        const dims = rowPhotos.map((p) => {
          const ratio = p.width / Math.max(1, p.height);
          let w = cellW;
          let h = w / ratio;
          if (h > maxPhotoH) {
            h = maxPhotoH;
            w = h * ratio;
          }
          return { w, h };
        });

        const rowImgH = Math.max(...dims.map((d) => d.h));
        // Reserve space for images + captions
        const rowCaptions = rowPhotos.map((p) => {
          const num = String(globalPhotoIndex++).padStart(2, '0');
          return p.caption ? `Foto ${num}: ${p.caption}` : `Foto ${num}`;
        });

        doc.setFont('helvetica', 'bolditalic');
        doc.setFontSize(8.5);
        const captionLineCounts = rowCaptions.map((c) => {
          const lines = doc.splitTextToSize(c, cellW) as string[];
          return lines.length;
        });
        const maxCaptionH = Math.max(...captionLineCounts) * 3.8 + 4;

        ensureSpace(rowImgH + maxCaptionH + 4);

        const startX = perRow === 1 ? MARGIN_X + (CONTENT_W - cellW) / 2 : MARGIN_X + padX;
        for (let c = 0; c < rowPhotos.length; c++) {
          const p = rowPhotos[c];
          const d = dims[c];
          const cellX = startX + c * (cellW + gapX);
          const imgX = cellX + (cellW - d.w) / 2;
          const imgY = y + (rowImgH - d.h) / 2;

          doc.addImage(p.dataUrl, getImageFormat(p.dataUrl), imgX, imgY, d.w, d.h);

          // Red bold italic caption beneath photo
          doc.setFont('helvetica', 'bolditalic');
          doc.setFontSize(8.5);
          doc.setTextColor(192, 0, 0);
          const capLines = doc.splitTextToSize(rowCaptions[c], cellW) as string[];
          doc.text(capLines, cellX + cellW / 2, y + rowImgH + 4, { align: 'center' });
        }

        doc.setTextColor(0, 0, 0);
        y += rowImgH + maxCaptionH + 3;
      }
    }
  }

  // --- SECTION 4: AÇÕES DESENVOLVIDAS ---
  y += 2;
  drawGraySectionHeader('4 – Ações Desenvolvidas');
  y += 2;
  writeParagraphs(report.historico.acoesDesenvolvidas, { indentMm: 6, gapAfter: 3 });

  // Close continuous frame for Sections 3 + Capítulo I + 4
  closeBoxedFrameSegment(y);
  boxedFrameActive = false;

  y += 5;

  // --- SECTION 5: CONSIDERAÇÕES FINAIS ---
  const consLines = doc.splitTextToSize(report.consideracoesFinais || '', CONTENT_W - 8) as string[];
  const consBoxH = Math.max(18, consLines.length * 4.6 + 6);
  ensureSpace(6.5 + consBoxH + 4);
  drawGraySectionHeader('5 - Considerações Finais');
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.25);
  const consStartY = y;
  y += 2;
  writeParagraphs(report.consideracoesFinais, { padX: 4, gapAfter: 2 });
  doc.rect(MARGIN_X, consStartY, CONTENT_W, y - consStartY);

  y += 5;

  // --- SECTION 6: RESUMO DA OPERAÇÃO ---
  const resumoRows = [
    `Abordagens: ${report.resumoOperacao.abordagens}`,
    `Visitas Comunitárias: ${report.resumoOperacao.visitasComunitarias}`,
    `Autos de infração: ${report.resumoOperacao.autosInfracao}`,
    `Autos de infração em Reais: ${report.resumoOperacao.autosInfracaoReais}`,
    `Embargos: ${report.resumoOperacao.embargos}`,
    `Área embargada (ha): ${report.resumoOperacao.areaEmbargada}`,
    `Notificações: ${report.resumoOperacao.notificacoes}`,
    `Termos de apreensão: ${report.resumoOperacao.termosApreensao}`,
    `Vistorias: ${report.resumoOperacao.vistorias}`,
    `TCOs: ${report.resumoOperacao.tcos}`,
    `B.Os: ${report.resumoOperacao.bos}`,
  ];
  const resumoBoxH = resumoRows.length * 4.7 + 4;
  ensureSpace(6.5 + resumoBoxH + 4);
  drawGraySectionHeader('6- Resumo da Operação');
  const resStartY = y;
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  let ry = y + 4.5;
  for (const row of resumoRows) {
    const colonIdx = row.indexOf(':');
    const label = row.slice(0, colonIdx + 1);
    const val = row.slice(colonIdx + 1);
    doc.setFont('helvetica', 'bold');
    doc.text(label, MARGIN_X + 3, ry);
    const lw = doc.getTextWidth(label);
    doc.setFont('helvetica', 'normal');
    doc.text(val, MARGIN_X + 3 + lw, ry);
    ry += 4.7;
  }
  y = ry - 1;
  doc.rect(MARGIN_X, resStartY, CONTENT_W, y - resStartY);

  y += 5;

  // --- SECTION 7: EQUIPAMENTOS UTILIZADOS NA OPERAÇÃO ---
  drawGraySectionHeader('7 - Equipamentos utilizados na operação');
  drawTwoColRow('BPA', report.equipamentos.listaEquipamentos, 38, { leftCenter: true });

  const diarioLines = days
    .filter((d) => d.veiculoHi || d.veiculoHf)
    .map((d) => `${d.dataStr} – HI: ${d.veiculoHi || '--'} HF: ${d.veiculoHf || '--'}`);
  const diarioBody = [
    report.equipamentos.veiculoPlaca,
    '',
    ...(diarioLines.length > 0 ? diarioLines : ['Sem registros de hodômetro informados.']),
  ].join('\n');
  drawTwoColRow('BPA Diário de\nBordo da\nOperação', diarioBody, 38, { leftCenter: true });

  y += 5;

  // --- SECTION 8: EQUIPE ---
  drawGraySectionHeader('8- Equipe');
  for (const eq of report.equipes) {
    drawTwoColRow(eq.orgao, eq.integrantes, 38, { leftCenter: true });
  }

  y += 5;

  // --- SECTION 9: ANEXOS ---
  drawGraySectionHeader('9– Anexos');
  const anexosSummary =
    report.anexosMeta.length === 0
      ? 'S/A'
      : report.anexosMeta
          .map((a, i) => `Anexo ${String(i + 1).padStart(2, '0')}: ${a.title?.trim() || a.name}`)
          .join('\n');
  doc.setFont('helvetica', report.anexosMeta.length === 0 ? 'bold' : 'normal');
  doc.setFontSize(10);
  const anxLines = doc.splitTextToSize(anexosSummary, CONTENT_W - 8) as string[];
  const anxH = Math.max(8, anxLines.length * 4.8 + 4);
  ensureSpace(anxH + 22);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.25);
  doc.rect(MARGIN_X, y, CONTENT_W, anxH);
  if (report.anexosMeta.length === 0) {
    doc.text('S/A', PAGE_W / 2, y + 5.2, { align: 'center' });
  } else {
    doc.text(anxLines, MARGIN_X + 4, y + 5);
  }
  y += anxH;

  // --- SIGNATURE BLOCK ---
  ensureSpace(26);
  y += 18;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.line(52, y, 158, y);
  y += 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(report.equipamentos.comandanteNome || '', PAGE_W / 2, y, { align: 'center' });
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.text(report.equipamentos.comandanteFuncao || 'Comandante da Guarnição', PAGE_W / 2, y, {
    align: 'center',
  });

  // --- APPEND IMAGE ATTACHMENTS IN jsPDF ---
  const pdfAttachmentsToMerge: { name: string; bytes: Uint8Array }[] = [];

  for (let i = 0; i < report.anexosMeta.length; i++) {
    const meta = report.anexosMeta[i];
    const bin = await getAttachmentBinary(meta.id);
    if (!bin) continue;

    if (meta.mimeType.startsWith('image/')) {
      doc.addPage();
      drawPageChrome();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(0, 0, 0);
      const anexoDisplayTitle = meta.title?.trim() || meta.name;
      const headingText = `ANEXO ${String(i + 1).padStart(2, '0')} — ${anexoDisplayTitle}`;
      const headingLines = doc.splitTextToSize(headingText, CONTENT_W) as string[];
      doc.text(headingLines, PAGE_W / 2, CONTENT_TOP + 2, {
        align: 'center',
      });
      const headingOffset = headingLines.length * 5 + 3;

      const dataUrl = `data:${meta.mimeType};base64,${bin.dataBase64}`;
      try {
        const img = new Image();
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej(new Error('Falha ao carregar imagem anexa'));
          img.src = dataUrl;
        });
        const maxW = CONTENT_W;
        const maxH = CONTENT_BOTTOM - (CONTENT_TOP + headingOffset);
        const ratio = img.width / Math.max(1, img.height);
        let drawW = maxW;
        let drawH = drawW / ratio;
        if (drawH > maxH) {
          drawH = maxH;
          drawW = drawH * ratio;
        }
        const drawX = MARGIN_X + (CONTENT_W - drawW) / 2;
        const drawY = CONTENT_TOP + headingOffset;
        doc.addImage(dataUrl, getImageFormat(dataUrl), drawX, drawY, drawW, drawH);
      } catch {
        doc.setFont('helvetica', 'normal');
        doc.text('Não foi possível renderizar esta imagem.', PAGE_W / 2, CONTENT_TOP + 20, {
          align: 'center',
        });
      }
    } else if (meta.mimeType === 'application/pdf' || meta.name.toLowerCase().endsWith('.pdf')) {
      pdfAttachmentsToMerge.push({
        name: meta.name,
        bytes: base64ToUint8Array(bin.dataBase64),
      });
    }
  }

  // Build final PDF bytes (merge attached PDFs at the end using pdf-lib if any)
  const mainPdfArrayBuffer = doc.output('arraybuffer');
  let finalBytes: Uint8Array;

  if (pdfAttachmentsToMerge.length > 0) {
    const mergedPdf = await PDFDocument.load(mainPdfArrayBuffer);
    for (const att of pdfAttachmentsToMerge) {
      try {
        const attDoc = await PDFDocument.load(att.bytes);
        const pages = await mergedPdf.copyPages(attDoc, attDoc.getPageIndices());
        for (const page of pages) {
          mergedPdf.addPage(page);
        }
      } catch (err) {
        console.warn(`Não foi possível mesclar PDF anexo ${att.name}:`, err);
      }
    }
    finalBytes = await mergedPdf.save();
  } else {
    finalBytes = new Uint8Array(mainPdfArrayBuffer);
  }

  const blob = new Blob([finalBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const slug = report.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  const fileName = `${slug || 'relatorio_operacao_bpa'}.pdf`;

  return { blob, fileName };
}
