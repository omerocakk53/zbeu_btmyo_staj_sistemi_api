import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { AppError } from '../utils/AppError.js';
import { PDF_FORM_FIELDS, PDF_LAYOUTS_BY_CODE, ACROFORM_KEY_ALIASES } from '../utils/pdfFillLayouts.js';

const FONT_PATH = path.resolve(process.cwd(), 'src/assets/fonts/DejaVuSans.ttf');
const FONT_BYTES = fs.existsSync(FONT_PATH) ? fs.readFileSync(FONT_PATH) : null;

export function formatDateTR(value) {
  if (!value) return '';
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(value);
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function buildDigitalValues(app, overrides = {}) {
  const student = app.userId || {};
  const companyEmail = app.companyEmail || '';
  const companyPhone = app.companyPhone || '';
  const companyContact = [companyPhone, companyEmail].filter(Boolean).join(' / ');
  const repName = app.supervisorName || app.companyRepName || '';
  const repTitle = app.supervisorTitle || app.companyRepTitle || '';
  const repEmail = app.supervisorEmail || app.companyRepEmail || '';

  const academicYear = app.periodId?.academicYear
    || (app.startDate ? `${String(app.startDate).slice(0, 4)}-${Number(String(app.startDate).slice(0, 4)) + 1}` : '');

  const values = {
    studentFullName: student.fullName || '',
    tcNo: student.tcNo || '',
    studentNo: student.studentNo || '',
    phone: student.phone || '',
    academicYear,
    email: student.email || '',
    fatherMother: [student.fatherName, student.motherName].filter(Boolean).join(' / '),
    birthPlaceDate: [student.birthPlace, student.birthDate].filter(Boolean).join(' '),
    companyName: app.companyName || '',
    companyAddress: app.companyAddress || '',
    companySector: app.companySector || '',
    companyPhoneEmail: companyContact,
    supervisorFullName: repName,
    supervisorTitle: repTitle,
    supervisorEmail: repEmail,
    startDate: formatDateTR(app.startDate),
    endDate: formatDateTR(app.endDate),
    docDate: formatDateTR(new Date().toISOString().slice(0, 10)),
    advisorName: app.advisorId?.fullName || '',
    program: student.program || (student.programCode ? `${student.programCode} - ${student.program}` : ''),
  };

  values.letterExtra = [
    values.tcNo ? `T.C. Kimlik No: ${values.tcNo}` : '',
    values.startDate && values.endDate ? `Staj Tarihleri: ${values.startDate} - ${values.endDate}` : '',
  ].filter(Boolean).join('    ');

  // ogrencinin dijital ortamda ekleyip duzelttigi alanlar varsa onlar gecerli olur
  for (const field of PDF_FORM_FIELDS) {
    const v = overrides?.[field.key];
    if (typeof v === 'string') values[field.key] = v.slice(0, field.max);
  }

  return values;
}

export function describeDigitalFields(values) {
  return PDF_FORM_FIELDS.map((f) => ({ ...f, value: values[f.key] || '' }));
}

function findLayout(code, buffer, originalName) {
  const candidates = PDF_LAYOUTS_BY_CODE[code] || [];
  if (!candidates.length) return null;
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');
  const name = (originalName || '').toLowerCase();
  return candidates.find((l) => l.sha256 === hash || (l.nameHint && name.includes(l.nameHint))) || null;
}

export function isPdfFillable(code, buffer, originalName) {
  if (!buffer || buffer.length < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return { fillable: false, reason: 'Sablon PDF degil' };
  }
  if (findLayout(code, buffer, originalName)) return { fillable: true, mode: 'layout' };
  if (buffer.toString('latin1').includes('/AcroForm')) return { fillable: true, mode: 'acroform' };
  return { fillable: false, reason: 'Bu PDF sablonu dijital doldurma icin tanimli degil' };
}

function fitText(font, text, size, maxWidth) {
  let s = Math.min(size, 10);
  let t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t) return { text: '', size: s };
  while (s > 4.25 && font.widthOfTextAtSize(t, s) > maxWidth) s -= 0.25;
  if (font.widthOfTextAtSize(t, s) <= maxWidth) return { text: t, size: s };
  while (t.length > 1 && font.widthOfTextAtSize(`${t}…`, s) > maxWidth) t = t.slice(0, -1);
  return { text: `${t}…`, size: s };
}

function drawAtTopLeft(page, { x, y, size, maxWidth, text }, font, pageHeight) {
  const fitted = fitText(font, text, size, maxWidth);
  if (!fitted.text) return;
  // y: satirin ust kenari, baseline = y + 8.8 (tablo satir yuksekligi ~11.5pt)
  const baselineFromTop = y + Math.max(8.4, fitted.size + 1.2);
  page.drawText(fitted.text, {
    x,
    y: pageHeight - baselineFromTop,
    size: fitted.size,
    font,
    color: rgb(0.05, 0.13, 0.22),
  });
}

function drawOfficialContract(pdfDoc, layout, values, font) {
  const page1 = pdfDoc.getPage(0);
  const h1 = page1.getHeight();

  // Sablonun sabit eski tarihlerini temizle, gercek staj tarihlerini yaz
  const daysRowTop = Number(values.daysPerWeek) === 6 ? 471.8 : 459.8;
  const blankRowTop = Number(values.daysPerWeek) === 6 ? 459.8 : 471.8;
  for (const rowTop of [459.8, 471.8]) {
    page1.drawRectangle({
      x: 176.8,
      y: h1 - (rowTop + 11.3),
      width: 167.0,
      height: 11.3,
      color: rgb(1, 1, 1),
    });
  }
  drawAtTopLeft(page1, { x: 180, y: daysRowTop, size: 8, maxWidth: 78, text: values.startDate }, font, h1);
  drawAtTopLeft(page1, { x: 264, y: daysRowTop, size: 8, maxWidth: 78, text: values.endDate }, font, h1);
  void blankRowTop;

  for (const item of layout.pages) {
    const page = pdfDoc.getPage(item.page || 0);
    const h = page.getHeight();
    drawAtTopLeft(page, { ...item, text: values[item.field] || '' }, font, h);
  }
}

function tryAcroForm(pdfDoc, values, font) {
  let form;
  try {
    form = pdfDoc.getForm();
  } catch {
    return false;
  }
  const canonical = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  let filled = 0;
  for (const field of form.getFields()) {
    const key = ACROFORM_KEY_ALIASES[canonical(field.getName())] || canonical(field.getName());
    if (!Object.prototype.hasOwnProperty.call(values, key)) continue;
    const value = String(values[key] || '');
    if (!value) continue;
    if (field.constructor?.name === 'PDFField' && typeof field.setText === 'function') {
      try {
        field.setText(value);
        if (typeof field.updateFieldAppearances === 'function') field.updateFieldAppearances(font);
        filled += 1;
      } catch {
        // uyumsuz alan, atla
      }
    }
  }
  return filled > 0;
}

export async function fillPdfTemplate({ code, buffer, originalName, values, daysPerWeek }) {
  if (!FONT_BYTES) throw new AppError('PDF font dosyasi bulunamadi', 500, 'FONT_MISSING');
  let pdfDoc;
  try {
    pdfDoc = await PDFDocument.load(buffer);
  } catch {
    throw new AppError('Sablon PDF okunamadi', 400, 'INVALID_PDF');
  }
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(FONT_BYTES, { subset: true });

  const acroFilled = tryAcroForm(pdfDoc, values, font);
  if (acroFilled) return Buffer.from(await pdfDoc.save());

  const layout = findLayout(code, buffer, originalName);
  if (!layout) {
    throw new AppError('Bu PDF sablonu dijital doldurma icin tanimli degil', 400, 'PDF_FILL_UNSUPPORTED');
  }
  if (layout === PDF_LAYOUTS_BY_CODE.staj_basvuru_formu[0] && pdfDoc.getPageCount() < 4) {
    throw new AppError('Sablon PDF beklenen sayfa sayisinda degil', 400, 'PDF_LAYOUT_MISMATCH');
  }
  drawOfficialContract(pdfDoc, layout, { ...values, daysPerWeek }, font);
  return Buffer.from(await pdfDoc.save());
}
