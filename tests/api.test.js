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

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

before(async () => {
  const mongoUri = process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/zbeu_staj_test';
  await mongoose.connect(mongoUri);
  await mongoose.connection.db.dropDatabase();

  // seed minimal test data
  const adminPw = await bcrypt.hash('admin123', 10);
  const userPw = await bcrypt.hash('123456', 10);
  await User.create([
    { role: 'admin', email: 'admin@beun.edu.tr', passwordHash: adminPw, fullName: 'Admin Test' },
    { role: 'advisor', email: 'advisor@beun.edu.tr', passwordHash: userPw, fullName: 'Advisor Test' },
    { role: 'student', email: 'ogrenci@std.beun.edu.tr', passwordHash: userPw, fullName: 'Ogrenci Test', studentNo: '241103021', tcNo: '32145698710' },
  ]);
  await InternshipPeriod.create({
    title: '2026 Yaz Donemi', academicYear: '2025-2026',
    startDate: '2026-07-06', endDate: '2026-08-18', deadline: '2026-06-20', isActive: true,
  });
  await Company.create({ name: 'Test Firma A.Ş.', city: 'Zonguldak', sector: 'Yazilim' });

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
  assert.equal(json.success, true);
  assert.equal(json.data.status, 'ok');
});

test('2) Login - student basarili', async () => {
  const { status, json } = await request('/auth/login', {
    method: 'POST',
    body: { identifier: 'ogrenci@std.beun.edu.tr', password: '123456' },
  });
  assert.equal(status, 200);
  assert.equal(json.success, true);
  assert.equal(json.data.user.role, 'student');
  assert.ok(json.data.accessToken);
  studentToken = json.data.accessToken;
});

test('3) Login - hatali sifre 401', async () => {
  const { status, json } = await request('/auth/login', {
    method: 'POST',
    body: { identifier: 'ogrenci@std.beun.edu.tr', password: 'yanlis' },
  });
  assert.equal(status, 401);
  assert.equal(json.success, false);
});

test('4) /auth/me - token ile kullanici doner', async () => {
  const { status, json } = await request('/auth/me', { token: studentToken });
  assert.equal(status, 200);
  assert.equal(json.data.email, 'ogrenci@std.beun.edu.tr');
});

test('5) /auth/me - tokensiz 401', async () => {
  const { status } = await request('/auth/me');
  assert.equal(status, 401);
});

test('6) Login - admin', async () => {
  const { status, json } = await request('/auth/login', {
    method: 'POST',
    body: { identifier: 'admin@beun.edu.tr', password: 'admin123' },
  });
  assert.equal(status, 200);
  adminToken = json.data.accessToken;
});

test('7) Users list - admin gorebilir', async () => {
  const { status, json } = await request('/users', { token: adminToken });
  assert.equal(status, 200);
  assert.equal(json.success, true);
  assert.ok(Array.isArray(json.data));
  assert.ok(json.data.length >= 3);
});

test('8) Users list - student goremez (403)', async () => {
  const { status } = await request('/users', { token: studentToken });
  assert.equal(status, 403);
});

test('9) Active period - student gorebilir', async () => {
  const { status, json } = await request('/periods/active', { token: studentToken });
  assert.equal(status, 200);
  assert.equal(json.data.isActive, true);
});

test('10) Companies list', async () => {
  const { status, json } = await request('/companies', { token: studentToken });
  assert.equal(status, 200);
  assert.ok(Array.isArray(json.data));
  assert.ok(json.data.length >= 1);
});

test('11) Utils - calculate-end-date (is gunu hesabi)', async () => {
  const { status, json } = await request('/utils/calculate-end-date', {
    method: 'POST',
    token: studentToken,
    body: { startDate: '2026-07-06', workDays: 30, daysPerWeek: 5 },
  });
  assert.equal(status, 200);
  assert.equal(json.data.startDate, '2026-07-06');
  assert.ok(json.data.endDate); // hesaplanan bitis tarihi
  assert.equal(json.data.totalWorkDays, 30);
  console.log('    hesaplanan bitis:', json.data.endDate, json.data.endDateFormatted);
});
