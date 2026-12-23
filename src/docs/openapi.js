const jsonResp = (description) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiResponse' } } },
});

export const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ZBEU BTMYO Staj Sistemi API',
    version: '1.0.0',
    description: 'Node.js + Express + MongoDB REST API. Tum is/veri mantigi backenddedir. Tum korumali uclarda Bearer JWT gerekir.',
  },
  servers: [{ url: '/api/v1' }],
  tags: [
    { name: 'Auth' }, { name: 'Users' }, { name: 'Periods' }, { name: 'Companies' },
    { name: 'Applications' }, { name: 'Diaries' }, { name: 'Requests' },
    { name: 'Unemployment' }, { name: 'SGK' }, { name: 'Evaluations' },
    { name: 'Notifications' }, { name: 'Documents' }, { name: 'Utils' },
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      ApiResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: { nullable: true },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              details: { type: 'array', items: { type: 'object' } },
            },
          },
        },
      },
      LoginBody: {
        type: 'object', required: ['identifier', 'password'],
        properties: { identifier: { type: 'string', description: 'E-posta, ogrenci no veya TC no' }, password: { type: 'string' } },
      },
      ReviewBody: {
        type: 'object', required: ['action'],
        properties: {
          action: { type: 'string', enum: ['approve', 'return', 'reject'] },
          note: { type: 'string' },
        },
      },
      WorkingDaysBody: {
        type: 'object', required: ['startDate'],
        properties: {
          startDate: { type: 'string', format: 'date', example: '2026-07-06' },
          workDays: { type: 'integer', default: 30 },
          daysPerWeek: { type: 'integer', enum: [5, 6], default: 5 },
        },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': { get: { tags: ['Utils'], summary: 'Saglik kontrolu', security: [], responses: { 200: jsonResp('OK') } } },
    '/docs': { get: { tags: ['Utils'], summary: 'OpenAPI JSON', security: [], responses: { 200: jsonResp('OK') } } },
    '/auth/login-challenge': { get: { tags: ['Auth'], summary: 'Giris oncesi arka plan bot dogrulama challenge tokeni', security: [], responses: { 200: jsonResp('challengeToken + issuedAt') } } },
    '/auth/login': {
      post: {
        tags: ['Auth'], summary: 'Giris yap (rate-limit + bot dogrulamasi: challenge/honeypot/sure)', security: [],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginBody' } } } },
        responses: { 200: jsonResp('accessToken + refreshToken + user'), 401: jsonResp('Hatali bilgi') },
      },
    },
    '/auth/refresh': { post: { tags: ['Auth'], summary: 'Access token yenile', security: [], responses: { 200: jsonResp('Yeni tokenlar'), 401: jsonResp('Gecersiz refresh') } } },
    '/auth/logout': { post: { tags: ['Auth'], summary: 'Cikis', responses: { 200: jsonResp('OK') } } },
    '/auth/me': { get: { tags: ['Auth'], summary: 'Mevcut kullanici', responses: { 200: jsonResp('Kullanici') } } },
    '/users': {
      get: { tags: ['Users'], summary: 'Kullanicilar (admin)', parameters: [{ name: 'role', in: 'query', schema: { type: 'string', enum: ['student','advisor','admin'] } }, { name: 'q', in: 'query', schema: { type: 'string' } }], responses: { 200: jsonResp('Liste'), 403: jsonResp('Yetki yok') } },
      post: { tags: ['Users'], summary: 'Kullanici olustur (admin)', responses: { 201: jsonResp('Kullanici'), 409: jsonResp('Email mevcut') } },
    },
    '/users/advisors': { get: { tags: ['Users'], summary: 'Danisman listesi', responses: { 200: jsonResp('Liste') } } },
    '/users/import-template': { get: { tags: ['Users'], summary: 'Toplu ogrenci yukleme sablonu indir (admin)', responses: { 200: { description: 'CSV sablon' } } } },
    '/users/bulk-import': { post: { tags: ['Users'], summary: 'Toplu ogrenci ice aktar CSV/XLSX (admin)', requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } }, required: ['file'] } } } }, responses: { 200: jsonResp('Ice aktarma sonucu') } } },
    '/users/{id}': { get: { tags: ['Users'], summary: 'Kullanici detayi (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Kullanici') } }, delete: { tags: ['Users'], summary: 'Kullanici sil (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Silindi') } } },
    '/periods/active': { get: { tags: ['Periods'], summary: 'Aktif donem', responses: { 200: jsonResp('Donem') } } },
    '/periods': { get: { tags: ['Periods'], summary: 'Donem listesi (admin)', responses: { 200: jsonResp('Liste') } }, post: { tags: ['Periods'], summary: 'Donem olustur (admin)', responses: { 201: jsonResp('Donem') } } },
    '/periods/{id}': { patch: { tags: ['Periods'], summary: 'Donem guncelle (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Donem') } } },
    '/periods/{id}/activate': { patch: { tags: ['Periods'], summary: 'Donemi aktif et (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Donem') } } },
    '/companies': {
      get: { tags: ['Companies'], summary: 'Firma listesi', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }, { name: 'city', in: 'query', schema: { type: 'string' } }], responses: { 200: jsonResp('Liste') } },
      post: { tags: ['Companies'], summary: 'Firma ekle (admin)', responses: { 201: jsonResp('Firma') } },
    },
    '/companies/{id}': {
      get: { tags: ['Companies'], summary: 'Firma detayi', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Firma') } },
      patch: { tags: ['Companies'], summary: 'Firma guncelle (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Firma') } },
      delete: { tags: ['Companies'], summary: 'Firma sil (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Silindi') } },
    },
    '/applications/me': { get: { tags: ['Applications'], summary: 'Ogrenci kendi basvurusu', responses: { 200: jsonResp('Basvuru') } } },
    '/applications': {
      get: { tags: ['Applications'], summary: 'Basvuru listesi (advisor/admin)', parameters: [{ name: 'status', in: 'query', schema: { type: 'string' } }, { name: 'q', in: 'query', schema: { type: 'string' } }], responses: { 200: jsonResp('Liste') } },
      post: { tags: ['Applications'], summary: 'Basvuru olustur/guncelle (student, multipart/form-data: contractFile, spasFile)', responses: { 201: jsonResp('Olusturuldu'), 200: jsonResp('Guncellendi') } },
    },
    '/applications/{id}': { get: { tags: ['Applications'], summary: 'Basvuru detayi (owner/advisor/admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Basvuru'), 403: jsonResp('Yetki yok') } } },
    '/applications/{id}/review': { post: { tags: ['Applications'], summary: 'Basvuru karari (advisor)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/ReviewBody' } } } }, responses: { 200: jsonResp('Guncellenen basvuru') } } },
    '/applications/{id}/files': { post: { tags: ['Applications'], summary: 'Ek belge yukle (student)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Basvuru') } } },
    '/applications/stats/dashboard': { get: { tags: ['Applications'], summary: 'Dashboard istatistikleri (advisor/admin)', responses: { 200: jsonResp('Sayaclar') } } },
    '/applications/export/csv': { get: { tags: ['Applications'], summary: 'CSV export (admin)', responses: { 200: { description: 'CSV dosyasi (UTF-8 BOM)' } } } },
    '/diaries/my': { get: { tags: ['Diaries'], summary: 'Ogrenci 30 gunluk defteri', responses: { 200: jsonResp('application + logs + completedCount') } } },
    '/diaries/pending': { get: { tags: ['Diaries'], summary: 'Danisman defter listesi', responses: { 200: jsonResp('Liste') } } },
    '/diaries/application/{applicationId}': { get: { tags: ['Diaries'], summary: 'Basvuruya ait defter', parameters: [{ name: 'applicationId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('application + logs') } } },
    '/diaries/{id}': { patch: { tags: ['Diaries'], summary: 'Defter gunu guncelle (student)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Log') } } },
    '/diaries/application/{applicationId}/submit': { post: { tags: ['Diaries'], summary: 'Defteri teslim et (student)', parameters: [{ name: 'applicationId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Basvuru') } } },
    '/requests/me': { get: { tags: ['Requests'], summary: 'Ogrenci talepleri', responses: { 200: jsonResp('Liste') } } },
    '/requests': { get: { tags: ['Requests'], summary: 'Talepler (advisor/admin)', responses: { 200: jsonResp('Liste') } }, post: { tags: ['Requests'], summary: 'Talep olustur (student, multipart destekli)', responses: { 201: jsonResp('Talep') } } },
    '/requests/{id}/review': { post: { tags: ['Requests'], summary: 'Talep onay/red (advisor)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Talep') } } },
    '/unemployment-fund/me': { get: { tags: ['Unemployment'], summary: 'Issizlik fonu kaydi', responses: { 200: jsonResp('application + existingRequest') } } },
    '/unemployment-fund': { post: { tags: ['Unemployment'], summary: 'Issizlik fonu formu gonder (student)', responses: { 201: jsonResp('Talep') } } },
    '/sgk/applications': { get: { tags: ['SGK'], summary: 'SGK basvuru listesi (admin)', responses: { 200: jsonResp('Liste') } } },
    '/sgk/applications/{id}/process': { post: { tags: ['SGK'], summary: 'SGK isleme (admin, multipart)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Basvuru') } } },
    '/evaluations/application/{applicationId}': {
      get: { tags: ['Evaluations'], summary: 'Degerlendirme getir', parameters: [{ name: 'applicationId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Degerlendirme') } },
      post: { tags: ['Evaluations'], summary: 'Ek-3/Ek-4 degerlendirme kaydet (advisor)', parameters: [{ name: 'applicationId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Degerlendirme') } },
    },
    '/notifications': { get: { tags: ['Notifications'], summary: 'Bildirimler', responses: { 200: jsonResp('Liste') } } },
    '/notifications/unread-count': { get: { tags: ['Notifications'], summary: 'Okunmamis sayisi', responses: { 200: jsonResp('{ count }') } } },
    '/notifications/read-all': { patch: { tags: ['Notifications'], summary: 'Tumunu okundu yap', responses: { 200: jsonResp('OK') } } },
    '/notifications/{id}/read': { patch: { tags: ['Notifications'], summary: 'Tek bildirimi okundu yap', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('OK') } } },
    '/documents/contract/{applicationId}': { get: { tags: ['Documents'], summary: 'Sozleşme verisi', parameters: [{ name: 'applicationId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Veri') } } },
    '/documents/official-letter/{applicationId}': { get: { tags: ['Documents'], summary: 'Resmi yazi verisi', parameters: [{ name: 'applicationId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Veri') } } },
    '/documents/diary/{applicationId}': { get: { tags: ['Documents'], summary: 'Defter kitapcigi verisi', parameters: [{ name: 'applicationId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Veri') } } },
    '/documents/unemployment/{applicationId}': { get: { tags: ['Documents'], summary: 'Issizlik fonu formu verisi', parameters: [{ name: 'applicationId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Veri') } } },
    '/utils/calculate-end-date': { post: { tags: ['Utils'], summary: '30 is gunu bitis tarihi hesapla (backend)', requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/WorkingDaysBody' } } } }, responses: { 200: jsonResp('Hesaplanan tarih') } } },
    '/files/{storedName}': { get: { tags: ['Utils'], summary: 'Yuklu dosya indir (DB referans + yetki kontrolu)', parameters: [{ name: 'storedName', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Dosya' }, 403: jsonResp('Yetki yok') } } },
    '/announcements': {
      get: { tags: ['Utils'], summary: 'Yayinlanmis staj duyuru/haberleri (ana sayfa, herkese acik)', parameters: [{ name: 'category', in: 'query', schema: { type: 'string', enum: ['duyuru','haber','bilgilendirme','yonetmelik'] } }, { name: 'limit', in: 'query', schema: { type: 'integer' } }], responses: { 200: jsonResp('Duyuru listesi') } },
      post: { tags: ['Utils'], summary: 'Duyuru ekle (admin)', responses: { 201: jsonResp('Duyuru') } },
    },
    '/announcements/admin/all': { get: { tags: ['Utils'], summary: 'Tum duyurular (admin)', responses: { 200: jsonResp('Liste') } } },
    '/announcements/{id}': {
      get: { tags: ['Utils'], summary: 'Duyuru detayi', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Duyuru') } },
      patch: { tags: ['Utils'], summary: 'Duyuru guncelle (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Duyuru') } },
      delete: { tags: ['Utils'], summary: 'Duyuru sil (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: jsonResp('Silindi') } },
    },
  },
};
