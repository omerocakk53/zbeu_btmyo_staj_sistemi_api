import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import app from '../src/app.js';
import { User } from '../src/models/User.js';
import { InternshipPeriod } from '../src/models/InternshipPeriod.js';
import { Company } from '../src/models/Company.js';

let server;
let baseUrl;
let studentToken;
let adminToken;
let advisorToken;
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
  await User.create({ role: 'student', email: 'ogrenci@std.beun.edu.tr', passwordHash: userPw, fullName: 'Ogrenci Test', studentNo: '241103021', tcNo: '32145698710' });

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
