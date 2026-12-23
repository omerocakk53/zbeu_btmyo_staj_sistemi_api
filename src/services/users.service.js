import bcrypt from 'bcrypt';
import * as XLSX from 'xlsx';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { PROGRAM_CODES, PROGRAM_CODE_LIST } from '../utils/constants.js';

function normalizeProgramCode(value) {
  const raw = String(value || '').trim().toUpperCase();
  if (!raw) return '';
  if (raw === 'OYG') return 'OGP'; // kullanici yazimi toleransi
  return raw;
}

function parseImportRows(buffer) {
  // xlsx kutuphanesi CSV'yi de okuyabilir; boylece tirnak/virgul ayrisimi saglam olur.
  const wb = XLSX.read(buffer, { type: 'buffer', raw: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
  // tamamen bos satirlari at
  return rows.filter((row) => Object.values(row).some((v) => String(v).trim() !== ''));
}

export async function listUsers({ role, q }) {
  const filter = {};
  if (role) filter.role = role;
  if (q) {
    filter.$or = [
      { fullName: { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } },
      { studentNo: { $regex: q, $options: 'i' } },
      { tcNo: { $regex: q, $options: 'i' } },
    ];
  }
  const users = await User.find(filter).sort({ role: 1, fullName: 1 });
  return users.map((u) => u.toSafeJSON());
}

export async function getUserById(id) {
  const user = await User.findById(id);
  if (!user) throw new AppError('Kullanici bulunamadi', 404, 'NOT_FOUND');
  return user.toSafeJSON();
}

export async function createUser(payload) {
  const exists = await User.findOne({ email: payload.email.toLowerCase() });
  if (exists) throw new AppError('Bu e-posta ile kayitli kullanici var', 409, 'CONFLICT');

  const data = { ...payload, email: payload.email.toLowerCase() };
  if (data.programCode) {
    data.programCode = normalizeProgramCode(data.programCode);
    data.program = PROGRAM_CODES[data.programCode] || data.program || '';
  }
  const passwordHash = await bcrypt.hash(data.password, 10);
  data.passwordHash = passwordHash;
  delete data.password;
  const user = await User.create(data);
  return user.toSafeJSON();
}

export async function listAdvisors() {
  const advisors = await User.find({ role: 'advisor' }).sort({ fullName: 1 });
  return advisors.map((u) => u.toSafeJSON());
}

export async function deleteUser(id, requesterId) {
  if (String(id) === String(requesterId)) {
    throw new AppError('Kendi hesabinizi silemezsiniz', 400, 'BAD_REQUEST');
  }
  const user = await User.findById(id);
  if (!user) throw new AppError('Kullanici bulunamadi', 404, 'NOT_FOUND');
  if (user.role === 'admin') {
    const adminCount = await User.countDocuments({ role: 'admin' });
    if (adminCount <= 1) throw new AppError('Son admin kullanicisi silinemez', 400, 'BAD_REQUEST');
  }
  await user.deleteOne();
  return { id: String(id), deleted: true };
}

export function getStudentImportTemplate() {
  const headers = [
    'fullName','email','password','studentNo','tcNo','programCode','phone','department','program','classYear','address','city','district','gender','birthDate','birthPlace'
  ];
  const example = [
    'Ad Soyad','ogrenci@std.beun.edu.tr','123456','2300001','11111111111','BVA','05000000000','Bilişim Teknolojileri Meslek Yüksekokulu','Büyük Veri Analistliği','2','Adres','Zonguldak','Merkez','Erkek','2004-01-01','Zonguldak'
  ];
  const bom = '\uFEFF';
  const line = (arr) => arr.map((v) => `"${String(v ?? '').replace(/"/g,'""')}"`).join(',');
  return bom + [line(headers), line(example)].join('\n');
}

export async function bulkImportStudents(file) {
  if (!file) throw new AppError('CSV veya Excel dosyasi yukleyiniz', 400, 'FILE_REQUIRED');
  const rows = parseImportRows(file.buffer, file.originalname);
  if (rows.length === 0) throw new AppError('Dosyada islenecek satir bulunamadi', 400, 'EMPTY_FILE');

  const result = { created: 0, skipped: 0, errors: [], total: rows.length };
  for (let i = 0; i < rows.length; i++) {
    const rowNum = i + 2; // header + 1-based
    const row = rows[i];
    const get = (...keys) => {
      for (const k of keys) {
        if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') return String(row[k]).trim();
      }
      return '';
    };
    const payload = {
      role: 'student',
      fullName: get('fullName', 'adSoyad', 'Ad Soyad'),
      email: get('email', 'eposta', 'E-posta').toLowerCase(),
      password: get('password', 'sifre', 'Şifre') || '123456',
      studentNo: get('studentNo', 'ogrenciNo', 'Öğrenci No'),
      tcNo: get('tcNo', 'tc', 'TC No'),
      programCode: normalizeProgramCode(get('programCode', 'bolumKodu', 'Bölüm Kodu', 'programKodu')),
      phone: get('phone', 'telefon', 'Telefon'),
      department: get('department', 'bolum', 'Bölüm') || 'Bilişim Teknolojileri Meslek Yüksekokulu',
      program: get('program', 'programAdi', 'Program'),
      classYear: get('classYear', 'sinif', 'Sınıf'),
      address: get('address', 'adres', 'Adres'),
      city: get('city', 'il', 'İl'),
      district: get('district', 'ilce', 'İlçe'),
      gender: get('gender', 'cinsiyet', 'Cinsiyet'),
      birthDate: get('birthDate', 'dogumTarihi', 'Doğum Tarihi'),
      birthPlace: get('birthPlace', 'dogumYeri', 'Doğum Yeri'),
    };

    if (!payload.fullName || !payload.email) {
      result.skipped++;
      result.errors.push({ row: rowNum, message: 'Ad soyad veya e-posta eksik' });
      continue;
    }
    if (!PROGRAM_CODE_LIST.includes(payload.programCode)) {
      result.skipped++;
      result.errors.push({ row: rowNum, email: payload.email, message: `Gecersiz bolum kodu (${payload.programCode || 'bos'}). Gecerli: BVA, AYG, OGP` });
      continue;
    }
    // program alani programCode'a gore otomatik atanir
    payload.program = PROGRAM_CODES[payload.programCode] || payload.program || '';
    if (payload.password.length < 6) {
      result.skipped++;
      result.errors.push({ row: rowNum, email: payload.email, message: 'Sifre en az 6 karakter olmali' });
      continue;
    }

    const exists = await User.findOne({ email: payload.email });
    if (exists) {
      result.skipped++;
      result.errors.push({ row: rowNum, email: payload.email, message: 'Bu e-posta zaten kayitli' });
      continue;
    }

    const passwordHash = await bcrypt.hash(payload.password, 10);
    delete payload.password;
    if (payload.classYear) payload.classYear = Number(payload.classYear);
    await User.create({ ...payload, passwordHash });
    result.created++;
  }

  return result;
}

