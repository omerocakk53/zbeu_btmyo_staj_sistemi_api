// Her adimdaki resmi belgenin icerigine gore dijital ortamdan istenen alanlar.
// Kaynak: stajbasvuruformuvestajsozlesmesi2.pdf, staj-defteri.docx (Ek-1/Ek-2/Ek-4),
// stajdosyalariteslimtutanagi.xlsx.
import { PDF_FORM_FIELDS } from './pdfFillLayouts.js';
import { formatDateTR } from '../services/pdfFill.service.js';

export const DIARY_FIELDS = [
  { key: 'diaryStudentFullName', label: 'Öğrenci adı ve soyadı (Kapak / Ek-1)', max: 90 },
  { key: 'diaryStudentNo', label: 'Öğrenci numarası (Kapak / Ek-1 / Ek-2)', max: 30 },
  { key: 'diaryProgram', label: 'Bölüm / Programı', max: 120 },
  { key: 'diaryBirthDate', label: 'Doğum tarihi (Ek-1)', max: 30 },
  { key: 'diaryApprovalDate', label: 'Onay tarihi (Kapak)', max: 30 },
  { key: 'diaryAcademicYear', label: 'Öğretim yılı / dönem (Ek-2)', max: 40 },
  { key: 'diaryWorkDays', label: 'Staj iş günü sayısı', max: 10 },
  { key: 'diaryCompanyName', label: 'İşletmenin adı / unvanı (Ek-1)', max: 160 },
  { key: 'diaryCompanyRep', label: 'İşletmecisi (Ek-1)', max: 90 },
  { key: 'diaryCompanyAddress', label: 'İşletme adresi (Ek-1)', max: 200 },
  { key: 'diaryCompanyPhone', label: 'İşletme tel. / faks (Ek-1)', max: 60 },
  { key: 'diaryCompanyEmail', label: 'İşletme e-posta adresi (Ek-1)', max: 90 },
  { key: 'diarySupervisor', label: 'Staj yetkilisi (Ek-1)', max: 90 },
  { key: 'diarySubmissionDate', label: 'Staj defteri teslim tarihi (Ek-2)', max: 30 },
];

export const EVALUATION_CRITERIA = [
  ['evalInterest', 'İşe ilgi ve uyum'],
  ['evalAttendance', 'İşe devamlılık ve istikrar'],
  ['evalLearning', 'Öğrenme becerisi'],
  ['evalResponsibility', 'Sorumluluk duygusu'],
  ['evalEfficiency', 'Çalışma verimi'],
  ['evalDiscipline', 'Çalışma disiplini'],
  ['evalTimeUse', 'Zamanı verimli kullanma'],
  ['evalProblemSolving', 'Problem çözme yeteneği'],
  ['evalCommunication', 'İletişim'],
  ['evalRules', 'Kurallara uyma'],
  ['evalTeamwork', 'Ekip çalışması'],
  ['evalSelfDevelopment', 'Kendini geliştirme isteği'],
  ['evalIdeaGeneration', 'İş-fikir geliştirme yeteneği'],
];

export const EVALUATION_FIELDS = [
  { key: 'evalStudentName', label: 'Öğrenci adı soyadı', max: 90 },
  { key: 'evalStudentNo', label: 'Okul numarası', max: 30 },
  { key: 'evalProgramClass', label: 'Bölümü ve sınıfı', max: 120 },
  { key: 'evalDocDate', label: 'Değerlendirme tarihi', max: 30 },
  { key: 'evalStartDate', label: 'Staj başlangıç tarihi', max: 30 },
  { key: 'evalEndDate', label: 'Staj bitiş tarihi', max: 30 },
  { key: 'evalWorkDays', label: 'Staj iş günü sayısı', max: 10 },
  ...EVALUATION_CRITERIA.map(([key, label]) => ({ key, label: `${label} (0-100)`, max: 3 })),
  { key: 'evalGradeNumber', label: 'Staj notu (rakamla, 0-100)', max: 3 },
  { key: 'evalGradeText', label: 'Staj notu (yazıyla)', max: 40 },
  { key: 'evalComments', label: 'Stajyer hakkındaki düşünce ve öneriler', max: 600 },
  { key: 'evalCompanyName', label: 'Staj yapılan kurum adı / unvanı ve adresi', max: 200 },
  { key: 'evalCompanyPhone', label: 'Kurum telefon / faks', max: 60 },
  { key: 'evalCompanyEmail', label: 'Kurum e-posta adresi', max: 90 },
  { key: 'evalSupervisorName', label: 'Staj sorumlusu adı soyadı', max: 90 },
  { key: 'evalCompanyRepName', label: 'Kurum yetkilisi adı soyadı', max: 90 },
  { key: 'evalCompanyRepTitle', label: 'Kurum yetkilisi unvanı', max: 90 },
];

export const RECEIPT_FIELDS = [
  { key: 'receiptProgram', label: 'Bölüm / Program', max: 120 },
  { key: 'receiptPeriod', label: 'Dönem (ör. 2026 Yaz)', max: 60 },
  { key: 'receiptHandoverTitle', label: 'Teslim edenin unvanı (Öğrenci)', max: 60 },
  { key: 'receiptHandoverName', label: 'Teslim edenin adı soyadı', max: 90 },
  { key: 'receiptHandoverDate', label: 'Teslim tarihi', max: 30 },
  { key: 'receiptReceiverTitle', label: 'Teslim alanın unvanı', max: 60 },
  { key: 'receiptReceiverName', label: 'Teslim alanın adı soyadı', max: 90 },
  { key: 'receiptFileCount', label: 'Staj dosyası sayısı', max: 10 },
];

export const SGK_FIELDS = [
  { key: 'sgkEntryNo', label: 'SGK işe giriş numarası', max: 60 },
  { key: 'sgkEntryDate', label: 'SGK işe giriş tarihi (YYYY-AA-GG)', max: 20 },
  { key: 'insuranceType', label: 'Sigorta türü', max: 160 },
];

export const STEP_FORM_FIELDS = {
  staj_basvuru_formu: PDF_FORM_FIELDS,
  sgk_giris_belgesi: SGK_FIELDS,
  staj_defteri: DIARY_FIELDS,
  isyeri_degerlendirme_formu: EVALUATION_FIELDS,
  staj_dosyalari_teslim_tutanagi: RECEIPT_FIELDS,
};

export function buildStepValues(app, code, overrides = {}) {
  const student = app.userId || {};
  const today = formatDateTR(new Date().toISOString().slice(0, 10));
  const companyContact = [app.companyPhone, app.companyEmail].filter(Boolean).join(' / ');
  const program = student.program || (student.programCode ? `${student.programCode} - ${student.program}` : '');
  const startDate = formatDateTR(app.startDate);
  const endDate = formatDateTR(app.endDate);
  const academicYear = app.periodId?.academicYear
    || (app.startDate ? `${String(app.startDate).slice(0, 4)}-${Number(String(app.startDate).slice(0, 4)) + 1}` : '');
  const advisorFullName = app.advisorId?.fullName || '';

  const base = {
    // 1. adim: resmi staj sozlesmesi PDF'i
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
    supervisorFullName: app.supervisorName || app.companyRepName || '',
    supervisorTitle: app.supervisorTitle || app.companyRepTitle || '',
    supervisorEmail: app.supervisorEmail || app.companyRepEmail || '',
    startDate,
    endDate,
    docDate: today,
    advisorName: advisorFullName,
    program,

    // 2. adim: SGK sorumlusu bilgileri
    sgkEntryNo: app.sgkEntryNo || '',
    sgkEntryDate: app.sgkEntryDate || '',
    insuranceType: app.insuranceType || '',

    // 3. adim: staj defteri (kapak + Ek-1 + Ek-2)
    diaryStudentFullName: student.fullName || '',
    diaryStudentNo: student.studentNo || '',
    diaryProgram: program,
    diaryBirthDate: student.birthDate || '',
    diaryApprovalDate: today,
    diaryAcademicYear: academicYear,
    diaryWorkDays: String(app.workDaysCount || 30),
    diaryCompanyName: app.companyName || '',
    diaryCompanyRep: app.companyRepName || app.supervisorName || '',
    diaryCompanyAddress: app.companyAddress || '',
    diaryCompanyPhone: app.companyPhone || '',
    diaryCompanyEmail: app.companyEmail || '',
    diarySupervisor: app.supervisorName || '',
    diarySubmissionDate: today,

    // 4. adim: isyeri staj degerlendirme formu (Ek-4)
    evalStudentName: student.fullName || '',
    evalStudentNo: student.studentNo || '',
    evalProgramClass: [program, student.classYear ? `${student.classYear}. Sınıf` : ''].filter(Boolean).join(' / '),
    evalDocDate: today,
    evalStartDate: startDate,
    evalEndDate: endDate,
    evalWorkDays: String(app.workDaysCount || 30),
    evalCompanyName: [app.companyName, app.companyAddress].filter(Boolean).join(' - '),
    evalCompanyPhone: app.companyPhone || '',
    evalCompanyEmail: app.companyEmail || '',
    evalSupervisorName: app.supervisorName || '',
    evalCompanyRepName: app.companyRepName || '',
    evalCompanyRepTitle: app.companyRepTitle || '',
    evalComments: '',
    evalGradeNumber: '',
    evalGradeText: '',

    // 5. adim: staj dosyalari teslim tutanagi
    receiptProgram: program,
    receiptPeriod: app.periodId?.title || `${academicYear} Yaz Dönemi`,
    receiptHandoverTitle: 'Öğrenci',
    receiptHandoverName: student.fullName || '',
    receiptHandoverDate: today,
    receiptReceiverTitle: '',
    receiptReceiverName: advisorFullName,
    receiptFileCount: '',
  };

  base.letterExtra = [
    base.tcNo ? `T.C. Kimlik No: ${base.tcNo}` : '',
    base.startDate && base.endDate ? `Staj Tarihleri: ${base.startDate} - ${base.endDate}` : '',
  ].filter(Boolean).join('    ');

  const allowed = STEP_FORM_FIELDS[code] || [];
  for (const f of allowed) {
    if (typeof overrides?.[f.key] === 'string') base[f.key] = overrides[f.key].slice(0, f.max);
  }
  return base;
}

export function describeStepFields(code, values) {
  return (STEP_FORM_FIELDS[code] || []).map((f) => ({ ...f, value: values[f.key] || '' }));
}
