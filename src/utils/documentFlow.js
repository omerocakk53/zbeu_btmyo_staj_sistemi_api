// Staj belge akisi: adimlar sirayla ilerler. Sablonlari admin yukler.
// filler: belgeyi dijital doldurup imzali PDF yukleyecek taraf
// approver: imzali PDF'i onaylayacak taraf
export const DOCUMENT_STEPS = [
  {
    step: 1,
    code: 'staj_basvuru_formu',
    title: 'İş Yeri Zorunlu Staj Sözleşmesi / Başvuru Formu',
    description: 'Öğrenci ve staj yeri bilgileriniz resmi form dijital olarak doldurulur. Oluşan PDF’i indirip çıktısını alın, ıslak imzalatın ve taranmış imzalı PDF’i yükleyin.',
    filler: 'student',
    approver: 'advisor',
    required: true,
  },
  {
    step: 2,
    code: 'sgk_giris_belgesi',
    title: 'SGK İşe Giriş / Sigorta Belgesi',
    description: 'SGK giriş evrakını yükleyin. Üniversite SGK Sorumlusu belgeyi inceleyip onaylar.',
    filler: 'student',
    approver: 'sgk',
    required: true,
  },
  {
    step: 3,
    code: 'staj_defteri',
    title: 'Staj Defteri',
    description: '30 iş günü defterini sistemde dijital doldurun, çıktısını alıp ıslak imzalatın, taranmış imzalı PDF’i yükleyin. Danışman onayı sonrası işyeri değerlendirme formu işyeri sorumlusuna gönderilir.',
    filler: 'student',
    approver: 'advisor',
    required: true,
  },
  {
    step: 4,
    code: 'isyeri_degerlendirme_formu',
    title: 'İş Yeri Staj Değerlendirme (Puanlama) Formu',
    description: 'Staj defteri onaylandığında işyeri sorumlusuna e-posta ile gönderilir. İşyeri sorumlusu doldurup ıslak imzalı PDF’i sisteme geri yükler.',
    filler: 'employer',
    approver: 'advisor',
    required: true,
  },
  {
    step: 5,
    code: 'staj_dosyalari_teslim_tutanagi',
    title: 'Staj Dosyaları Teslim Tutanağı',
    description: 'Teslim tutanağını doldurup imzalattıktan sonra taranmış PDF’i yükleyin.',
    filler: 'student',
    approver: 'advisor',
    required: true,
  },
  {
    step: 6,
    code: 'final_decision',
    title: 'Nihai Staj Sonucu (Başarılı / Başarısız)',
    description: 'Tüm belgeler ve işyeri değerlendirmesi tamamlandıktan sonra danışman nihai kararı verir.',
    filler: 'advisor',
    approver: 'advisor',
    required: true,
  },
];

export const DOCUMENT_STEP_MAP = Object.fromEntries(DOCUMENT_STEPS.map((s) => [s.code, s]));

export const DOCUMENT_STATUS = {
  PENDING: 'pending', // sira bekliyor / belge yuklenmedi
  SIGNED_UPLOADED: 'signed_uploaded', // imzali PDF yuklendi, onay bekliyor
  APPROVED: 'approved',
  REVISION_REQUESTED: 'revision_requested',
};

export const FINAL_DECISION = {
  SUCCESS: 'success',
  FAIL: 'fail',
};
