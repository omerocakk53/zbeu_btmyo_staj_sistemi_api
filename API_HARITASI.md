# ZBEÜ BTMYO Staj Sistemi — Node.js API Haritası

Bu doküman, `ex/` altındaki mevcut Flask (Python) + Jinja monolitik uygulamanın **Node.js + React** mimarisine taşınması için backend (API) tarafının adım adım haritasıdır.

> Kapsam (bu aşama): **Sadece backend API planı**. Frontend (React) bir sonraki aşamada bu API sözleşmesine göre bağlanacaktır.

---

## 1) Mevcut Projenin Analizi (Kaynak: `ex/`)

### 1.1 Teknoloji / Yapı (mevcut)
- **Backend:** Flask (tek dosya `app.py`, ~1.4k satır)
- **Veritabanı:** SQLite (`staj_sistemi.db`), ham SQL sorguları
- **Auth:** Server-side session (`flask.session`), rol bazlı decorator (`role_required`)
- **View:** Jinja2 template'leri (`templates/`)
- **Dosya yükleme:** `werkzeug` ile `static/uploads/` altına PDF/JPG/PNG
- **Belge çıktıları:** HTML print şablonları (sözleşme, resmi yazı, defter, işsizlik formu)
- **Yardımcı API:** `POST /api/calculate-end-date` (iş günü hesaplama)

### 1.2 Roller
| Rol | Açıklama |
|---|---|
| `student` | Başvuru, belge yükleme, defter doldurma, talep, işsizlik formu |
| `advisor` | Başvuru inceleme/onay/ret/iade, talep kararı, defter inceleme, değerlendirme (Ek-3/Ek-4) |
| `admin` | Dashboard, tüm başvurular, SGK işlemleri, dönem/firma/kullanıcı yönetimi, CSV export |

### 1.3 Veri Varlıkları (Tablolar)
- `users` — öğrenci/danışman/admin ortak kullanıcı tablosu
- `internship_periods` — staj dönemleri (aktif dönem)
- `companies` — firma havuzu
- `applications` — staj başvurusu (form + firma + yetkili + dosyalar + SGK + durum)
- `daily_logs` — 30 günlük staj defteri satırları
- `requests` — tarih değişikliği/gün uzatma/iptal/mazeret/belge ekleme/işsizlik fonu talepleri
- `evaluations` — Ek-3 komisyon + Ek-4 işyeri değerlendirme notları
- `notifications` — kullanıcı bildirimleri

### 1.4 İş Akışı (özet)
1. Öğrenci aktif dönemde başvuru oluşturur (`submitted`).
2. Danışman inceler: `approved_advisor` / `revision_requested` / `rejected`.
3. Admin SGK girişi yapar: `sgk_approved` / `ongoing`.
4. Öğrenci 30 günlük defteri doldurur, teslim eder (`diary_submitted`).
5. Danışman Ek-3/Ek-4 değerlendirir: `completed_success` / `completed_fail` / `revision_requested`.
6. Yan akışlar: talepler (uzatma/tarih değişikliği/iptal vb.) ve işsizlik fonu formu.

---

## 2) Hedef Mimari ve Teknoloji Seçimleri

### 2.1 Backend Teknolojileri (önerilen)
| Katman | Seçim | Neden |
|---|---|---|
| Runtime | **Node.js 20 LTS** | Kararlı, uzun destek, ekosistem |
| Dil | **JavaScript (ESM)** *(isteğe bağlı: TypeScript'e geçişe hazır yapı)* | Hızlı başlangıç; modüler yapı TS'e taşınabilir |
| Framework | **Express.js** | Basit, yaygın, middleware ekosistemi güçlü |
| Veritabanı (dev) | **SQLite** (mevcut veriyi korumak için) | Taşınma kolay, sıfır kurulum |
| Veritabanı (prod opsiyon) | **PostgreSQL** | Üretim için daha güvenli/ölçeklenebilir |
| ORM/Query | **Prisma** | Şema-first, migration, tip güvenliği, SQLite/Postgres desteği |
| Auth | **JWT (access + refresh)** + bcrypt | SPA (React) için uygun, stateless API |
| Rate limit | **express-rate-limit** | Login brute-force ve genel API koruması |
| Validation | **Zod** | Şema tabanlı, okunur, controller öncesi temiz doğrulama |
| Dosya yükleme | **Multer** | Express uyumlu, disk storage |
| Güvenlik | **helmet**, **cors**, **express-rate-limit** | Temel HTTP güvenliği |
| Loglama | **pino** (+ pino-http) | Hızlı, yapısal log |
| Hata formatı | Merkezi `AppError` + error middleware | Tutarlı API hata sözleşmesi |
| Dokümantasyon | **Swagger / OpenAPI** (`swagger-ui-express`) | Endpoint sözleşmesi görünür |
| Tarih/saat | **date-fns** | İş günü hesaplama ve formatlama |
| Env | **dotenv** | Ortam yapılandırması |
| Test (sonraki adım) | **Vitest/Jest + Supertest** | Servis/endpoint testleri |

> Not: İlk sürüm SQLite + Prisma ile mevcut veriye yakın başlanır; production'da Postgres'e geçiş Prisma ile düşük maliyetlidir.

### 2.2 Mimari Prensipler
- **Katmanlı / modüler** yapı: `route -> controller -> service -> repository(prisma)`
- Controller'da iş mantığı yok; sadece request/response dönüşümü.
- Service'de iş kuralları (durum geçişleri, yetki kontrolleri, hesaplamalar).
- Validation şemaları route'a girmeden önce `validate` middleware'i ile çalışır.
- Tek tip response formatı ve tek tip hata formatı.
- Rol bazlı erişim `auth` + `requireRole(...)` middleware ile.

---

## 3) Önerilen Klasör Yapısı

```text
api/
├── .env.example
├── package.json
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.js
├── src/
│   ├── app.js                  # express app (middleware'ler, route mount)
│   ├── server.js               # sunucu bootstrap
│   ├── config/
│   │   ├── env.js              # env okuma/varsayılanlar
│   │   ├── cors.js
│   │   └── upload.js           # multer storage & file filter
│   ├── db/
│   │   └── prisma.js           # PrismaClient singleton
│   ├── routes/
│   │   ├── index.js            # /api/v1 router birleştirici
│   │   ├── auth.routes.js
│   │   ├── users.routes.js
│   │   ├── periods.routes.js
│   │   ├── companies.routes.js
│   │   ├── applications.routes.js
│   │   ├── diaries.routes.js
│   │   ├── requests.routes.js
│   │   ├── evaluations.routes.js
│   │   ├── notifications.routes.js
│   │   ├── documents.routes.js
│   │   └── utils.routes.js
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── users.controller.js
│   │   ├── periods.controller.js
│   │   ├── companies.controller.js
│   │   ├── applications.controller.js
│   │   ├── diaries.controller.js
│   │   ├── requests.controller.js
│   │   ├── evaluations.controller.js
│   │   ├── notifications.controller.js
│   │   ├── documents.controller.js
│   │   └── utils.controller.js
│   ├── services/
│   │   ├── auth.service.js
│   │   ├── users.service.js
│   │   ├── periods.service.js
│   │   ├── companies.service.js
│   │   ├── applications.service.js
│   │   ├── diaries.service.js
│   │   ├── requests.service.js
│   │   ├── evaluations.service.js
│   │   ├── notifications.service.js
│   │   ├── documents.service.js
│   │   └── working-days.service.js
│   ├── validators/
│   │   ├── auth.schema.js
│   │   ├── user.schema.js
│   │   ├── period.schema.js
│   │   ├── company.schema.js
│   │   ├── application.schema.js
│   │   ├── diary.schema.js
│   │   ├── request.schema.js
│   │   └── evaluation.schema.js
│   ├── middlewares/
│   │   ├── auth.js             # JWT doğrulama
│   │   ├── requireRole.js      # rol guard
│   │   ├── validate.js         # zod şema doğrulama
│   │   ├── upload.js           # multer instance'ları
│   │   ├── errorHandler.js     # merkezi hata yakalayıcı
│   │   └── notFound.js
│   ├── utils/
│   │   ├── AppError.js
│   │   ├── asyncHandler.js
│   │   ├── response.js         # ok(data, meta) / created(...)
│   │   ├── date.js             # TR tarih formatı, parse
│   │   ├── file.js             # güvenli dosya adı, silme
│   │   ├── pagination.js
│   │   └── constants.js        # enumlar, durumlar
│   └── docs/
│       └── openapi.js          # swagger spec kurulumu
└── uploads/                    # (gitignore) yüklenen dosyalar
```

### 3.1 İsimlendirme / Sorumluluk Kuralları
- `*.routes.js`: sadece endpoint tanımı + middleware zinciri.
- `*.controller.js`: `req`'ten veri al, servisi çağır, response döndür.
- `*.service.js`: iş kuralı, transaction, durum geçişi, bildirim tetikleme.
- `*.schema.js`: Zod `body/params/query` şemaları.
- `utils/constants.js`: status/role/request type gibi sabitler tek yerde.

---

## 4) Ortam Değişkenleri (`.env.example`)

```env
# App
NODE_ENV=development
PORT=4000
API_PREFIX=/api/v1
CORS_ORIGIN=http://localhost:5173

# Auth
JWT_ACCESS_SECRET=change-me-access
JWT_REFRESH_SECRET=change-me-refresh
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Database (SQLite başlangıç)
DATABASE_URL="file:./dev.db"

# Upload
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_MB=16

# Seed / demo
SEED_DEMO_DATA=true
```

---

## 5) Veri Modeli / Durum Haritası

### 5.1 Enum / Sabitler

```js
ROLES = ['student', 'advisor', 'admin']

APPLICATION_STATUS = [
  'draft',
  'submitted',          // Danışman onayı bekliyor
  'revision_requested', // Eksik evrak / düzeltme
  'approved_advisor',   // Müdürlük/SGK bekliyor
  'sgk_approved',       // SGK girildi, staj başlayabilir
  'ongoing',            // Staj devam ediyor
  'diary_submitted',    // Defter teslim edildi
  'completed_success',  // Başarılı
  'completed_fail',     // Başarısız
  'rejected',
  'cancelled'
]

SGK_STATUS = ['pending', 'processed', 'completed']

REQUEST_TYPE = [
  'date_change',
  'extension',
  'cancellation',
  'sick_leave',
  'special_leave',
  'document_add',
  'unemployment_fund'
]

REQUEST_STATUS = ['pending', 'approved', 'rejected']
COMMISSION_DECISION = ['success', 'fail', 'revision']
```

### 5.2 Kritik İlişkiler
- `User (student) 1 - N Application`
- `User (advisor) 1 - N Application`
- `InternshipPeriod 1 - N Application`
- `Company 1 - N Application` (opsiyonel FK)
- `Application 1 - N DailyLog` (30 kayıt)
- `Application 1 - N Request`
- `Application 1 - 1 Evaluation`
- `User 1 - N Notification`

### 5.3 Prisma Model Notları
- Mevcut SQLite kolonlarını koruyacak şekilde `schema.prisma` yazılacak; tablo/kolon adlarını mevcut DB ile uyumlu map'lemek için `@@map` / `@map` kullanılabilir.
- Durum alanları başlangıçta `String` tutulup `constants.js` ile doğrulanabilir; istenirse Prisma enum'a yükseltilir.
- `applications` içindeki dosya alanları (`contractFile`, `spasFile`, `isgFile`, `sgkDocumentFile`) dosya adını tutar; gerçek dosya `uploads/` altında saklanır.

---

## 6) Adım Adım Uygulama Planı

### Aşama 0 — Hazırlık
- [ ] `api/` içinde Node projesini başlat (`package.json`, ESM).
- [ ] Bağımlılıkları kur (express, cors, helmet, dotenv, zod, bcrypt, jsonwebtoken, multer, prisma, pino).
- [ ] `src/app.js` + `src/server.js` iskeletini kur.
- [ ] Ortak middleware'ler: `errorHandler`, `notFound`, `validate`, `auth`, `requireRole`.

### Aşama 1 — Veritabanı Katmanı
- [ ] `schema.prisma` modellerini mevcut tablolara göre yaz.
- [ ] Prisma client singleton (`src/db/prisma.js`).
- [ ] (Opsiyonel) mevcut `ex/staj_sistemi.db` verisini okuma/seed stratejisi belirle.
- [ ] `seed.js` ile demo verileri Node tarafına taşı.

### Aşama 2 — Auth & Kullanıcı
- [ ] `POST /auth/login` (email/student_no/tc_no + password).
- [ ] `GET /auth/me` (JWT'den kullanıcı).
- [ ] `POST /auth/logout` (refresh token stratejisi kullanılacaksa).
- [ ] (Dev) `POST /auth/switch-role` sadece `NODE_ENV=development` için.
- [ ] Şifre hash: `bcrypt`, mevcut werkzeug hash'leri için geçiş stratejisi (ilk girişte rehash veya uyum katmanı).

### Aşama 3 — Çekirdek Domainler
- [ ] Periods CRUD (admin).
- [ ] Companies CRUD/list (admin + başvuru formu için liste).
- [ ] Applications: öğrenci oluştur/güncelle/görüntüle; danışman listele/incele/aksiyon; admin listele.
- [ ] Daily logs: listele, güncelle, teslim et (30 günlük akış).
- [ ] Requests: öğrenci oluştur/listele; danışman listele/aksiyon.
- [ ] Evaluations: danışman oluştur/güncelle, öğrenci/admin görüntüle.

### Aşama 4 — SGK, Bildirim, Dosya, Yardımcılar
- [ ] Admin SGK işlem endpoint'i (dosya yükleme + durum güncelleme + bildirim).
- [ ] Notification listele/okundu işaretle.
- [ ] Upload endpoint'leri ve güvenli dosya indirme.
- [ ] `POST /utils/calculate-end-date` (mevcut mantığın birebir taşınması).
- [ ] CSV export (admin).

### Aşama 5 — Belge Verisi / Dokümantasyon / Sertleştirme
- [ ] Belge endpoint'leri: frontend'in print şablonu basması için **JSON veri** döndür.
- [ ] OpenAPI/Swagger dokümantasyonu.
- [ ] Request validation kapsamını tamamla.
- [ ] Hata sözleşmesi, rate limit, CORS, helmet, log.
- [ ] (Sonraki) entegrasyon testleri.

---

## 7) API Endpoint Haritası

**Base URL:** `/api/v1`  
**Auth:** `Authorization: Bearer <accessToken>` (aksi belirtilmedikçe)  
**Content-Type:** `application/json` (dosya yüklemelerinde `multipart/form-data`)

### 7.1 Standart Response Sözleşmesi

**Başarılı:**
```json
{
  "success": true,
  "data": { },
  "meta": { "page": 1, "limit": 20, "total": 120 }
}
```

**Hata:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Geçersiz istek",
    "details": [{ "field": "email", "message": "Geçerli e-posta giriniz" }]
  }
}
```

---

### 7.2 Auth (`/auth`)

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| POST | `/auth/login` | Public | - | Email/öğrenci no/TC + şifre ile giriş, access+refresh JWT döner (rate limit: 15dk/20 deneme) | `POST /login` |
| POST | `/auth/refresh` | Public (refresh token) | - | Access token yenileme | - (yeni) |
| POST | `/auth/logout` | Private | tümü | Çıkış / refresh iptali | `GET /logout` |
| GET | `/auth/me` | Private | tümü | Oturumdaki kullanıcı profili | `g.user` bağlamı |
| POST | `/auth/switch-role` | Public (sadece dev) | - | Demo rol değiştirme | `GET /switch-role/<role>` |

**POST /auth/login body**
```json
{ "identifier": "241103021", "password": "123456" }
```
**200 response (data)**
```json
{
  "accessToken": "...",
  "refreshToken": "...",
  "user": { "id": 1, "role": "student", "fullName": "...", "email": "..." }
}
```

---

### 7.3 Users (`/users`) — Admin

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| GET | `/users` | Private | admin | Kullanıcı listesi (filtre: `role`, `q`) | `GET /admin/users` |
| GET | `/users/:id` | Private | admin | Kullanıcı detayı | - (yeni) |
| POST | `/users` | Private | admin | Yeni kullanıcı oluştur | `POST /admin/users` |
| PATCH | `/users/:id` | Private | admin | Kullanıcı güncelle | - (yeni) |
| PATCH | `/users/:id/password` | Private | admin/self | Şifre güncelle | - (yeni) |
| GET | `/users/advisors` | Private | student,admin | Danışman listesi (başvuru formu için) | apply formundaki advisor listesi |

**POST /users body (örnek)**
```json
{
  "role": "student",
  "fullName": "Ad Soyad",
  "email": "ogr@std.beun.edu.tr",
  "tcNo": "12345678901",
  "studentNo": "241103099",
  "phone": "05xx",
  "program": "Bilgisayar Programcılığı",
  "password": "123456"
}
```

---

### 7.4 Internship Periods (`/periods`)

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| GET | `/periods` | Private | admin | Tüm dönemler | `GET /admin/periods` |
| GET | `/periods/active` | Private | student,admin | Aktif dönem | dashboard/apply'daki aktif dönem |
| POST | `/periods` | Private | admin | Dönem oluştur | `POST /admin/periods` |
| PATCH | `/periods/:id` | Private | admin | Dönem güncelle | - (yeni) |
| PATCH | `/periods/:id/activate` | Private | admin | Dönemi aktif yap (diğerlerini pasifler) | formdaki `is_active` davranışı |

---

### 7.5 Companies (`/companies`)

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| GET | `/companies` | Private | student,admin | Firma listesi (`q`, `city` filtre) | `GET /admin/companies`, apply formu |
| GET | `/companies/:id` | Private | student,admin | Firma detayı | - (yeni) |
| POST | `/companies` | Private | admin | Firma ekle | `POST /admin/companies` |
| PATCH | `/companies/:id` | Private | admin | Firma güncelle | - (yeni) |
| DELETE | `/companies/:id` | Private | admin | Firma sil (başvurusu yoksa) | - (yeni) |

---

### 7.6 Applications (`/applications`)

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| GET | `/applications/me` | Private | student | Öğrencinin kendi başvurusu (son/aktif) | `GET /student/application` |
| GET | `/applications/me/history` | Private | student | Öğrencinin tüm başvuruları | - (yeni) |
| POST | `/applications` | Private | student | Yeni başvuru oluştur (multipart: contract/spas) | `POST /student/apply` |
| PUT | `/applications/:id` | Private | student | Başvuruyu güncelle (revizyon/draft) | `POST /student/apply` (update branch) |
| GET | `/applications` | Private | advisor,admin | Başvuru listesi (filtre: `status,q,page,limit`) | `/advisor/applications`, `/admin/applications` |
| GET | `/applications/:id` | Private | advisor,admin,owner | Başvuru detayı | `/advisor/application/:id` |
| POST | `/applications/:id/review` | Private | advisor | Onayla / iade et / reddet | `POST /advisor/application/:id/action` |
| POST | `/applications/:id/files` | Private | student (owner) | Eksik belge yükle/güncelle (multipart) | `POST /student/upload-files` |
| GET | `/applications/export` | Private | admin | CSV export | `GET /admin/export/applications` |
| GET | `/applications/stats/dashboard` | Private | advisor,admin | Dashboard sayaçları | advisor/admin dashboard sorguları |

**POST /applications (multipart form-data) alanları**
- `periodId`, `advisorId`, `companyId` (opsiyonel)
- `startDate`, `endDate`, `workDaysCount`, `daysPerWeek`, `worksSaturday`, `insuranceType`, `studentNotes`
- Firma: `companyName`, `companySector`, `companyTaxNo`, `companySgkNo`, `companyCity`, `companyDistrict`, `companyAddress`, `companyPhone`, `companyEmail`, `companyWebsite`
- Yetkili: `internshipDepartment`, `companyRepName/Title/Phone/Email`, `supervisorName/Title/Phone/Email`
- Dosyalar: `contractFile`, `spasFile` (pdf/jpg/png)

**POST /applications/:id/review body**
```json
{ "action": "approve" } 
// veya
{ "action": "return", "note": "Sözleşme imzası eksik" }
// veya
{ "action": "reject", "note": "Uygun bulunmadı" }
```
**İş kuralı:**
- `approve` -> `status=approved_advisor`, öğrenciye bildirim.
- `return` -> `status=revision_requested`, `statusNote=note`, bildirim.
- `reject` -> `status=rejected`, `rejectionReason=note`, bildirim.

---

### 7.7 SGK Yönetimi (`/sgk`) — Admin

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| GET | `/sgk/applications` | Private | admin | SGK bekleyen/işlenen başvurular | `GET /admin/sgk` |
| POST | `/sgk/applications/:id/process` | Private | admin | SGK giriş no/tarih/dosya kaydet, durumu güncelle | `POST /admin/sgk/<id>/process` |

**POST /sgk/applications/:id/process (multipart)**
- `sgkEntryNo` (string, zorunlu)
- `sgkEntryDate` (YYYY-MM-DD)
- `startInternship` (`true/false`) -> `true` ise `ongoing`, değilse `sgk_approved`
- `sgkDocumentFile` (pdf)

**İş kuralı:** SGK kaydı sonrası öğrenciye bildirim gönderilir.

---

### 7.8 Daily Logs / Staj Defteri (`/diaries`)

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| GET | `/diaries/my` | Private | student | Kendi aktif başvurusunun 30 günlük defteri | `GET /student/diary` |
| GET | `/diaries/application/:applicationId` | Private | advisor,admin,owner | Başvuruya ait defter | `GET /advisor/diary/:app_id` |
| PATCH | `/diaries/:logId` | Private | student (owner) | Günlük kaydı güncelle | `POST /student/diary/save` |
| POST | `/diaries/application/:applicationId/submit` | Private | student (owner) | Defteri teslim et | `POST /student/diary/submit` |
| GET | `/diaries/pending` | Private | advisor | Teslim edilen/inceleme bekleyen defter listesi | `GET /advisor/diaries` |

**PATCH /diaries/:logId body**
```json
{
  "logDate": "2026-07-10",
  "department": "Yazılım Geliştirme",
  "workSummary": "Bugün ...",
  "learnings": "Öğrenilenler ..."
}
```

**İş kuralları:**
- Defter kaydı yoksa ilk erişimde 30 boş gün otomatik oluşturulur (mevcut davranış).
- `submit` -> başvuru `diary_submitted` olur, danışmana bildirim gider.
- Sadece başvuru sahibi öğrenci kendi defterini güncelleyebilir.

---

### 7.9 Requests / Talepler (`/requests`)

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| GET | `/requests/me` | Private | student | Öğrencinin talepleri | `GET /student/requests` |
| POST | `/requests` | Private | student | Yeni talep oluştur (multipart destekli) | `POST /student/requests` |
| GET | `/requests` | Private | advisor,admin | Tüm talepler (filtre: `status,type`) | `GET /advisor/requests` |
| GET | `/requests/:id` | Private | advisor,admin,owner | Talep detayı | - (yeni) |
| POST | `/requests/:id/review` | Private | advisor | Talebi onayla/reddet | `POST /advisor/request/:id/action` |

**POST /requests body (örnek - uzatma)**
```json
{
  "applicationId": 12,
  "requestType": "extension",
  "title": "3 İş Günü Uzatma Talebi",
  "reason": "...",
  "additionalDays": 3
}
```

**İş kuralları (onaylandığında):**
- `extension` -> `applications.workDaysCount += additionalDays`
- `date_change` -> `applications.startDate/endDate` güncellenir
- `cancellation` -> `applications.status = 'cancelled'`
- Her karar sonrası öğrenciye bildirim gönderilir.

---

### 7.10 İşsizlik Fonu (`/unemployment-fund`)

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| GET | `/unemployment-fund/me` | Private | student | Kendi başvurusu için mevcut form kaydı | `GET /student/unemployment-fund` |
| POST | `/unemployment-fund` | Private | student | İşsizlik fonu formu + dekont yükle | `POST /student/unemployment-fund` |

> Uygulama notu: Bu akış teknik olarak `requests` tablosuna `request_type='unemployment_fund'` kaydı atar (mevcut davranış). API'de ayrı endpoint sunulup service katmanında `requests` kaydına yazılır.

**POST /unemployment-fund (multipart)**
- `salaryPaid`, `bankName`, `iban`, `reason`
- `salarySlipFile` (pdf), `documentFile` (pdf)

---

### 7.11 Evaluations / Değerlendirme (`/evaluations`)

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| GET | `/evaluations/application/:applicationId` | Private | advisor,admin,owner | Başvurunun değerlendirmesi | evaluate/detail ekranları |
| POST | `/evaluations/application/:applicationId` | Private | advisor | Değerlendirme oluştur/güncelle (upsert) | `POST /advisor/evaluate/:id` |

**POST body (özet)**
```json
{
  "commissionQ1": true,
  "commissionQ2": true,
  "commissionQ3": true,
  "commissionQ4": true,
  "grades": {
    "interest": 95, "attendance": 100, "learning": 95, "responsibility": 90,
    "efficiency": 90, "discipline": 95, "timeMgmt": 90, "problemSolving": 85,
    "communication": 95, "rules": 100, "teamwork": 95, "improvement": 90, "ideas": 85
  },
  "totalGrade": 92.0,
  "gradeInWords": "Doksan İki",
  "workplaceFeedback": "...",
  "commissionDecision": "success",
  "interviewScore": 95
}
```

**İş kuralları:**
- Ortalama not server-side hesaplanır (13 kriter).
- `commissionDecision=success` -> application `completed_success`
- `fail` -> `completed_fail`
- `revision` -> `revision_requested`
- Sonuç sonrası öğrenciye bildirim.

---

### 7.12 Notifications (`/notifications`)

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| GET | `/notifications` | Private | tümü | Bildirim listesi (son N / paginate) | context processor + UI |
| GET | `/notifications/unread-count` | Private | tümü | Okunmamış sayısı | `unread_count` |
| PATCH | `/notifications/read-all` | Private | tümü | Tümünü okundu yap | `POST /notifications/read-all` |
| PATCH | `/notifications/:id/read` | Private | owner | Tek bildirimi okundu yap | - (yeni) |

---

### 7.13 Documents / Belge Verisi (`/documents`)

> React mimarisinde PDF/print çıktısı frontend'de alınacağı için backend bu endpoint'lerde **belgeyi basmaya hazır JSON veri** döner.

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| GET | `/documents/contract/:applicationId` | Private | owner,advisor,admin | Sözleşme formu verisi | `GET /document/contract/:id` |
| GET | `/documents/official-letter/:applicationId` | Private | owner,advisor,admin | Resmi yazı verisi | `GET /document/official-letter/:id` |
| GET | `/documents/diary/:applicationId` | Private | owner,advisor,admin | Defter + ekler verisi (logs + evaluation dahil) | `GET /document/diary/:id` |
| GET | `/documents/unemployment/:applicationId` | Private | owner,advisor,admin | İşsizlik fonu formu verisi | `GET /document/unemployment/:id` |

**Not:** İleride "server-side PDF üret" gerekirse `GET /documents/:type/:id/pdf` eklenebilir (ayrı servis).

---

### 7.14 Utils (`/utils`)

| Method | Endpoint | Auth | Rol | Açıklama | Eski Karşılık |
|---|---|---|---|---|---|
| POST | `/utils/calculate-end-date` | Private | student,advisor,admin | Başlangıç + iş günü + haftalık gün -> bitiş tarihi | `POST /api/calculate-end-date` |
| GET | `/utils/health` | Public | - | Sağlık kontrolü | - (yeni) |

**POST /utils/calculate-end-date body**
```json
{ "startDate": "2026-07-06", "workDays": 30, "daysPerWeek": 5 }
```
**Response data**
```json
{
  "startDate": "2026-07-06",
  "endDate": "2026-08-18",
  "endDateFormatted": "18 Ağustos 2026",
  "totalWorkDays": 30,
  "daysPerWeek": 5,
  "nonWorkingDays": [{ "date": "2026-07-15", "reason": "Resmi Tatil" }]
}
```

---

### 7.15 Dosya Erişimi (Uploads)

| Method | Endpoint | Auth | Rol | Açıklama |
|---|---|---|---|---|
| GET | `/files/:filename` | Private | owner,advisor,admin | Yüklenen dosyayı güvenli indir/görüntüle |

**Kurallar:**
- Dosya adı DB'den doğrulanır; doğrudan path traversal engellenir.
- Sadece ilişkili başvuruya erişim yetkisi olan kullanıcı indirebilir.
- İzin verilen MIME/uzantı: `pdf`, `png`, `jpg`, `jpeg`, `docx` (mevcut kuralla uyumlu).

---

## 8) Dosya Yükleme ve Belge Stratejisi

### 8.1 Upload Akışı
- `multer` disk storage: `uploads/contracts/`, `uploads/spas/`, `uploads/sgk/`, `uploads/requests/`, `uploads/unemployment/`.
- Dosya adı: `{tur}_{userId}_{uuid}.{ext}` (mevcut formata yakın).
- Maksimum boyut: `16 MB`.
- MIME + uzantı whitelist kontrolü.

### 8.2 Belge (Print/PDF) Akışı
- Mevcut sistemde belgeler HTML şablonundan tarayıcı print ile alınıyor.
- Yeni sistemde:
  - **Backend:** belge verisini normalize JSON olarak döner (`/documents/*`).
  - **Frontend (React):** print uyumlu sayfalar bu veriyi render eder; `window.print()` / PDF çıktısı alınır.
- Bu ayrım, belge tasarımını frontend'de özgürce iyileştirir ve API'yi temiz tutar.

---

## 9) Güvenlik, Validasyon ve Hata Yönetimi

### 9.1 Güvenlik
- `helmet()` varsayılan HTTP header güvenliği.
- `cors` sadece izinli origin'e açık (`CORS_ORIGIN`).
- `rate-limit` (özellikle `/auth/login`).
- Şifreler `bcrypt` ile hash'lenir (asla plain text saklanmaz).
- JWT access kısa ömürlü, refresh daha uzun ömürlü.
- Rol guard: `requireRole('admin')` vb.
- Sahiplik kontrolü (student sadece kendi application/diary/request'ine erişir).
- Dosya indirmede yetki + path traversal koruması.

### 9.2 Validasyon (Zod)
- Her `POST/PUT/PATCH` için `body` şeması.
- `:id` parametreleri için `params` şeması (`coerce.number().int().positive()`).
- Liste endpoint'lerinde `query` şeması (`status`, `q`, `page`, `limit`).
- Tarih alanları ISO `YYYY-MM-DD` formatında doğrulanır.

### 9.3 Hata Kodları (öneri)
- `VALIDATION_ERROR` (400)
- `UNAUTHORIZED` (401)
- `FORBIDDEN` (403)
- `NOT_FOUND` (404)
- `CONFLICT` (409) (örn. duplicate email)
- `FILE_TOO_LARGE` (413)
- `INTERNAL_ERROR` (500)

### 9.4 Loglama
- `pino-http` request logu (method, url, status, duration).
- Error middleware beklenmeyen hatayı loglar; istemciye güvenli mesaj döner.

---

## 10) Frontend (React) Entegrasyon Notları (sonraki aşama)

- React tarafı `api/` sözleşmesine göre Axios/Fetch client kullanacak.
- Auth: access token memory/storage stratejisi + refresh interceptor.
- Rol bazlı route guard (student/advisor/admin).
- Mevcut Jinja ekranlarının React karşılıkları:
  - `/student/*` -> Student layout + dashboard/apply/application/diary/requests/unemployment
  - `/advisor/*` -> Advisor layout + dashboard/applications/review/requests/diaries/evaluate
  - `/admin/*` -> Admin layout + dashboard/applications/sgk/periods/companies/users

---

## 11) Endpoint Özeti (Hızlı Bakış)

- **Auth:** 5 endpoint
- **Users:** 6 endpoint
- **Periods:** 5 endpoint
- **Companies:** 5 endpoint
- **Applications:** 9 endpoint
- **SGK:** 2 endpoint
- **Diaries:** 5 endpoint
- **Requests:** 5 endpoint
- **Unemployment Fund:** 2 endpoint
- **Evaluations:** 2 endpoint
- **Notifications:** 4 endpoint
- **Documents:** 4 endpoint
- **Utils/Files:** 3 endpoint

**Toplam:** ~57 endpoint (çekirdek kapsam).

---

## 12) İlk Kodlama Sırası (önerilen sprint)

1. **Sprint 1:** proje iskeleti + config + prisma + auth + users + me
2. **Sprint 2:** periods + companies + applications (student create/list/detail)
3. **Sprint 3:** advisor review + requests + notifications
4. **Sprint 4:** diaries + evaluations + SGK
5. **Sprint 5:** documents data endpoints + export + hardening (validation/rate-limit/swagger)

Bu sıra, frontend'in erken başlayabilmesi için önce auth ve başvuru akışını hazırlar.


---

## 13) Uygulanmış İyileştirmeler

- **Access + Refresh JWT** (`/auth/login`, `/auth/refresh`, `/auth/logout`).
- **Rate limiting:** login 15 dk / 20 deneme, genel API 1 dk / 300 istek.
- **Detaylı OpenAPI 3.0 spec:** `GET /api/v1/docs` (etiketler, şemalar, request/response açıklamaları).
- **Dosya indirme güvenliği:** DB referansı + owner/advisor/admin yetki kontrolü.
- **Demo seed paritesi:** 3 rol, 3 öğrenci, 2 danışman, aktif dönem, firma havuzu, örnek başvuru/defter/talep/değerlendirme/bildirim.
- **Otomatik test seti:** `npm test` (28/28 PASS) — auth/refresh, rol koruması, başvuru, defter, talep yan etkileri, SGK, değerlendirme, işsizlik fonu, CSV BOM, docs.
- **ESLint:** `npm run lint` (0 error, 0 warning).
