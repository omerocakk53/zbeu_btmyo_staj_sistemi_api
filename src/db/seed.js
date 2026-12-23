import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from './mongoose.js';
import { User } from '../models/User.js';
import { InternshipPeriod } from '../models/InternshipPeriod.js';
import { Company } from '../models/Company.js';

async function seed() {
  await connectDB();

  const existing = await User.countDocuments();
  if (existing > 0) {
    console.log('[seed] Veriler zaten mevcut, atlandi.');
    await disconnectDB();
    return;
  }

  const adminPw = await bcrypt.hash('admin123', 10);
  const userPw = await bcrypt.hash('123456', 10);

  const [admin, advisor] = await User.create([
    {
      role: 'admin',
      email: 'admin@beun.edu.tr',
      passwordHash: adminPw,
      fullName: 'Doç. Dr. Fatih ERDOĞDU',
      tcNo: '11111111110',
      phone: '03723221703',
      department: 'Bilişim Teknolojileri Meslek Yüksekokulu',
      program: 'Yüksekokul Müdürü',
    },
    {
      role: 'advisor',
      email: 'ziya.dirlik@beun.edu.tr',
      passwordHash: userPw,
      fullName: 'Öğr. Gör. Ziya Dirlik',
      tcNo: '22222222220',
      phone: '03722577398',
      department: 'Bilişim Teknolojileri Meslek Yüksekokulu',
      program: 'Bilgisayar Programcılığı Bölüm Staj Danışmanı',
    },
  ]);

  const student = await User.create({
    role: 'student',
    email: 'ege.can@std.beun.edu.tr',
    passwordHash: userPw,
    fullName: 'Ege Can Yılmaz',
    tcNo: '32145698710',
    studentNo: '241103021',
    gender: 'Erkek',
    phone: '05431234567',
    birthDate: '2004-05-14',
    birthPlace: 'Zonguldak',
    department: 'Bilişim Teknolojileri Meslek Yüksekokulu',
    program: 'Bilgisayar Programcılığı',
    classYear: 2,
    address: 'Kavaklık Mah. Çayır Sok. No:14 D:3',
    city: 'Zonguldak',
    district: 'Kdz. Ereğli',
  });

  await InternshipPeriod.create({
    title: '2026 Yaz Dönemi Zorunlu Stajı',
    academicYear: '2025-2026',
    startDate: '2026-07-06',
    endDate: '2026-08-18',
    deadline: '2026-06-20',
    isActive: true,
  });

  await Company.create([
    {
      name: 'ERDEMİR - Ereğli Demir ve Çelik Fabrikaları T.A.Ş.',
      sector: 'Endüstri & Bilişim / Otomasyon',
      taxNo: '3450012398',
      city: 'Zonguldak',
      district: 'Kdz. Ereğli',
      address: 'Uzunkum Cad. No:7 Kdz. Ereğli',
    },
    {
      name: 'ASELSAN Elektronik San. ve Tic. A.Ş.',
      sector: 'Savunma Sanayi & Yazılım',
      taxNo: '0920034567',
      city: 'Ankara',
      district: 'Yenimahalle',
      address: 'Mehmet Akif Ersoy Mah. İstiklal Marşı Cad. No:16',
    },
  ]);

  console.log('[seed] Demo veriler olusturuldu.');
  console.log({ admin: admin.email, advisor: advisor.email, student: student.email });
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('[seed] Hata:', err);
  await disconnectDB();
  process.exit(1);
});
