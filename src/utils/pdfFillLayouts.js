// Dijital ortamdaki bilgilerle PDF sablonlarinin nasil doldurulacagi tanimi.
// Koordinatlar PDF sayfasinin SOL UST kosesine gore (point) verilir;
// pdf-lib SOL ALT koseyi kullandigi icin islem aninda donusturulur.

export const PDF_FORM_FIELDS = [
  { key: 'studentFullName', label: 'Öğrenci adı ve soyadı', max: 90 },
  { key: 'tcNo', label: 'T.C. kimlik numarası', max: 20 },
  { key: 'studentNo', label: 'Öğrenci numarası', max: 30 },
  { key: 'phone', label: 'Öğrenci telefonu', max: 30 },
  { key: 'academicYear', label: 'Öğretim yılı', max: 30 },
  { key: 'email', label: 'Öğrenci e-posta adresi', max: 90 },
  { key: 'fatherMother', label: 'Baba adı / Anne adı', max: 90 },
  { key: 'birthPlaceDate', label: 'Doğum yeri ve tarihi', max: 90 },
  { key: 'companyName', label: 'Staj yeri (firma) adı', max: 160 },
  { key: 'companyAddress', label: 'Staj yeri adresi', max: 200 },
  { key: 'companySector', label: 'Üretim / hizmet alanı', max: 120 },
  { key: 'companyPhoneEmail', label: 'Staj yeri tel. ve e-posta', max: 120 },
  { key: 'supervisorFullName', label: 'Staj yeri yetkilisi adı soyadı', max: 90 },
  { key: 'supervisorTitle', label: 'Staj yeri yetkilisi görev / unvanı', max: 80 },
  { key: 'supervisorEmail', label: 'Staj yeri yetkilisi e-posta', max: 90 },
  { key: 'startDate', label: 'Staj başlangıç tarihi (GG/AA/YYYY)', max: 20 },
  { key: 'endDate', label: 'Staj bitiş tarihi (GG/AA/YYYY)', max: 20 },
  { key: 'docDate', label: 'Belge tarihi (GG/AA/YYYY)', max: 20 },
  { key: 'advisorName', label: 'Bölüm staj danışmanı adı soyadı', max: 90 },
  { key: 'program', label: 'Bölüm / program', max: 120 },
];

export const PDF_FORM_FIELD_KEYS = PDF_FORM_FIELDS.map((f) => f.key);

// Resmi "İş Yeri Zorunlu Staj Sözleşmesi Formu" (4 sayfa, AcroForm degil, sabit tablo)
export const OFFICIAL_CONTRACT_LAYOUT = {
  id: 'staj_basvuru_formu_official',
  sha256: '075aa93be1bd85810ae85ac9cdda1fd0ff52f3340f7cb7a5786aa3acf418dbf1',
  nameHint: 'stajbasvuruformuvestajsozlesmesi2',
  pages: [
    // Sayfa 1 - Öğrenci bilgileri tablosu
    { field: 'studentFullName', x: 187, y: 276.9, size: 8, maxWidth: 108 },
    { field: 'tcNo', x: 414, y: 276.9, size: 8, maxWidth: 108 },
    { field: 'studentNo', x: 187, y: 288.9, size: 8, maxWidth: 108 },
    { field: 'phone', x: 414, y: 288.9, size: 8, maxWidth: 108 },
    { field: 'academicYear', x: 187, y: 300.8, size: 8, maxWidth: 108 },
    { field: 'email', x: 414, y: 300.8, size: 7, maxWidth: 108 },
    { field: 'fatherMother', x: 187, y: 312.8, size: 7.5, maxWidth: 108 },
    { field: 'birthPlaceDate', x: 414, y: 312.8, size: 7.5, maxWidth: 108 },

    // Sayfa 1 - Staj yeri ve yetkili bilgileri tablosu
    { field: 'companyName', x: 180, y: 399.8, size: 8, maxWidth: 162 },
    { field: 'supervisorFullName', x: 439, y: 399.8, size: 7.5, maxWidth: 83 },
    { field: 'companyAddress', x: 180, y: 411.8, size: 7, maxWidth: 162 },
    { field: 'supervisorTitle', x: 439, y: 411.8, size: 7.5, maxWidth: 83 },
    { field: 'companySector', x: 180, y: 423.8, size: 8, maxWidth: 162 },
    { field: 'supervisorEmail', x: 439, y: 423.8, size: 7, maxWidth: 83 },
    { field: 'companyPhoneEmail', x: 180, y: 435.8, size: 7.5, maxWidth: 162 },
    { field: 'docDate', x: 439, y: 435.8, size: 8, maxWidth: 83 },

    // Sayfa 1 - Tarih / danisman bilgileri
    { field: 'docDate', x: 112, y: 610.8, size: 8, maxWidth: 70 },
    { field: 'advisorName', x: 420, y: 576.2, size: 8, maxWidth: 100 },
    { field: 'docDate', x: 382, y: 587.7, size: 8, maxWidth: 60 },

    // Sayfa 4 - Staj kabul yazisi
    { page: 3, field: 'studentFullName', x: 210, y: 352.8, size: 9, maxWidth: 300 },
    { page: 3, field: 'studentNo', x: 210, y: 366.6, size: 9, maxWidth: 300 },
    { page: 3, field: 'program', x: 210, y: 380.4, size: 9, maxWidth: 300 },
    { page: 3, field: 'letterExtra', x: 82.9, y: 400, size: 8, maxWidth: 440 },
  ],
};

export const PDF_LAYOUTS_BY_CODE = {
  staj_basvuru_formu: [OFFICIAL_CONTRACT_LAYOUT],
};

// AcroForm alan adlarini dijital alan anahtarlarina eslemek icin
export const ACROFORM_KEY_ALIASES = {
  studentfullname: 'studentFullName',
  adi: 'studentFullName',
  adisoyadi: 'studentFullName',
  ogrenciadi: 'studentFullName',
  tcno: 'tcNo',
  tckimlikno: 'tcNo',
  ogrencino: 'studentNo',
  ogrencinumarasi: 'studentNo',
  telefon: 'phone',
  tel: 'phone',
  ogretimyili: 'academicYear',
  eposta: 'email',
  email: 'email',
  babaadianneadi: 'fatherMother',
  dogumyeritarihi: 'birthPlaceDate',
  firmaadi: 'companyName',
  stajyeri: 'companyName',
  sirketadi: 'companyName',
  firmaadresi: 'companyAddress',
  adres: 'companyAddress',
  sektor: 'companySector',
  uretimhizmetalani: 'companySector',
  firmatel: 'companyPhoneEmail',
  firmatelefon: 'companyPhoneEmail',
  telvemail: 'companyPhoneEmail',
  sorumluadi: 'supervisorFullName',
  isyeriyetkilisi: 'supervisorFullName',
  unvan: 'supervisorTitle',
  gorev: 'supervisorTitle',
  sorumlueposta: 'supervisorEmail',
  baslangictarihi: 'startDate',
  baslangic: 'startDate',
  bitistarihi: 'endDate',
  bitis: 'endDate',
  tarih: 'docDate',
  danisman: 'advisorName',
  bolum: 'program',
  program: 'program',
};
