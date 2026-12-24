import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { ApplicationDocument } from '../models/ApplicationDocument.js';
import { DocumentTemplate } from '../models/DocumentTemplate.js';
import { Application } from '../models/Application.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';
import { DOCUMENT_STEPS, DOCUMENT_STEP_MAP, DOCUMENT_STATUS, FINAL_DECISION } from '../utils/documentFlow.js';
import { APPLICATION_STATUS } from '../utils/constants.js';
import { createNotification } from './notifications.service.js';
import { sendEmail } from './email.service.js';
import { resolveTemplateFilePath } from './documentTemplates.service.js';
import { buildDigitalValues, describeDigitalFields, isPdfFillable, fillPdfTemplate } from './pdfFill.service.js';
import { PDF_FORM_FIELD_KEYS, PDF_FORM_FIELDS } from '../utils/pdfFillLayouts.js';

function newestFirst(a, b) {
  return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
}

// ---- Yetki ----
async function assertCanAccessApplication(applicationId, requester, { allowSgk = true } = {}) {
  const app = await Application.findById(applicationId)
    .populate('userId', 'fullName studentNo tcNo email phone program programCode classYear address city district birthDate birthPlace')
    .populate('advisorId', 'fullName email program programCode')
    .populate('periodId', 'title academicYear startDate endDate');
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');

  if (requester.role === 'admin') return app;

  if (requester.role === 'advisor') {
    const advisor = await User.findById(requester.id).select('programCode');
    if (advisor?.programCode) {
      if (!app.userId?.programCode || app.userId.programCode !== advisor.programCode) {
        throw new AppError('Bu ogrenciye ait belgelere erisim yetkiniz yok', 403, 'FORBIDDEN');
      }
    }
    return app;
  }

  if (requester.role === 'universitesgksorumlusu') {
    if (!allowSgk) throw new AppError('Erisim yetkiniz yok', 403, 'FORBIDDEN');
    return app;
  }

  if (requester.role === 'student') {
    if (app.userId?._id?.toString() !== requester.id) {
      throw new AppError('Bu belgelere erisim yetkiniz yok', 403, 'FORBIDDEN');
    }
    return app;
  }

  throw new AppError('Erisim yetkiniz yok', 403, 'FORBIDDEN');
}

// ---- Kayitlari olustur/bakimini yap ----
export async function ensureDocuments(applicationId) {
  const existing = await ApplicationDocument.find({ applicationId });
  const byCode = Object.fromEntries(existing.map((d) => [d.code, d]));
  const activeTemplates = await DocumentTemplate.find({ isActive: true });
  const byTemplateCode = Object.fromEntries(activeTemplates.map((t) => [t.code, t]));

  for (const step of DOCUMENT_STEPS) {
    const tpl = byTemplateCode[step.code];
    const doc = byCode[step.code];
    if (!doc) {
      await ApplicationDocument.create({
        applicationId,
        code: step.code,
        step: step.step,
        title: step.title,
        filler: step.filler,
        approver: step.approver,
        required: step.required,
        templateId: tpl?._id,
        templateFileName: tpl?.fileName || '',
        templateOriginalName: tpl?.originalName || '',
      });
    } else if (tpl && (!doc.templateId || String(doc.templateId) !== String(tpl._id))) {
      // Sablon admin tarafindan guncellendiyse son surumu yansit
      doc.templateId = tpl._id;
      doc.templateFileName = tpl.fileName;
      doc.templateOriginalName = tpl.originalName;
      await doc.save();
    }
  }

  const all = await ApplicationDocument.find({ applicationId }).sort({ step: 1 });
  return all;
}

function computeFlowState(docs) {
  // Bir adim, onceki tum zorunlu adimlar onaylanmadan acilmaz.
  let previousApproved = true;
  const state = [];
  let nextCode = null;

  for (const step of DOCUMENT_STEPS) {
    const doc = docs.find((d) => d.code === step.code);
    const unlocked = previousApproved;
    const status = doc?.status || DOCUMENT_STATUS.PENDING;
    const isDone = status === DOCUMENT_STATUS.APPROVED;

    state.push({
      ...step,
      unlocked,
      documentId: doc?._id,
      status,
      templateId: doc?.templateId || null,
      templateOriginalName: doc?.templateOriginalName || '',
      signedFile: Boolean(doc?.signedFile),
      signedOriginalName: doc?.signedOriginalName || '',
      uploadedAt: doc?.uploadedAt || null,
      approvedAt: doc?.approvedAt || null,
      approvedByRole: doc?.approvedByRole || '',
      reviewNote: doc?.reviewNote || '',
      employerEmail: doc?.employerEmail || '',
      employerEmailSentAt: doc?.employerEmailSentAt || null,
      employerReturnedAt: doc?.employerReturnedAt || null,
    });

    if (step.code === 'final_decision') {
      if (isDone) {
        // final decision is terminal
      } else if (!nextCode) {
        nextCode = step.code;
      }
      previousApproved = previousApproved && isDone;
      continue;
    }

    if (step.required) previousApproved = previousApproved && isDone;
    if (!nextCode && !isDone) nextCode = step.code;
  }

  return { steps: state, nextCode };
}

function serializeApp(app) {
  return {
    _id: app._id,
    status: app.status,
    statusNote: app.statusNote,
    startDate: app.startDate,
    endDate: app.endDate,
    workDaysCount: app.workDaysCount,
    companyName: app.companyName,
    companySector: app.companySector,
    companyCity: app.companyCity,
    internshipDepartment: app.internshipDepartment,
    supervisorName: app.supervisorName,
    supervisorEmail: app.supervisorEmail,
    companyRepName: app.companyRepName,
    companyRepEmail: app.companyRepEmail,
    sgkStatus: app.sgkStatus,
    student: app.userId && app.userId.fullName
      ? {
          id: app.userId._id,
          fullName: app.userId.fullName,
          studentNo: app.userId.studentNo,
          program: app.userId.program,
          programCode: app.userId.programCode,
        }
      : undefined,
    advisor: app.advisorId?.fullName ? { id: app.advisorId._id, fullName: app.advisorId.fullName } : undefined,
  };
}

export async function getFlow(applicationId, requester) {
  const app = await assertCanAccessApplication(applicationId, requester);
  const docs = await ensureDocuments(applicationId);
  const { steps, nextCode } = computeFlowState(docs);
  await attachFillability(steps, docs);
  return { application: serializeApp(app), steps, nextCode };
}

async function templateFillInfo(doc) {
  if (!doc?.templateFileName || !String(doc.templateOriginalName || '').toLowerCase().endsWith('.pdf')) {
    return { fillable: false, fillMode: null, fillReason: 'Bu adimda dijital doldurulabilir PDF sablonu yok' };
  }
  try {
    const fullPath = resolveTemplateFilePath({ fileName: doc.templateFileName });
    const check = isPdfFillable(doc.code, fs.readFileSync(fullPath), doc.templateOriginalName);
    return { fillable: check.fillable, fillMode: check.mode || null, fillReason: check.reason || '' };
  } catch {
    return { fillable: false, fillMode: null, fillReason: 'Sablon dosyasi okunamadi' };
  }
}

async function attachFillability(steps, docs) {
  for (const step of steps) {
    const info = await templateFillInfo(docs.find((d) => d.code === step.code));
    step.fillable = info.fillable;
    step.fillMode = info.fillMode;
    step.fillReason = info.fillReason;
  }
  return steps;
}

// ---- Dijital ortam bilgileriyle PDF doldurma ----
export async function getDigitalFormData(applicationId, code, requester) {
  const step = DOCUMENT_STEP_MAP[code];
  if (!step || code === 'final_decision') throw new AppError('Gecersiz belge adimi', 400, 'INVALID_STEP_CODE');
  const app = await assertCanAccessApplication(applicationId, requester);
  const docs = await ensureDocuments(applicationId);
  const doc = docs.find((d) => d.code === code);
  const info = await templateFillInfo(doc);
  const values = buildDigitalValues(app, doc.formData || {});
  return {
    code,
    title: step.title,
    step: step.step,
    ...info,
    fields: describeDigitalFields(values),
    values,
    daysPerWeek: app.daysPerWeek,
  };
}

export async function saveDigitalFormData(applicationId, code, payload, requester) {
  const step = DOCUMENT_STEP_MAP[code];
  if (!step || code === 'final_decision') throw new AppError('Gecersiz belge adimi', 400, 'INVALID_STEP_CODE');
  const app = await assertCanAccessApplication(applicationId, requester);
  if (requester.role !== 'student' || app.userId?._id?.toString() !== requester.id) {
    throw new AppError('Belge bilgilerini sadece basvuru sahibi ogrenci duzenleyebilir', 403, 'FORBIDDEN');
  }
  const docs = await ensureDocuments(applicationId);
  const { steps } = computeFlowState(docs);
  const state = steps.find((s) => s.code === code);
  if (state.status === DOCUMENT_STATUS.APPROVED) throw new AppError('Bu belge zaten onaylanmis', 400, 'ALREADY_APPROVED');
  const blocking = steps.filter((s) => s.step < step.step && s.required).find((s) => s.status !== DOCUMENT_STATUS.APPROVED);
  if (blocking) throw new AppError(`Once "${blocking.title}" adimini tamamlayiniz`, 400, 'STEP_LOCKED');

  const doc = docs.find((d) => d.code === code);
  const fieldMap = Object.fromEntries(PDF_FORM_FIELDS.map((f) => [f.key, f.max]));
  const clean = {};
  for (const key of PDF_FORM_FIELD_KEYS) {
    if (Object.prototype.hasOwnProperty.call(payload, key)) {
      const val = payload[key];
      if (val !== null && val !== undefined) clean[key] = String(val).trim().slice(0, fieldMap[key]);
    }
  }
  doc.formData = { ...(doc.formData || {}), ...clean };
  await doc.save();
  return getDigitalFormData(applicationId, code, requester);
}

export async function generateFilledPdf(applicationId, code, requester) {
  const step = DOCUMENT_STEP_MAP[code];
  if (!step || code === 'final_decision') throw new AppError('Gecersiz belge adimi', 400, 'INVALID_STEP_CODE');
  const app = await assertCanAccessApplication(applicationId, requester);
  const docs = await ensureDocuments(applicationId);
  const doc = docs.find((d) => d.code === code);
  const info = await templateFillInfo(doc);
  if (!info.fillable) throw new AppError(info.fillReason || 'Bu sablon dijital doldurulamaz', 400, 'PDF_FILL_UNSUPPORTED');

  const fullPath = resolveTemplateFilePath({ fileName: doc.templateFileName });
  const buffer = fs.readFileSync(fullPath);
  const values = buildDigitalValues(app, doc.formData || {});
  const filled = await fillPdfTemplate({
    code,
    buffer,
    originalName: doc.templateOriginalName,
    values,
    daysPerWeek: app.daysPerWeek,
  });
  return { buffer: filled, originalName: `doldurulmus-${code}.pdf` };
}

// ---- Imzali PDF yukleme (ogrenci) ----
export async function uploadSignedDocument(applicationId, code, file, requester) {
  const step = DOCUMENT_STEP_MAP[code];
  if (!step) throw new AppError('Gecersiz belge adimi', 400, 'INVALID_STEP_CODE');
  if (!file) throw new AppError('Imzali PDF dosyasi yukleyiniz', 400, 'FILE_REQUIRED');

  const app = await assertCanAccessApplication(applicationId, requester);
  if (requester.role !== 'student' || app.userId?._id?.toString() !== requester.id) {
    throw new AppError('Imzali belgeyi sadece basvuru sahibi ogrenci yukleyebilir', 403, 'FORBIDDEN');
  }
  if (step.filler !== 'student') {
    throw new AppError('Bu adimin belgesi ogrenci tarafindan yuklenmez', 400, 'INVALID_STEP_FILLER');
  }

  const docs = await ensureDocuments(applicationId);
  const { steps } = computeFlowState(docs);
  const state = steps.find((s) => s.code === code);

  if (state.status === DOCUMENT_STATUS.APPROVED) {
    throw new AppError('Bu belge zaten onaylanmis', 400, 'ALREADY_APPROVED');
  }
  const previous = steps.filter((s) => s.step < step.step && s.required);
  const blocking = previous.find((s) => s.status !== DOCUMENT_STATUS.APPROVED);
  if (blocking) {
    throw new AppError(`Once "${blocking.title}" adimini tamamlayiniz`, 400, 'STEP_LOCKED');
  }

  const doc = docs.find((d) => d.code === code);
  doc.signedFile = file.filename;
  doc.signedOriginalName = file.originalname;
  doc.uploadedAt = new Date();
  doc.uploadedBy = requester.id;
  doc.status = DOCUMENT_STATUS.SIGNED_UPLOADED;
  doc.reviewNote = '';
  await doc.save();

  // Ilgili onayciya bildirim
  if (step.approver === 'sgk') {
    const sgkUsers = await User.find({ role: 'universitesgksorumlusu' }).select('_id');
    for (const u of sgkUsers) {
      await createNotification({
        userId: u._id,
        title: 'SGK Belgesi Onay Bekliyor',
        message: `${app.userId?.fullName || 'Ogrenci'} SGK giris belgesini yukledi. Inceleyip onaylayabilirsiniz.`,
        link: '/sgk-sorumlu',
      });
    }
  } else if (app.advisorId) {
    await createNotification({
      userId: app.advisorId._id || app.advisorId,
      title: 'Imzali Belge Onay Bekliyor',
      message: `${app.userId?.fullName || 'Ogrenci'} "${step.title}" belgesini imzali PDF olarak yukledi.`,
      link: '/danisman/belgeler',
    });
  }

  return getFlow(applicationId, requester);
}

// ---- Onaylama (danisman / SGK sorumlusu) ----
export async function approveDocument(applicationId, code, requester, { note = '' } = {}) {
  const step = DOCUMENT_STEP_MAP[code];
  if (!step) throw new AppError('Gecersiz belge adimi', 400, 'INVALID_STEP_CODE');
  if (code === 'final_decision') throw new AppError('Nihai karar icin final-decision ucunu kullanin', 400, 'INVALID_STEP');

  const app = await assertCanAccessApplication(applicationId, requester);

  if (step.approver === 'advisor') {
    if (!['advisor', 'admin'].includes(requester.role)) {
      throw new AppError('Bu belgeyi onaylama yetkiniz yok', 403, 'FORBIDDEN');
    }
  } else if (step.approver === 'sgk') {
    if (!['universitesgksorumlusu', 'admin'].includes(requester.role)) {
      throw new AppError('Bu belgeyi sadece Universite SGK Sorumlusu onaylayabilir', 403, 'FORBIDDEN');
    }
  }

  const docs = await ensureDocuments(applicationId);
  const { steps } = computeFlowState(docs);
  const state = steps.find((s) => s.code === code);
  const doc = docs.find((d) => d.code === code);

  if (!doc.signedFile) {
    throw new AppError('Onaylanacak imzali PDF yuklenmemis', 400, 'NO_SIGNED_FILE');
  }
  if (doc.status === DOCUMENT_STATUS.APPROVED) {
    throw new AppError('Bu belge zaten onaylanmis', 400, 'ALREADY_APPROVED');
  }
  const previous = steps.filter((s) => s.step < step.step && s.required);
  const blocking = previous.find((s) => s.status !== DOCUMENT_STATUS.APPROVED);
  if (blocking) {
    throw new AppError(`Once "${blocking.title}" adimini tamamlayiniz`, 400, 'STEP_LOCKED');
  }
  // sirali onay: sonraki adimlara gecilmis olamaz (guvenlik)
  const signedAhead = steps.find((s) => s.step > step.step && s.signedFile && s.code !== code);
  if (signedAhead && state.status === DOCUMENT_STATUS.PENDING) {
    throw new AppError('Siradaki adimlar icin once bu adimi tamamlayiniz', 400, 'STEP_LOCKED');
  }

  doc.status = DOCUMENT_STATUS.APPROVED;
  doc.approvedAt = new Date();
  doc.approvedBy = requester.id;
  doc.approvedByRole = requester.role;
  doc.reviewNote = note || '';
  await doc.save();

  // Adim yan etkileri
  const warnings = [];

  if (code === 'sgk_giris_belgesi') {
    app.sgkStatus = 'completed';
    app.sgkEntryDate = app.sgkEntryDate || new Date().toISOString().slice(0, 10);
    if ([APPLICATION_STATUS.SUBMITTED, APPLICATION_STATUS.APPROVED_ADVISOR].includes(app.status)) {
      app.status = APPLICATION_STATUS.SGK_APPROVED;
    }
    await app.save();
  }

  if (code === 'staj_defteri') {
    const sent = await triggerEmployerEvaluation(app, requester, { onlyIfNotSent: true });
    if (sent.warning) warnings.push(sent.warning);
  }

  if (app.userId?._id) {
    await createNotification({
      userId: app.userId._id,
      title: 'Belgeniz Onaylandi',
      message: `"${step.title}" belgeniz onaylandi.`,
      link: '/ogrenci/belgeler',
    });
  }

  const flow = await getFlow(applicationId, requester);
  return { ...flow, warnings };
}

export async function requestRevision(applicationId, code, requester, { note = '' } = {}) {
  const step = DOCUMENT_STEP_MAP[code];
  if (!step) throw new AppError('Gecersiz belge adimi', 400, 'INVALID_STEP_CODE');

  const app = await assertCanAccessApplication(applicationId, requester);

  if (step.approver === 'advisor' && !['advisor', 'admin'].includes(requester.role)) {
    throw new AppError('Yetkiniz yok', 403, 'FORBIDDEN');
  }
  if (step.approver === 'sgk' && !['universitesgksorumlusu', 'admin'].includes(requester.role)) {
    throw new AppError('Yetkiniz yok', 403, 'FORBIDDEN');
  }

  const docs = await ensureDocuments(applicationId);
  const doc = docs.find((d) => d.code === code);

  doc.status = DOCUMENT_STATUS.REVISION_REQUESTED;
  doc.reviewNote = note || 'Belge yeniden duzenlenmeli.';
  doc.approvedAt = null;
  doc.approvedBy = null;
  await doc.save();

  if (app.userId?._id) {
    await createNotification({
      userId: app.userId._id,
      title: 'Belgenizde Duzeltme Istendi',
      message: `"${step.title}" belgeniz icin duzeltme istendi: ${doc.reviewNote}`,
      link: '/ogrenci/belgeler',
    });
  }

  return getFlow(applicationId, requester);
}

// ---- Isyeri degerlendirme (e-posta + token) ----
async function triggerEmployerEvaluation(app, requester, { onlyIfNotSent = false } = {}) {
  const docs = await ensureDocuments(app._id);
  const doc = docs.find((d) => d.code === 'isyeri_degerlendirme_formu');
  if (!doc) return { warning: 'Isyeri degerlendirme adimi bulunamadi' };

  if (onlyIfNotSent && doc.employerEmailSentAt) {
    return { sent: false, alreadySent: true, token: doc.employerToken };
  }

  const emailTo = app.supervisorEmail || app.companyRepEmail || '';
  if (!emailTo) {
    return { warning: 'Isyeri sorumlusu e-posta adresi bos oldugu icin degerlendirme formu gonderilemedi. Basvuruda isyeri sorumlusu e-postasini guncelleyin.' };
  }

  if (!doc.employerToken) doc.employerToken = crypto.randomBytes(24).toString('hex');
  doc.employerEmail = emailTo;
  doc.employerEmailSentAt = new Date();
  await doc.save();

  const link = `${env.frontendUrl}/isyeri-degerlendirme/${doc.employerToken}`;
  const subject = `Staj Degerlendirme Formu - ${app.userId?.fullName || 'Ogrenci'}`;
  const text = `Sayin ${app.supervisorName || 'Yetkili'},\n\n${app.userId?.fullName || 'Ogrencimiz'} adli ogrencimizin ${app.companyName} isyerindeki stajini degerlendirmeniz icin asagidaki baglanti uzerinden formu indirip doldurmaniz, imzaladiktan sonra taranmis PDF olarak yuklemeniz rica olunur.\n\n${link}\n\nTesekkurler.`;

  await sendEmail({
    to: emailTo,
    subject,
    text,
    link,
    applicationId: app._id,
    documentCode: 'isyeri_degerlendirme_formu',
  });

  return { sent: true, token: doc.employerToken, email: emailTo };
}

export async function sendEmployerEvaluation(applicationId, requester) {
  const app = await assertCanAccessApplication(applicationId, requester);
  const docs = await ensureDocuments(applicationId);
  const diary = docs.find((d) => d.code === 'staj_defteri');
  if (!diary || diary.status !== DOCUMENT_STATUS.APPROVED) {
    throw new AppError('Isyeri degerlendirme formu sadece staj defteri onaylandiktan sonra gonderilebilir', 400, 'DIARY_NOT_APPROVED');
  }
  const result = await triggerEmployerEvaluation(app, requester, { onlyIfNotSent: false });
  if (result.warning) throw new AppError(result.warning, 400, 'EMPLOYER_EMAIL_MISSING');
  return result;
}

export async function getEmployerEvaluationByToken(token) {
  if (!token) throw new AppError('Gecersiz baglanti', 400, 'INVALID_TOKEN');
  const doc = await ApplicationDocument.findOne({ code: 'isyeri_degerlendirme_formu', employerToken: token })
    .populate({
      path: 'applicationId',
      select: 'userId companyName supervisorName supervisorEmail startDate endDate advisorId',
      populate: { path: 'userId', select: 'fullName studentNo program' },
    });
  if (!doc) throw new AppError('Degerlendirme baglantisi bulunamadi veya gecersiz', 404, 'NOT_FOUND');

  const template = doc.templateId ? await DocumentTemplate.findById(doc.templateId) : null;
  return {
    documentId: doc._id,
    status: doc.status,
    title: doc.title,
    studentName: doc.applicationId?.userId?.fullName || '',
    studentNo: doc.applicationId?.userId?.studentNo || '',
    companyName: doc.applicationId?.companyName || '',
    startDate: doc.applicationId?.startDate || '',
    endDate: doc.applicationId?.endDate || '',
    supervisorName: doc.applicationId?.supervisorName || '',
    signedOriginalName: doc.signedOriginalName || '',
    returnedAt: doc.employerReturnedAt || null,
    template: template?.fileName
      ? { id: template._id, originalName: template.originalName, mimeType: template.mimeType }
      : null,
  };
}

export async function getEmployerTemplateByToken(token) {
  const data = await getEmployerEvaluationByToken(token);
  if (!data.template?.id) throw new AppError('Sablon dosyasi bulunamadi', 404, 'NOT_FOUND');
  const tpl = await DocumentTemplate.findById(data.template.id);
  if (!tpl) throw new AppError('Sablon bulunamadi', 404, 'NOT_FOUND');
  const root = path.resolve(env.uploadDir, 'templates');
  const full = path.join(root, path.basename(tpl.fileName));
  if (!fs.existsSync(full)) throw new AppError('Sablon dosyasi diskte bulunamadi', 404, 'NOT_FOUND');
  return { fullPath: full, originalName: tpl.originalName || tpl.fileName, mimeType: tpl.mimeType };
}

export async function uploadEmployerEvaluationByToken(token, file) {
  if (!token) throw new AppError('Gecersiz baglanti', 400, 'INVALID_TOKEN');
  if (!file) throw new AppError('Imzali PDF dosyasi yukleyiniz', 400, 'FILE_REQUIRED');
  const doc = await ApplicationDocument.findOne({ code: 'isyeri_degerlendirme_formu', employerToken: token });
  if (!doc) throw new AppError('Degerlendirme baglantisi bulunamadi veya gecersiz', 404, 'NOT_FOUND');
  if (doc.status === DOCUMENT_STATUS.APPROVED) {
    throw new AppError('Bu degerlendirme zaten onaylanmis', 400, 'ALREADY_APPROVED');
  }

  doc.signedFile = file.filename;
  doc.signedOriginalName = file.originalname;
  doc.uploadedAt = new Date();
  doc.employerReturnedAt = new Date();
  doc.status = DOCUMENT_STATUS.SIGNED_UPLOADED;
  await doc.save();

  const app = await Application.findById(doc.applicationId).populate('userId', 'fullName');
  if (app?.advisorId) {
    await createNotification({
      userId: app.advisorId,
      title: 'Isyeri Degerlendirme Formu Geldi',
      message: `${app.userId?.fullName || 'Ogrenci'} icin isyeri degerlendirme formu imzali PDF olarak yuklendi. Inceleyip nihai karari verebilirsiniz.`,
      link: '/danisman/belgeler',
    });
  }

  return getEmployerEvaluationByToken(token);
}

// ---- Nihai karar (danisman) ----
export async function submitFinalDecision(applicationId, { decision, note = '' }, requester) {
  if (!['advisor', 'admin'].includes(requester.role)) {
    throw new AppError('Nihai karari sadece danisman verebilir', 403, 'FORBIDDEN');
  }
  if (![FINAL_DECISION.SUCCESS, FINAL_DECISION.FAIL].includes(decision)) {
    throw new AppError('Gecerli karar: success veya fail', 400, 'INVALID_DECISION');
  }

  const app = await assertCanAccessApplication(applicationId, requester);
  const docs = await ensureDocuments(applicationId);
  const { steps } = computeFlowState(docs);

  const blocking = steps.find((s) => s.code !== 'final_decision' && s.required && s.status !== DOCUMENT_STATUS.APPROVED);
  if (blocking) {
    throw new AppError(`Nihai karardan once "${blocking.title}" adimi tamamlanmalidir`, 400, 'STEP_LOCKED');
  }

  const finalDoc = docs.find((d) => d.code === 'final_decision');
  finalDoc.status = DOCUMENT_STATUS.APPROVED;
  finalDoc.approvedAt = new Date();
  finalDoc.approvedBy = requester.id;
  finalDoc.approvedByRole = requester.role;
  finalDoc.reviewNote = note || '';
  await finalDoc.save();

  app.status = decision === FINAL_DECISION.SUCCESS ? APPLICATION_STATUS.COMPLETED_SUCCESS : APPLICATION_STATUS.COMPLETED_FAIL;
  app.statusNote = decision === FINAL_DECISION.SUCCESS
    ? 'Staj basariyla tamamlandi.'
    : 'Staj basarisiz olarak degerlendirildi.';
  await app.save();

  if (app.userId?._id) {
    await createNotification({
      userId: app.userId._id,
      title: 'Staj Sonucunuz Aciklandi',
      message: decision === FINAL_DECISION.SUCCESS ? 'Stajiniz BASARILI olarak degerlendirildi. Tebrikler!' : 'Stajiniz BASARISIZ olarak degerlendirildi.',
      link: '/ogrenci/belgeler',
    });
  }

  return getFlow(applicationId, requester);
}

// ---- Dosya indirme (imzali belge) ----
export async function getSignedFile(applicationId, code, requester) {
  const app = await assertCanAccessApplication(applicationId, requester);
  const doc = await ApplicationDocument.findOne({ applicationId, code });
  if (!doc?.signedFile) throw new AppError('Imzali belge bulunamadi', 404, 'NOT_FOUND');

  // Isyeri degerlendirme formu: danisman disinda (ogrenci) goremez
  if (code === 'isyeri_degerlendirme_formu' && requester.role === 'student') {
    throw new AppError('Bu belgeyi goruntuleme yetkiniz yok', 403, 'FORBIDDEN');
  }

  const root = path.resolve(env.uploadDir, 'signed');
  const full = path.join(root, path.basename(doc.signedFile));
  if (!fs.existsSync(full)) throw new AppError('Dosya diskte bulunamadi', 404, 'NOT_FOUND');
  return { fullPath: full, originalName: doc.signedOriginalName || doc.signedFile, mimeType: 'application/pdf', app };
}

// ---- Danisman/Admin/SGK listesi ----
export async function listDocumentsQueue(requester, { status } = {}) {
  const appFilter = {};
  let apps = await Application.find(appFilter).sort({ updatedAt: -1 }).populate('userId', 'fullName studentNo program programCode');

  if (requester.role === 'advisor') {
    const advisor = await User.findById(requester.id).select('programCode');
    if (advisor?.programCode) {
      apps = apps.filter((a) => a.userId?.programCode === advisor.programCode);
    }
  }

  const result = [];
  for (const app of apps) {
    const docs = await ensureDocuments(app._id);
    const stepCodes = requester.role === 'universitesgksorumlusu'
      ? ['sgk_giris_belgesi']
      : DOCUMENT_STEPS.filter((s) => s.code !== 'final_decision').map((s) => s.code);

    for (const doc of docs) {
      if (!stepCodes.includes(doc.code)) continue;
      if (status && doc.status !== status) continue;
      if (!status && ![DOCUMENT_STATUS.SIGNED_UPLOADED, DOCUMENT_STATUS.REVISION_REQUESTED, DOCUMENT_STATUS.APPROVED].includes(doc.status)) continue;
      result.push({
        applicationId: app._id,
        documentCode: doc.code,
        step: doc.step,
        title: doc.title,
        status: doc.status,
        signedOriginalName: doc.signedOriginalName,
        uploadedAt: doc.uploadedAt,
        approvedAt: doc.approvedAt,
        reviewNote: doc.reviewNote,
        employerReturnedAt: doc.employerReturnedAt,
        student: app.userId
          ? { id: app.userId._id, fullName: app.userId.fullName, studentNo: app.userId.studentNo, programCode: app.userId.programCode }
          : null,
        companyName: app.companyName,
        applicationStatus: app.status,
      });
    }
  }

  result.sort(newestFirst);
  return result;
}
