import bcrypt from 'bcrypt';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from './mongoose.js';
import { DocumentTemplate } from '../models/DocumentTemplate.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { InternshipPeriod } from '../models/InternshipPeriod.js';
import { Company } from '../models/Company.js';
import { Application } from '../models/Application.js';
import { DailyLog } from '../models/DailyLog.js';
import { Evaluation } from '../models/Evaluation.js';
import { Request } from '../models/Request.js';
import { Notification } from '../models/Notification.js';
import { Announcement } from '../models/Announcement.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function seedDocumentTemplates(adminId) {
  const srcDir = path.join(__dirname, 'seed-templates');
  const destDir = path.resolve(env.uploadDir, 'templates');
  fs.mkdirSync(destDir, { recursive: true });

  const defs = [
    {
      code: 'staj_basvuru_formu',
      step: 1,
      title: 'İş Yeri Zorunlu Staj Sözleşmesi / Başvuru Formu',
      originalName: 'stajbasvuruformuvestajsozlesmesi2.pdf',
      mimeType: 'application/pdf',
    },
    {
      code: 'staj_defteri',
      step: 3,
      title: 'Staj Defteri',
      originalName: 'staj-defteri.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    },
    {
      code: 'staj_dosyalari_teslim_tutanagi',
      step: 5,
      title: 'Staj Dosyaları Teslim Tutanağı',
      originalName: 'stajdosyalariteslimtutanagi.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    },
  ];

  for (const def of defs) {
    const src = path.join(srcDir, def.originalName);
    if (!fs.existsSync(src)) continue;
    const ext = path.extname(def.originalName).toLowerCase();
    const storedName = `templates_seed_${def.code}${ext}`;
    const dest = path.join(destDir, storedName);
    fs.copyFileSync(src, dest);
    const size = fs.statSync(dest).size;

    const existing = await DocumentTemplate.findOne({ code: def.code });
    if (existing) {
      existing.fileName = storedName;
      existing.originalName = def.originalName;
      existing.mimeType = def.mimeType;
      existing.size = size;
      existing.isActive = true;
      existing.uploadedBy = adminId;
      await existing.save();
    } else {
      await DocumentTemplate.create({
        code: def.code,
        step: def.step,
        title: def.title,
        fileName: storedName,
        originalName: def.originalName,
        mimeType: def.mimeType,
        size,
        version: 1,
        isActive: true,
        uploadedBy: adminId,
      });
    }
  }
  console.log('[seed] Belge sablonlari yuklendi (admin yuklemis gibi).');
}

async function seed() {
  await connectDB();
  const existingAdmin = await User.findOne({ role: 'admin' }).select('_id');
  await seedDocumentTemplates(existingAdmin?._id);
  const existing = await User.countDocuments();
  if (existing > 0) {
    console.log('[seed] Veriler zaten mevcut, atlandi.');
    await disconnectDB();
    return;
  }

  const adminPw = await bcrypt.hash('admin123', 10);
  const userPw = await bcrypt.hash('123456', 10);

  const [admin, advisor, , sgk] = await User.create([
    { role: 'admin', email: 'admin@beun.edu.tr', passwordHash: adminPw, fullName: 'Doç. Dr. Fatih ERDOĞDU', tcNo: '11111111110', phone: '03723221703', department: 'Bilişim Teknolojileri Meslek Yüksekokulu', program: 'Yüksekokul Müdürü' },
    { role: 'advisor', email: 'ziya.dirlik@beun.edu.tr', passwordHash: userPw, fullName: 'Öğr. Gör. Ziya Dirlik', tcNo: '22222222220', phone: '03722577398', department: 'Bilişim Teknolojileri Meslek Yüksekokulu', program: 'Büyük Veri Analistliği', programCode: 'BVA' },
    { role: 'advisor', email: 'gonul.tekce@beun.edu.tr', passwordHash: userPw, fullName: 'Gönül TEKCE', tcNo: '22222222222', phone: '03723221703', department: 'Bilişim Teknolojileri Meslek Yüksekokulu', program: 'Arka Yüz Yazılım Geliştirme', programCode: 'AYG' },
    { role: 'universitesgksorumlusu', email: 'sgk@beun.edu.tr', passwordHash: userPw, fullName: 'Üniversite SGK Sorumlusu', tcNo: '33333333330', phone: '03723221703', department: 'Bilişim Teknolojileri Meslek Yüksekokulu' },
  ]);

  const [s1, s2, s3] = await User.create([
    { role: 'student', email: 'ege.can@std.beun.edu.tr', passwordHash: userPw, fullName: 'Ege Can Yılmaz', tcNo: '32145698710', studentNo: '241103021', gender: 'Erkek', phone: '05431234567', birthDate: '2004-05-14', birthPlace: 'Zonguldak', department: 'Bilişim Teknolojileri Meslek Yüksekokulu', program: 'Büyük Veri Analistliği', programCode: 'BVA', classYear: 2, address: 'Kavaklık Mah. Çayır Sok. No:14 D:3', city: 'Zonguldak', district: 'Kdz. Ereğli' },
    { role: 'student', email: 'zeynep.kaya@std.beun.edu.tr', passwordHash: userPw, fullName: 'Zeynep Kaya', tcNo: '45678912304', studentNo: '241103045', gender: 'Kadın', phone: '05559876543', birthDate: '2004-11-20', birthPlace: 'Ereğli', department: 'Bilişim Teknolojileri Meslek Yüksekokulu', program: 'Arka Yüz Yazılım Geliştirme', programCode: 'AYG', classYear: 2, address: 'Müftü Mah. Uğur Mumcu Cad. No:8', city: 'Zonguldak', district: 'Kdz. Ereğli' },
    { role: 'student', email: 'ahmet.demir@std.beun.edu.tr', passwordHash: userPw, fullName: 'Ahmet Demir', tcNo: '56789123456', studentNo: '231103012', gender: 'Erkek', phone: '05321112233', birthDate: '2003-08-10', birthPlace: 'Karabük', department: 'Bilişim Teknolojileri Meslek Yüksekokulu', program: 'Oyun Geliştirme ve Programlama', programCode: 'OGP', classYear: 2, address: 'Orhanlar Mah. Yalı Cad. No:25', city: 'Zonguldak', district: 'Kdz. Ereğli' },
  ]);

  const period = await InternshipPeriod.create({ title: '2026 Yaz Dönemi Zorunlu Stajı', academicYear: '2025-2026', startDate: '2026-07-06', endDate: '2026-08-18', deadline: '2026-06-20', isActive: true });
  const [erdemir, aselsan, tubitak] = await Company.create([
    { name: 'ERDEMİR - Ereğli Demir ve Çelik Fabrikaları T.A.Ş.', sector: 'Endüstri & Bilişim / Otomasyon', taxNo: '3450012398', sgkNo: '670102030405', phone: '03723293100', email: 'ik@erdemir.com.tr', website: 'https://www.erdemir.com.tr', city: 'Zonguldak', district: 'Kdz. Ereğli', address: 'Uzunkum Cad. No:7 Kdz. Ereğli', employeeCount: 6000 },
    { name: 'ASELSAN Elektronik San. ve Tic. A.Ş.', sector: 'Savunma Sanayi & Yazılım', taxNo: '0920034567', sgkNo: '103429812401', phone: '03125921000', email: 'staj@aselsan.com.tr', website: 'https://www.aselsan.com.tr', city: 'Ankara', district: 'Yenimahalle', address: 'Mehmet Akif Ersoy Mah. İstiklal Marşı Cad. No:16', employeeCount: 9500 },
    { name: 'TÜBİTAK BİLGEM', sector: 'Yazılım ve Siber Güvenlik', taxNo: '8790045612', sgkNo: '410293847561', phone: '02626772000', email: 'bilgem.staj@tubitak.gov.tr', website: 'https://bilgem.tubitak.gov.tr', city: 'Kocaeli', district: 'Gebze', address: 'Barış Mah. Dr. Zeki Acar Cad. No:1', employeeCount: 2500 },
  ]);

  const app1 = await Application.create({
    userId: s1._id, periodId: period._id, advisorId: advisor._id, companyId: erdemir._id,
    startDate: '2026-07-06', endDate: '2026-08-18', workDaysCount: 30, daysPerWeek: 5, worksSaturday: false,
    insuranceType: 'Üniversite tarafından sigortalanmak istiyorum (5510 S.K.)',
    companyName: erdemir.name, companySector: erdemir.sector, companyTaxNo: erdemir.taxNo, companySgkNo: erdemir.sgkNo,
    companyCity: erdemir.city, companyDistrict: erdemir.district, companyAddress: erdemir.address, companyPhone: erdemir.phone, companyEmail: erdemir.email, companyWebsite: erdemir.website,
    internshipDepartment: 'Bilgi Teknolojileri ve Ağ Sistemleri Müdürlüğü',
    companyRepName: 'Murat AKSU', companyRepTitle: 'İnsan Kaynakları Müdürü', companyRepPhone: '03723293110', companyRepEmail: 'maksu@erdemir.com.tr',
    supervisorName: 'Serkan YILMAZ', supervisorTitle: 'Kıdemli Yazılım ve Sistem Mühendisi', supervisorPhone: '03723293155', supervisorEmail: 'syilmaz@erdemir.com.tr',
    status: 'ongoing', sgkStatus: 'completed', sgkEntryNo: 'SGK-2026-6701-8842', sgkEntryDate: '2026-06-25',
  });

  const sampleLogs = [
    [1,'2026-07-06','Bilgi Teknolojileri','İşletmeye oryantasyon eğitimi alındı.','Kurumsal ağ yapısı öğrenildi.'],
    [2,'2026-07-07','Yazılım Geliştirme','Proje mimarisi incelendi, repo klonlandı.','Gitflow ve code review.'],
    [3,'2026-07-08','Veritabanı Yönetimi','PostgreSQL şeması analiz edildi.','SQL JOIN ve indeksleme.'],
  ];
  for (let d=1; d<=30; d++) {
    const s = sampleLogs.find((x)=>x[0]===d);
    await DailyLog.create({ applicationId: app1._id, dayNumber: d, logDate: s?.[1]||'', department: s?.[2]||'', workSummary: s?.[3]||'', learnings: s?.[4]||'' });
  }

  await Application.create({
    userId: s2._id, periodId: period._id, advisorId: advisor._id, companyId: aselsan._id,
    startDate: '2026-07-06', endDate: '2026-08-18', workDaysCount: 30, daysPerWeek: 5,
    companyName: aselsan.name, companySector: aselsan.sector, companyTaxNo: aselsan.taxNo, companyCity: aselsan.city, companyDistrict: aselsan.district, companyAddress: aselsan.address,
    internshipDepartment: 'Aviyonik ve Gömülü Sistemler Yazılım Birimi', supervisorName: 'Burak ÇELİK',
    status: 'submitted', sgkStatus: 'pending',
  });

  const app3 = await Application.create({
    userId: s3._id, periodId: period._id, advisorId: advisor._id, companyId: tubitak._id,
    startDate: '2025-07-07', endDate: '2025-08-19', workDaysCount: 30, daysPerWeek: 5,
    companyName: tubitak.name, companySector: tubitak.sector, companyCity: tubitak.city, companyDistrict: tubitak.district,
    status: 'completed_success', sgkStatus: 'completed', sgkEntryNo: 'SGK-2025-4100-3321', sgkEntryDate: '2025-06-28',
  });

  await Evaluation.create({ applicationId: app3._id, advisorId: advisor._id, totalGrade: 92, gradeInWords: 'Doksan İki', commissionDecision: 'success', workplaceFeedback: 'Başarılı.', interviewScore: 95 });
  await Request.create({ applicationId: app1._id, userId: s1._id, requestType: 'extension', title: '3 İş Günü Staj Uzatma Talebi', reason: 'Proje uzadı.', additionalDays: 3, status: 'pending' });
  await Notification.create([
    { userId: s1._id, title: 'SGK Giriş Bildirgeniz Hazırlandı', message: 'SGK işe giriş bildirgeniz onaylanmıştır.', link: '/student/application' },
    { userId: advisor._id, title: 'Yeni Staj Başvurusu Alındı', message: 'Zeynep Kaya ASELSAN stajı için onay bekliyor.', link: '/advisor/applications' },
    { userId: admin._id, title: 'SGK Giriş İşlemi Bekleyen Başvurular', message: 'Onaylanan staj başvuruları için SGK işlemi bekleniyor.', link: '/admin/sgk' },
  ]);

  await Announcement.create([
    {
      title: '2026 Yaz Dönemi Zorunlu Staj Başvuruları Başladı',
      summary: 'Bilişim Teknolojileri Meslek Yüksekokulu 2026 yaz dönemi zorunlu staj başvuruları staj portalı üzerinden alınmaktadır. Başvuru ve evrak yükleme süresi 20 Haziran 2026 tarihinde sona erer.',
      body: 'Öğrencilerimiz staj başvuru formunu, staj kabul/sozleşme belgelerini ve SGK bilgilendirmelerini portal üzerinden danışmanlarına iletebilirler. Evrakların eksiksiz yüklenmesi onay sürecini hızlandırır.',
      category: 'duyuru', documentNo: 'BTMYO-STJ-2026/01', isPinned: true, createdBy: admin._id,
      publishedAt: new Date('2026-06-01'),
    },
    {
      title: 'Staj Defteri Teslim ve Değerlendirme Takvimi',
      summary: '30 iş gününü tamamlayan öğrencilerimizin günlük staj defterlerini teslim etmeleri ve danışman değerlendirmelerini tamamlamaları gerekmektedir.',
      body: 'Staj defterleri 30 iş günü boyunca her gün kayıt altına alınır. Defter tesliminden sonra danışman değerlendirmesi yapılır ve staj komisyonu kararı öğrenciye bildirilir.',
      category: 'bilgilendirme', documentNo: 'BTMYO-STJ-2026/02', createdBy: admin._id,
      publishedAt: new Date('2026-06-08'),
    },
    {
      title: '3308 Sayılı Kanun Kapsamında İşsizlik Fonu Katkısı Bildirimi',
      summary: 'Staj yapan öğrencilerimiz için işsizlik fonu katkısı formu ve ücret dekontu beyanı portal üzerinden yapılabilmektedir.',
      body: 'İşveren tarafından ödenen ücrete ilişkin dekont ve beyan formu öğrenci panelindeki İşsizlik Fonu bölümünden danışman onayına sunulur.',
      category: 'yonetmelik', documentNo: 'BTMYO-STJ-2026/03', createdBy: advisor._id,
      publishedAt: new Date('2026-06-12'),
    },
  ]);

  console.log('[seed] Demo veriler olusturuldu.');
  console.log({ admin: admin.email, advisor: advisor.email, sgk: sgk.email, student: s1.email });
  await disconnectDB();
}

seed().catch(async (err) => { console.error('[seed] Hata:', err); await disconnectDB(); process.exit(1); });
