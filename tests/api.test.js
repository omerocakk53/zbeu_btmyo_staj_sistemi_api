import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import app from '../src/app.js';
import { User } from '../src/models/User.js';
import { InternshipPeriod } from '../src/models/InternshipPeriod.js';
import { Company } from '../src/models/Company.js';
import { Application } from '../src/models/Application.js';
import { ApplicationDocument } from '../src/models/ApplicationDocument.js';
import { EmailOutbox } from '../src/models/EmailOutbox.js';
import fs from 'fs';
import path from 'path';

let server;
let baseUrl;
let studentToken;
let adminToken;
let advisorToken;
let sgkToken;
let periodId;
let advisorId;
let companyId;
let applicationId;

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}


async function upload(path, { token, fields = {}, fileField, fileBuffer, fileName = 'belge.pdf', mime = 'application/pdf', method = 'POST' } = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  if (fileField) fd.append(fileField, new Blob([fileBuffer], { type: mime }), fileName);
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: fd });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function loginAs(identifier, password) {
  const challenge = await request('/auth/login-challenge');
  // test ortaminda bot kontrolu gecsin diye min sureyi asiyoruz
  await new Promise((r) => setTimeout(r, 1250));
  return request('/auth/login', {
    method: 'POST',
    body: {
      identifier,
      password,
      challengeToken: challenge.json.data.challengeToken,
      website: '',
      formStartedAt: challenge.json.data.issuedAt,
    },
  });
}

before(async () => {
  const mongoUri = process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/zbeu_staj_test';
  await mongoose.connect(mongoUri);
  await mongoose.connection.db.dropDatabase();

  const adminPw = await bcrypt.hash('admin123', 10);
  const userPw = await bcrypt.hash('123456', 10);
  const [, advisor] = await User.create([
    { role: 'admin', email: 'admin@beun.edu.tr', passwordHash: adminPw, fullName: 'Admin Test' },
    { role: 'advisor', email: 'advisor@beun.edu.tr', passwordHash: userPw, fullName: 'Advisor Test' },
  ]);
  advisorId = advisor._id.toString();
  await User.create([
    { role: 'student', email: 'ogrenci@std.beun.edu.tr', passwordHash: userPw, fullName: 'Ogrenci Test', studentNo: '241103021', tcNo: '32145698710' },
    { role: 'universitesgksorumlusu', email: 'sgk@beun.edu.tr', passwordHash: userPw, fullName: 'SGK Sorumlusu Test' },
  ]);

  const period = await InternshipPeriod.create({
    title: '2026 Yaz Donemi', academicYear: '2025-2026',
    startDate: '2026-07-06', endDate: '2026-08-18', deadline: '2026-06-20', isActive: true,
  });
  periodId = period._id.toString();
  const company = await Company.create({ name: 'Test Firma A.Ş.', city: 'Zonguldak', sector: 'Yazilim' });
  companyId = company._id.toString();

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api/v1`;
      resolve();
    });
  });
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
});

test('1) Health check', async () => {
  const { status, json } = await request('/health');
  assert.equal(status, 200);
  assert.equal(json.data.status, 'ok');
});

test('1b) Login SGK responsible', async () => {
  const { status, json } = await loginAs('sgk@beun.edu.tr', '123456');
  assert.equal(status, 200);
  assert.equal(json.data.user.role, 'universitesgksorumlusu');
  sgkToken = json.data.accessToken;
});

test('2) Login student', async () => {
  const { status, json } = await loginAs('ogrenci@std.beun.edu.tr', '123456');
  assert.equal(status, 200);
  assert.ok(json.data.accessToken);
  assert.ok(json.data.refreshToken);
  studentToken = json.data.accessToken;
});

test('3) Login admin', async () => {
  const { status, json } = await loginAs('admin@beun.edu.tr', 'admin123');
  assert.equal(status, 200);
  adminToken = json.data.accessToken;
});

test('4) Login advisor', async () => {
  const { status, json } = await loginAs('advisor@beun.edu.tr', '123456');
  assert.equal(status, 200);
  advisorToken = json.data.accessToken;
});

test('5) /auth/me', async () => {
  const { status, json } = await request('/auth/me', { token: studentToken });
  assert.equal(status, 200);
  assert.equal(json.data.email, 'ogrenci@std.beun.edu.tr');
});

test('6) Active period', async () => {
  const { status, json } = await request('/periods/active', { token: studentToken });
  assert.equal(status, 200);
  assert.equal(json.data._id, periodId);
});

test('7) Companies list', async () => {
  const { status, json } = await request('/companies', { token: studentToken });
  assert.equal(status, 200);
  assert.ok(json.data.length >= 1);
});

test('8) Student creates application', async () => {
  const { status, json } = await request('/applications', {
    method: 'POST',
    token: studentToken,
    body: {
      periodId,
      advisorId,
      companyId,
      startDate: '2026-07-06',
      endDate: '2026-08-18',
      workDaysCount: 30,
      daysPerWeek: 5,
      companyName: 'Test Firma A.Ş.',
      companySector: 'Yazilim',
      companyCity: 'Zonguldak',
      internshipDepartment: 'Bilgi Islem',
      supervisorName: 'Ali Veli',
    },
  });
  assert.equal(status, 201);
  assert.equal(json.success, true);
  assert.equal(json.data.status, 'submitted');
  applicationId = json.data._id;
});

test('9) Student gets own application', async () => {
  const { status, json } = await request('/applications/me', { token: studentToken });
  assert.equal(status, 200);
  assert.equal(json.data._id, applicationId);
});

test('10) Advisor lists applications', async () => {
  const { status, json } = await request('/applications', { token: advisorToken });
  assert.equal(status, 200);
  assert.ok(json.data.some((a) => a._id === applicationId));
});

test('11) Advisor approves application', async () => {
  const { status, json } = await request(`/applications/${applicationId}/review`, {
    method: 'POST',
    token: advisorToken,
    body: { action: 'approve', note: 'Uygun' },
  });
  assert.equal(status, 200);
  assert.equal(json.data.status, 'approved_advisor');
});

test('12) Notifications created for student', async () => {
  const { status, json } = await request('/notifications', { token: studentToken });
  assert.equal(status, 200);
  assert.ok(Array.isArray(json.data));
  assert.ok(json.data.length >= 1);
});

test('13) Calculate end date util', async () => {
  const { status, json } = await request('/utils/calculate-end-date', {
    method: 'POST',
    token: studentToken,
    body: { startDate: '2026-07-06', workDays: 30, daysPerWeek: 5 },
  });
  assert.equal(status, 200);
  assert.ok(json.data.endDate);
});

test('14) Diary - student gets my diary (30 logs)', async () => {
  const { status, json } = await request('/diaries/my', { token: studentToken });
  assert.equal(status, 200);
  assert.equal(json.data.logs.length, 30);
});

test('15) Diary - update a log', async () => {
  const my = await request('/diaries/my', { token: studentToken });
  const logId = my.json.data.logs[0]._id;
  const { status, json } = await request(`/diaries/${logId}`, {
    method: 'PATCH',
    token: studentToken,
    body: { logDate: '2026-07-06', department: 'IT', workSummary: 'Oryantasyon ve sistem tanitimi yapildi.', learnings: 'Kurumsal surecler' },
  });
  assert.equal(status, 200);
  assert.equal(json.data.workSummary.includes('Oryantasyon'), true);
});

test('16) Diary - submit diary (disabled: new signed-PDF flow)', async () => {
  const { status, json } = await request(`/diaries/application/${applicationId}/submit`, { method: 'POST', token: studentToken });
  assert.equal(status, 400);
  assert.equal(json.error?.code, 'DIARY_SUBMIT_DISABLED');
});

test('17) Diary - advisor pending list returns scoped list', async () => {
  const { status, json } = await request('/diaries/pending', { token: advisorToken });
  assert.equal(status, 200);
  assert.ok(Array.isArray(json.data));
  // Yeni akis: defter "submit" ile gonderilmez; liste ongoing/diary_submitted kayitlarini doner.
  // Bu noktada basvuru henuz approved_advisor durumunda olabilir (SGK islemi sonraki testte).
});

let requestId;
test('18) Request - student creates extension request', async () => {
  const { status, json } = await request('/requests', {
    method: 'POST',
    token: studentToken,
    body: { applicationId, requestType: 'extension', title: '3 Gun Uzatma', reason: 'Proje uzadi', additionalDays: 3 },
  });
  assert.equal(status, 201);
  assert.equal(json.data.status, 'pending');
  requestId = json.data._id;
});

test('19) Request - advisor approves and application workDaysCount increases', async () => {
  const { status, json } = await request(`/requests/${requestId}/review`, {
    method: 'POST', token: advisorToken, body: { action: 'approve', responseNote: 'Uygun' },
  });
  assert.equal(status, 200);
  assert.equal(json.data.status, 'approved');
  const app = await request(`/applications/${applicationId}`, { token: advisorToken });
  assert.equal(app.json.data.workDaysCount, 33);
});

test('20) Request - student lists own requests', async () => {
  const { status, json } = await request('/requests/me', { token: studentToken });
  assert.equal(status, 200);
  assert.ok(json.data.length >= 1);
});

test('21) SGK - admin lists sgk applications', async () => {
  const { status, json } = await request('/sgk/applications', { token: adminToken });
  assert.equal(status, 200);
  assert.ok(Array.isArray(json.data));
});

test('22) Evaluation - advisor upserts evaluation and completes application', async () => {
  const { status, json } = await request(`/evaluations/application/${applicationId}`, {
    method: 'POST',
    token: advisorToken,
    body: {
      commissionQ1: true, commissionQ2: true, commissionQ3: true, commissionQ4: true,
      gradeInterest: 90, gradeAttendance: 100, gradeLearning: 90, gradeResponsibility: 90,
      gradeEfficiency: 90, gradeDiscipline: 95, gradeTimeMgmt: 90, gradeProblemSolving: 85,
      gradeCommunication: 95, gradeRules: 100, gradeTeamwork: 95, gradeImprovement: 90, gradeIdeas: 85,
      gradeInWords: 'Doksan Iki', workplaceFeedback: 'Basarili', commissionDecision: 'success', interviewScore: 92
    },
  });
  assert.equal(status, 200);
  assert.equal(json.data.commissionDecision, 'success');
  assert.ok(json.data.totalGrade > 0);
  const app = await request(`/applications/${applicationId}`, { token: advisorToken });
  assert.equal(app.json.data.status, 'completed_success');
});

test('23) Unemployment fund - student can submit', async () => {
  const { status, json } = await request('/unemployment-fund', {
    method: 'POST', token: studentToken,
    body: { salaryPaid: 2500, bankName: 'Ziraat', iban: 'TR000000000000000000000001', reason: 'Test' }
  });
  assert.equal(status, 201);
  assert.equal(json.data.requestType, 'unemployment_fund');
});

test('24) Docs endpoint returns openapi spec', async () => {
  const { status, json } = await request('/docs');
  assert.equal(status, 200);
  assert.equal(json.openapi, '3.0.3');
});

test('25) Auth refresh - yeni access token uretir', async () => {
  const login = await loginAs('admin@beun.edu.tr', 'admin123');
  const { status, json } = await request('/auth/refresh', { method: 'POST', body: { refreshToken: login.json.data.refreshToken } });
  assert.equal(status, 200);
  assert.ok(json.data.accessToken);
  const me = await request('/auth/me', { token: json.data.accessToken });
  assert.equal(me.status, 200);
});

test('26) SGK process - admin updates status and notifies student', async () => {
  const list = await request('/sgk/applications', { token: adminToken });
  assert.equal(list.status, 200);
  // application artik tamamlanmis olabilir, yine de SGK islemi teknik olarak calismali
  const { status, json } = await request(`/sgk/applications/${applicationId}/process`, {
    method: 'POST', token: adminToken,
    body: { sgkEntryNo: 'SGK-TEST-001', sgkEntryDate: '2026-06-25', startInternship: true },
  });
  assert.equal(status, 200);
  assert.equal(json.data.sgkStatus, 'completed');
  assert.equal(json.data.status, 'ongoing');
});

test('27) Notifications - unread-count and read-all', async () => {
  const before = await request('/notifications/unread-count', { token: studentToken });
  assert.equal(before.status, 200);
  assert.ok(typeof before.json.data.count === 'number');
  const { status } = await request('/notifications/read-all', { method: 'PATCH', token: studentToken });
  assert.equal(status, 200);
  const after = await request('/notifications/unread-count', { token: studentToken });
  assert.equal(after.json.data.count, 0);
});

test('30) Bot dogrulamasi - honeypot doldurulursa reddedilir', async () => {
  const challenge = await request('/auth/login-challenge');
  await new Promise((r) => setTimeout(r, 1250));
  const { status, json } = await request('/auth/login', {
    method: 'POST',
    body: { identifier: 'admin@beun.edu.tr', password: 'admin123', challengeToken: challenge.json.data.challengeToken, website: 'bot', formStartedAt: challenge.json.data.issuedAt },
  });
  assert.equal(status, 400);
  assert.ok(['BOT_DETECTED', 'VALIDATION_ERROR'].includes(json.error.code));
});

test('29) Announcements - public list, admin create and pin ordering', async () => {
  const pub = await request('/announcements');
  assert.equal(pub.status, 200);
  assert.ok(Array.isArray(pub.json.data));

  const created = await request('/announcements', {
    method: 'POST', token: adminToken,
    body: { title: 'Yeni Staj Duyurusu', summary: 'Portal uzerinden yapilacak yeni duyuru aciklamasi.', isPinned: true, category: 'haber' },
  });
  assert.equal(created.status, 201);

  const list = await request('/announcements');
  assert.equal(list.status, 200);
  assert.equal(list.json.data[0].isPinned, true);
  assert.equal(list.json.data[0].title, 'Yeni Staj Duyurusu');
});

test('28) Applications export CSV (admin)', async () => {
  const res = await fetch(`${baseUrl}/applications/export/csv`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(res.status, 200);
  const buf = Buffer.from(await res.arrayBuffer());
  const text = buf.toString('utf8');
  assert.ok(text.includes('Ogrenci No'));
  assert.equal(buf[0], 0xEF);
  assert.equal(buf[1], 0xBB);
  assert.equal(buf[2], 0xBF); // UTF-8 BOM
});


// ---- Belge akisi (admin sablon + imzali PDF + sirali onay + isyeri degerlendirme) ----
const samplePdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
let employerToken;

test('31) Document templates - admin uploads a template', async () => {
  const { status, json } = await upload('/document-templates', {
    token: adminToken,
    fields: { code: 'staj_basvuru_formu' },
    fileField: 'file',
    fileBuffer: fs.readFileSync(path.resolve('src/db/seed-templates/stajbasvuruformuvestajsozlesmesi2.pdf')),
    fileName: 'stajbasvuruformuvestajsozlesmesi2.pdf',
  });
  assert.equal(status, 201);
  assert.equal(json.data.code, 'staj_basvuru_formu');
});

test('32) Document steps - template visible to student', async () => {
  const { status, json } = await request('/document-templates/steps', { token: studentToken });
  assert.equal(status, 200);
  const step1 = json.data.find((s) => s.code === 'staj_basvuru_formu');
  assert.equal(step1.hasTemplate, true);
  assert.ok(step1.template.id);
});

test('41) Digital fill - form data comes from student and application records', async () => {
  const { status, json } = await request(`/application-documents/${applicationId}/staj_basvuru_formu/fill-data`, { token: studentToken });
  assert.equal(status, 200);
  assert.equal(json.data.fillable, true);
  assert.equal(json.data.fillMode, 'layout');
  assert.equal(json.data.values.studentFullName, 'Ogrenci Test');
  assert.equal(json.data.values.companyName, 'Test Firma A.Ş.');
  assert.equal(json.data.values.startDate, '06/07/2026');
});

test('42) Digital fill - student can override non-registered fields', async () => {
  const { status, json } = await request(`/application-documents/${applicationId}/staj_basvuru_formu/fill-data`, {
    method: 'PUT', token: studentToken, body: { fatherMother: 'Ahmet / Ayse', companyAddress: 'Yeni Adres No:1' },
  });
  assert.equal(status, 200);
  assert.equal(json.data.values.fatherMother, 'Ahmet / Ayse');
  assert.equal(json.data.values.companyAddress, 'Yeni Adres No:1');

  const forbidden = await request(`/application-documents/${applicationId}/staj_basvuru_formu/fill-data`, {
    method: 'PUT', token: adminToken, body: { companyAddress: 'Admin degisikligi' },
  });
  assert.equal(forbidden.status, 403);
});

test('43) Digital fill - confirmation required before PDF generation', async () => {
  const beforeConfirm = await fetch(`${baseUrl}/application-documents/${applicationId}/staj_basvuru_formu/filled-pdf`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(beforeConfirm.status, 400);
  const err = await beforeConfirm.json();
  assert.equal(err.error.code, 'FORM_NOT_CONFIRMED');

  const confirmed = await request(`/application-documents/${applicationId}/staj_basvuru_formu/confirm-form`, {
    method: 'POST', token: studentToken,
  });
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.json.data.confirmed, true);

  const res = await fetch(`${baseUrl}/application-documents/${applicationId}/staj_basvuru_formu/filled-pdf`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/pdf');
  const buf = Buffer.from(await res.arrayBuffer());
  assert.equal(buf.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(buf.length > 100000);

  // yeni bir duzenleme onayi sifirlar
  const edited = await request(`/application-documents/${applicationId}/staj_basvuru_formu/fill-data`, {
    method: 'PUT', token: studentToken, body: { fatherMother: 'Ahmet / Ayse' },
  });
  assert.equal(edited.status, 200);
  assert.equal(edited.json.data.confirmed, false);
  await request(`/application-documents/${applicationId}/staj_basvuru_formu/confirm-form`, { method: 'POST', token: studentToken });
});

test('44) Digital fields - step-specific fields and DB defaults', async () => {
  const diary = await request(`/application-documents/${applicationId}/staj_defteri/fill-data`, { token: studentToken });
  assert.equal(diary.status, 200);
  assert.equal(diary.json.data.editableBy, 'student');
  assert.equal(diary.json.data.values.diaryStudentFullName, 'Ogrenci Test');
  assert.equal(diary.json.data.values.diaryCompanyName, 'Test Firma A.Ş.');
  assert.ok(diary.json.data.fields.some((f) => f.key === 'diarySupervisor'));

  const receipt = await request(`/application-documents/${applicationId}/staj_dosyalari_teslim_tutanagi/fill-data`, { token: studentToken });
  assert.equal(receipt.status, 200);
  assert.equal(receipt.json.data.values.receiptHandoverName, 'Ogrenci Test');
  assert.ok(receipt.json.data.fields.some((f) => f.key === 'receiptReceiverName'));
});

test('33) Application documents - step 2 is locked before step 1', async () => {
  const res = await upload(`/application-documents/${applicationId}/sgk_giris_belgesi/upload-signed`, {
    token: sgkToken, fileField: 'signedFile', fileBuffer: samplePdf, fileName: 'imzali.pdf',
  });
  assert.equal(res.status, 400);
  assert.equal(res.json.error.code, 'STEP_LOCKED');
});

test('34) Application documents - student uploads signed PDF for step 1', async () => {
  const res = await upload(`/application-documents/${applicationId}/staj_basvuru_formu/upload-signed`, {
    token: studentToken, fileField: 'signedFile', fileBuffer: samplePdf, fileName: 'imzali.pdf',
  });
  assert.equal(res.status, 200);
  const step1 = res.json.data.steps.find((s) => s.code === 'staj_basvuru_formu');
  assert.equal(step1.status, 'signed_uploaded');
  assert.equal(res.json.data.nextCode, 'staj_basvuru_formu');
});

test('35) Application documents - advisor approves step 1', async () => {
  const { status, json } = await request(`/application-documents/${applicationId}/staj_basvuru_formu/approve`, {
    method: 'POST', token: advisorToken, body: { note: 'Uygun' },
  });
  assert.equal(status, 200);
  assert.equal(json.data.steps.find((s) => s.code === 'staj_basvuru_formu').status, 'approved');
  // SGK adimi sonraki adimlari kilitlemez
  assert.equal(json.data.steps.find((s) => s.code === 'staj_defteri').unlocked, true);
  assert.equal(json.data.nextCode, 'sgk_giris_belgesi');
});

test('36) Application documents - SGK step belongs to SGK responsible and does not block diary', async () => {
  // ogrenci ve danisman SGK adimini yapamaz
  const studentForbidden = await upload(`/application-documents/${applicationId}/sgk_giris_belgesi/upload-signed`, {
    token: studentToken, fileField: 'signedFile', fileBuffer: samplePdf, fileName: 'sgk.pdf',
  });
  assert.equal(studentForbidden.status, 403);
  const advisorForbidden = await request(`/application-documents/${applicationId}/sgk-entry`, {
    method: 'PUT', token: advisorToken,
    body: { sgkEntryNo: '123', sgkEntryDate: '2026-07-06', insuranceType: '5510' },
  });
  assert.equal(advisorForbidden.status, 403);

  // SGK sorumlusu giris bilgilerini kaydeder, onaylar ve PDF yukler
  const entry = await request(`/application-documents/${applicationId}/sgk-entry`, {
    method: 'PUT', token: sgkToken,
    body: { sgkEntryNo: '9988776655', sgkEntryDate: '2026-07-06', insuranceType: '5510 / İşe Giriş' },
  });
  assert.equal(entry.status, 200);
  assert.equal(entry.json.data.values.sgkEntryNo, '9988776655');

  const up = await upload(`/application-documents/${applicationId}/sgk_giris_belgesi/upload-signed`, {
    token: sgkToken, fileField: 'signedFile', fileBuffer: samplePdf, fileName: 'sgk.pdf',
  });
  assert.equal(up.status, 200);

  // SGK onaylanmadan once ogrenci staj defterini yukleyebilir
  const diaryBefore = await upload(`/application-documents/${applicationId}/staj_defteri/upload-signed`, {
    token: studentToken, fileField: 'signedFile', fileBuffer: samplePdf, fileName: 'defter.pdf',
  });
  assert.equal(diaryBefore.status, 200);

  // danisman SGK adimini onaylayamaz
  const forbidden = await request(`/application-documents/${applicationId}/sgk_giris_belgesi/approve`, {
    method: 'POST', token: advisorToken, body: {},
  });
  assert.equal(forbidden.status, 403);
  const ok = await request(`/application-documents/${applicationId}/sgk_giris_belgesi/approve`, {
    method: 'POST', token: sgkToken, body: {},
  });
  assert.equal(ok.status, 200);
  const appDoc = await Application.findById(applicationId);
  assert.equal(appDoc.sgkStatus, 'completed');
  assert.equal(appDoc.sgkEntryNo, '9988776655');
});

test('37) Application documents - diary approval does not auto-send; student sends employer evaluation', async () => {
  await Application.updateOne({ _id: applicationId }, { $set: { supervisorEmail: 'isyeri@test.com', supervisorName: 'Isyeri Yetkilisi' } });
  const ap = await request(`/application-documents/${applicationId}/staj_defteri/approve`, {
    method: 'POST', token: advisorToken, body: {},
  });
  assert.equal(ap.status, 200);
  assert.equal(ap.json.data.nextCode, 'isyeri_degerlendirme_formu');

  let doc = await ApplicationDocument.findOne({ applicationId, code: 'isyeri_degerlendirme_formu' });
  assert.ok(!doc.employerEmailSentAt);

  // ogrenci "Gonder" butonuyla formu isyeri yetkilisine gonderir; onay yetkisi danismandadir
  const sent = await request(`/application-documents/${applicationId}/send-employer-evaluation`, {
    method: 'POST', token: studentToken,
  });
  assert.equal(sent.status, 200);
  doc = await ApplicationDocument.findOne({ applicationId, code: 'isyeri_degerlendirme_formu' });
  assert.ok(doc.employerEmailSentAt);
  employerToken = doc.employerToken;
  const mail = await EmailOutbox.findOne({ applicationId, documentCode: 'isyeri_degerlendirme_formu' });
  assert.ok(mail);
  assert.ok(mail.link.includes(employerToken));
});

test('38) Employer evaluation - digital fields, confirmation and signed upload', async () => {
  const info = await request(`/public/employer-evaluation/${employerToken}`);
  assert.equal(info.status, 200);
  assert.equal(info.json.data.studentName, 'Ogrenci Test');

  const fill = await request(`/public/employer-evaluation/${employerToken}/fill-data`);
  assert.equal(fill.status, 200);
  assert.equal(fill.json.data.values.evalStudentName, 'Ogrenci Test');
  assert.ok(fill.json.data.fields.some((f) => f.key === 'evalInterest'));

  const saved = await request(`/public/employer-evaluation/${employerToken}/fill-data`, {
    method: 'PUT', body: { evalInterest: '95', evalGradeNumber: '92', evalComments: 'Basarili' },
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.json.data.values.evalInterest, '95');
  assert.equal(saved.json.data.confirmed, false);

  const unconfirmed = await upload(`/public/employer-evaluation/${employerToken}/upload`, {
    fileField: 'signedFile', fileBuffer: samplePdf, fileName: 'isyeri-degerlendirme.pdf',
  });
  assert.equal(unconfirmed.status, 400);
  assert.equal(unconfirmed.json.error.code, 'FORM_NOT_CONFIRMED');

  const confirm = await request(`/public/employer-evaluation/${employerToken}/confirm-form`, { method: 'POST' });
  assert.equal(confirm.status, 200);
  assert.equal(confirm.json.data.confirmed, true);

  const up = await upload(`/public/employer-evaluation/${employerToken}/upload`, {
    fileField: 'signedFile', fileBuffer: samplePdf, fileName: 'isyeri-degerlendirme.pdf',
  });
  assert.equal(up.status, 200);
  assert.equal(up.json.data.status, 'signed_uploaded');

  const bad = await request('/public/employer-evaluation/gecersiz-token-123456');
  assert.equal(bad.status, 404);
});

test('39) Application documents - remaining approvals and final decision', async () => {
  const ap4 = await request(`/application-documents/${applicationId}/isyeri_degerlendirme_formu/approve`, {
    method: 'POST', token: advisorToken, body: {},
  });
  assert.equal(ap4.status, 200);
  assert.equal(ap4.json.data.nextCode, 'staj_dosyalari_teslim_tutanagi');

  const up5 = await upload(`/application-documents/${applicationId}/staj_dosyalari_teslim_tutanagi/upload-signed`, {
    token: studentToken, fileField: 'signedFile', fileBuffer: samplePdf, fileName: 'tutanak.pdf',
  });
  assert.equal(up5.status, 200);

  // final decision before step 5 approval should fail
  const early = await request(`/application-documents/${applicationId}/final-decision`, {
    method: 'POST', token: advisorToken, body: { decision: 'success' },
  });
  assert.equal(early.status, 400);

  const ap5 = await request(`/application-documents/${applicationId}/staj_dosyalari_teslim_tutanagi/approve`, {
    method: 'POST', token: advisorToken, body: {},
  });
  assert.equal(ap5.status, 200);
  assert.equal(ap5.json.data.nextCode, 'final_decision');

  const fin = await request(`/application-documents/${applicationId}/final-decision`, {
    method: 'POST', token: advisorToken, body: { decision: 'success', note: 'Tebrikler' },
  });
  assert.equal(fin.status, 200);
  assert.equal(fin.json.data.application.status, 'completed_success');
});

test('45) Application documents - queue scoping for SGK responsible and advisor', async () => {
  const sgkQueue = await request('/application-documents/queue', { token: sgkToken });
  assert.equal(sgkQueue.status, 200);
  assert.ok(sgkQueue.json.data.every((d) => d.documentCode === 'sgk_giris_belgesi'));

  const advisorQueue = await request('/application-documents/queue', { token: advisorToken });
  assert.equal(advisorQueue.status, 200);
  assert.ok(advisorQueue.json.data.every((d) => d.documentCode !== 'sgk_giris_belgesi'));
});

test('40) Application documents - signed file download requires access', async () => {
  const res = await fetch(`${baseUrl}/application-documents/${applicationId}/staj_defteri/file`, {
    headers: { Authorization: `Bearer ${advisorToken}` },
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/pdf');

  const anon = await fetch(`${baseUrl}/application-documents/${applicationId}/staj_defteri/file`);
  assert.equal(anon.status, 401);
});

