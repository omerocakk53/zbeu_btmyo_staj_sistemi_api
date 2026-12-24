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
import { isPdfFillable, fillPdfTemplate } from './pdfFill.service.js';
import { buildStepValues, describeStepFields, STEP_FORM_FIELDS, EVALUATION_FIELDS } from '../utils/documentFields.js';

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
  // blocksAfter: false olan adim (SGK) sonraki adimlari kilitlemez.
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
      formConfirmedAt: doc?.formConfirmedAt || null,
      formConfirmedByRole: doc?.formConfirmedByRole || '',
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

    if (step.required && step.blocksAfter !== false) previousApproved = previousApproved && isDone;
    if (!nextCode && !isDone) nextCode = step.code;
  }

  return { steps: state, nextCode };
}

function blockingStep(steps, step) {
  return steps
    .filter((s) => s.step < step.step && s.required && DOCUMENT_STEP_MAP[s.code].blocksAfter !== false)
    .find((s) => s.status !== DOCUMENT_STATUS.APPROVED);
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
    sgkEntryNo: app.sgkEntryNo || '',
    sgkEntryDate: app.sgkEntryDate || '',
    insuranceType: app.insuranceType || '',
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

// ---- Dijital belge bilgileri ve ekran onayi ----
export async function getDigitalFormData(applicationId, code, requester) {
  const step = DOCUMENT_STEP_MAP[code];
  if (!step || code === 'final_decision') throw new AppError('Gecersiz belge adimi', 400, 'INVALID_STEP_CODE');
  const app = await assertCanAccessApplication(applicationId, requester);
  const docs = await ensureDocuments(applicationId);
  const doc = docs.find((d) => d.code === code);
  const info = await templateFillInfo(doc);
  const values = buildStepValues(app, code, doc.formData || {});
  return {
    code,
    title: step.title,
    step: step.step,
    editableBy: step.filler,
    ...info,
    fields: describeStepFields(code, values),
    values,
    daysPerWeek: app.daysPerWeek,
    confirmed: Boolean(doc.formConfirmedAt),
    formConfirmedAt: doc.formConfirmedAt || null,
    formConfirmedByRole: doc.formConfirmedByRole || '',
  };
}

function assertCanEnterStep(step, app, requester) {
  if (step.filler === 'student') {
    if (requester.role !== 'student' || app.userId?._id?.toString() !== requester.id) {
      throw new AppError('Bu belge bilgilerini sadece basvuru sahibi ogrenci girebilir', 403, 'FORBIDDEN');
    }
  } else if (step.filler === 'sgk') {
    if (!['universitesgksorumlusu', 'admin'].includes(requester.role)) {
      throw new AppError('SGK bilgilerini sadece Universite SGK Sorumlusu girebilir', 403, 'FORBIDDEN');
    }
  } else if (step.filler === 'employer') {
    // isyeri degerlendirmesi tokenli public uclardan doldurulur
    throw new AppError('Bu belge isyeri yetkilisi tarafindan doldurulur', 403, 'FORBIDDEN');
  }
}

export async function saveDigitalFormData(applicationId, code, payload, requester) {
  const step = DOCUMENT_STEP_MAP[code];
  if (!step || code === 'final_decision') throw new AppError('Gecersiz belge adimi', 400, 'INVALID_STEP_CODE');
  const app = await assertCanAccessApplication(applicationId, requester);
  assertCanEnterStep(step, app, requester);

  const docs = await ensureDocuments(applicationId);
  const { steps } = computeFlowState(docs);
  const state = steps.find((s) => s.code === code);
  if (state.status === DOCUMENT_STATUS.APPROVED) throw new AppError('Bu belge zaten onaylanmis', 400, 'ALREADY_APPROVED');
  const blocking = blockingStep(steps, step);
  if (blocking) throw new AppError(`Once "${blocking.title}" adimini tamamlayiniz`, 400, 'STEP_LOCKED');

  const doc = docs.find((d) => d.code === code);
  const fieldMap = Object.fromEntries((STEP_FORM_FIELDS[code] || []).map((f) => [f.key, f.max]));
  const clean = {};
  for (const key of Object.keys(fieldMap)) {
    if (Object.prototype.hasOwnProperty.call(payload, key)) {
      const val = payload[key];
      if (val !== null && val !== undefined) clean[key] = String(val).trim().slice(0, fieldMap[key]);
    }
  }

  if (code === 'sgk_giris_belgesi') {
    if (clean.sgkEntryNo !== undefined) app.sgkEntryNo = clean.sgkEntryNo;
    if (clean.sgkEntryDate !== undefined) app.sgkEntryDate = clean.sgkEntryDate;
    if (clean.insuranceType !== undefined) app.insuranceType = clean.insuranceType;
    if (app.sgkStatus === 'pending') app.sgkStatus = 'processed';
    await app.save();
  } else {
    doc.formData = { ...(doc.formData || {}), ...clean };
    // Bilgi degisirse onceki ekran onayi gecerliligi yitirir
    doc.formConfirmedAt = null;
    doc.formConfirmedBy = null;
    doc.formConfirmedByRole = '';
    await doc.save();
  }

  return getDigitalFormData(applicationId, code, requester);
}

export async function saveSgkEntry(applicationId, payload, requester) {
  return saveDigitalFormData(applicationId, 'sgk_giris_belgesi', payload, requester);
}

export async function confirmDigitalForm(applicationId, code, requester) {
  const step = DOCUMENT_STEP_MAP[code];
  if (!step || code === 'final_decision') throw new AppError('Gecersiz belge adimi', 400, 'INVALID_STEP_CODE');
  const app = await assertCanAccessApplication(applicationId, requester);
  assertCanEnterStep(step, app, requester);

  const docs = await ensureDocuments(applicationId);
  const { steps } = computeFlowState(docs);
  const state = steps.find((s) => s.code === code);
  if (state.status === DOCUMENT_STATUS.APPROVED) throw new AppError('Bu belge zaten onaylanmis', 400, 'ALREADY_APPROVED');
  const blocking = blockingStep(steps, step);
  if (blocking) throw new AppError(`Once "${blocking.title}" adimini tamamlayiniz`, 400, 'STEP_LOCKED');

  const doc = docs.find((d) => d.code === code);
  doc.formConfirmedAt = new Date();
  doc.formConfirmedBy = requester.id;
  doc.formConfirmedByRole = requester.role;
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
  if (!doc.formConfirmedAt) {
    throw new AppError('PDF olusturmadan once bilgileri girdiginiz ekrandan onaylayiniz', 400, 'FORM_NOT_CONFIRMED');
  }

  const fullPath = resolveTemplateFilePath({ fileName: doc.templateFileName });
  const buffer = fs.readFileSync(fullPath);
  const values = buildStepValues(app, code, doc.formData || {});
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
  if (step.filler === 'student') {
    if (requester.role !== 'student' || app.userId?._id?.toString() !== requester.id) {
      throw new AppError('Imzali belgeyi sadece basvuru sahibi ogrenci yukleyebilir', 403, 'FORBIDDEN');
    }
  } else if (step.filler === 'sgk') {
    if (!['universitesgksorumlusu', 'admin'].includes(requester.role)) {
      throw new AppError('SGK belgesini sadece Universite SGK Sorumlusu yukleyebilir', 403, 'FORBIDDEN');
    }
  } else {
    throw new AppError('Bu adimin belgesi ilgili yetkili tarafindan yuklenir', 400, 'INVALID_STEP_FILLER');
  }

  const docs = await ensureDocuments(applicationId);
  const { steps } = computeFlowState(docs);
  const state = steps.find((s) => s.code === code);

  if (state.status === DOCUMENT_STATUS.APPROVED) {
    throw new AppError('Bu belge zaten onaylanmis', 400, 'ALREADY_APPROVED');
  }
  const blocking = blockingStep(steps, step);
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

  // Ilgili onayciya bildirim (SGK adiminda yukleyen de onaylayan da SGK sorumlusudur)
  if (step.approver === 'advisor' && app.advisorId) {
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
  const blocking = blockingStep(steps, step);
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
    warnings.push('Staj defteriniz onaylandi. Isyeri degerlendirme formunu "Gönder" butonuyla isyeri yetkilisine gonderiniz.');
  }

  if (app.userId?._id) {
    await createNotification({
      userId: app.userId._id,
      title: 'Belgeniz Onaylandi',
      message: code === 'staj_defteri'
        ? 'Staj defteriniz onaylandi. Simdi isyeri degerlendirme formunu gonderebilirsiniz.'
        : `"${step.title}" belgeniz onaylandi.`,
      link: '/ogrenci/basvuru',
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
      link: '/ogrenci/basvuru',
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
  if (requester.role === 'student' && app.userId?._id?.toString() !== requester.id) {
    throw new AppError('Bu islemi sadece basvuru sahibi ogrenci yapabilir', 403, 'FORBIDDEN');
  }
  if (!['student', 'advisor', 'admin'].includes(requester.role)) {
    throw new AppError('Yetkiniz yok', 403, 'FORBIDDEN');
  }
  const docs = await ensureDocuments(applicationId);
  const diary = docs.find((d) => d.code === 'staj_defteri');
  if (!diary || diary.status !== DOCUMENT_STATUS.APPROVED) {
    throw new AppError('Isyeri degerlendirme formu sadece staj defteri onaylandiktan sonra gonderilebilir', 400, 'DIARY_NOT_APPROVED');
  }
  const result = await triggerEmployerEvaluation(app, requester, { onlyIfNotSent: false });
  if (result.warning) throw new AppError(result.warning, 400, 'EMPLOYER_EMAIL_MISSING');
  if (app.userId?._id && requester.role !== 'student') {
    await createNotification({
      userId: app.userId._id,
      title: 'Isyeri Degerlendirme Formu Gonderildi',
      message: `Degerlendirme formu ${result.email} adresine gonderildi.`,
      link: '/ogrenci/basvuru',
    });
  }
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
    confirmed: Boolean(doc.formConfirmedAt),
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

async function loadEmployerContext(token) {
  if (!token) throw new AppError('Gecersiz baglanti', 400, 'INVALID_TOKEN');
  const doc = await ApplicationDocument.findOne({ code: 'isyeri_degerlendirme_formu', employerToken: token });
  if (!doc) throw new AppError('Degerlendirme baglantisi bulunamadi veya gecersiz', 404, 'NOT_FOUND');
  const app = await Application.findById(doc.applicationId)
    .populate('userId', 'fullName studentNo tcNo email phone program programCode classYear birthDate')
    .populate('advisorId', 'fullName')
    .populate('periodId', 'title academicYear');
  return { doc, app };
}

function employerFillResponse(doc, app) {
  const values = buildStepValues(app, 'isyeri_degerlendirme_formu', doc.formData || {});
  return {
    code: 'isyeri_degerlendirme_formu',
    fields: describeStepFields('isyeri_degerlendirme_formu', values),
    values,
    confirmed: Boolean(doc.formConfirmedAt),
    formConfirmedAt: doc.formConfirmedAt || null,
    status: doc.status,
  };
}

export async function getEmployerFillDataByToken(token) {
  const { doc, app } = await loadEmployerContext(token);
  return employerFillResponse(doc, app);
}

export async function saveEmployerFillDataByToken(token, payload) {
  const { doc, app } = await loadEmployerContext(token);
  if (doc.status === DOCUMENT_STATUS.APPROVED) throw new AppError('Bu degerlendirme zaten onaylanmis', 400, 'ALREADY_APPROVED');
  const fieldMap = Object.fromEntries(EVALUATION_FIELDS.map((f) => [f.key, f.max]));
  const clean = {};
  for (const key of Object.keys(fieldMap)) {
    if (Object.prototype.hasOwnProperty.call(payload, key) && payload[key] !== null && payload[key] !== undefined) {
      clean[key] = String(payload[key]).trim().slice(0, fieldMap[key]);
    }
  }
  doc.formData = { ...(doc.formData || {}), ...clean };
  doc.formConfirmedAt = null;
  doc.formConfirmedBy = null;
  doc.formConfirmedByRole = '';
  await doc.save();
  return employerFillResponse(doc, app);
}

export async function confirmEmployerFormByToken(token) {
  const { doc, app } = await loadEmployerContext(token);
  if (doc.status === DOCUMENT_STATUS.APPROVED) throw new AppError('Bu degerlendirme zaten onaylanmis', 400, 'ALREADY_APPROVED');
  doc.formConfirmedAt = new Date();
  doc.formConfirmedByRole = 'employer';
  await doc.save();
  return employerFillResponse(doc, app);
}

export async function uploadEmployerEvaluationByToken(token, file) {
  if (!file) throw new AppError('Imzali PDF dosyasi yukleyiniz', 400, 'FILE_REQUIRED');
  const { doc } = await loadEmployerContext(token);
  if (doc.status === DOCUMENT_STATUS.APPROVED) {
    throw new AppError('Bu degerlendirme zaten onaylanmis', 400, 'ALREADY_APPROVED');
  }
  if (!doc.formConfirmedAt) {
    throw new AppError('Imzali PDF yuklemeden once degerlendirme bilgilerini ekrandan onaylayiniz', 400, 'FORM_NOT_CONFIRMED');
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
      link: '/ogrenci/basvuru',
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
      : DOCUMENT_STEPS.filter((s) => s.code !== 'final_decision' && (requester.role !== 'advisor' || s.code !== 'sgk_giris_belgesi')).map((s) => s.code);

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
