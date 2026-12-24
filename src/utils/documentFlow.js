// Staj belge akisi: adimlar sirayla ilerler. Sablonlari admin yukler.
// filler: belgeyi dijital doldurup imzali PDF yukleyecek taraf
// approver: imzali PDF'i onaylayacak taraf
// blocksAfter: false olan adim sonraki adimlari kilitlemez (SGK sorumlusu paralel calisir)
export const DOCUMENT_STEPS = [
  {
    step: 1,
    code: 'staj_basvuru_formu',
    title: 'İş Yeri Zorunlu Staj Sözleşmesi / Başvuru Formu',
    description: 'Öğrenci ve staj yeri bilgileriniz resmi sözleşme PDF’ine dijital olarak doldurulur. Bilgileri onaylayıp PDF’i indirin, ıslak imzalatın ve taranmış imzalı PDF’i yükleyin.',
    filler: 'student',
    approver: 'advisor',
    required: true,
    blocksAfter: true,
  },
  {
    step: 2,
    code: 'sgk_giris_belgesi',
    title: 'SGK İşe Giriş / Sigorta Belgesi',
    description: 'Bu adım öğrencinin işlemi değildir. Üniversite SGK Sorumlusu SGK giriş numarası, giriş tarihi ve sigorta türünü girer, resmi belgeyi yükleyip onaylar. Staj defteri bu adımı beklemez.',
    filler: 'sgk',
    approver: 'sgk',
    required: true,
    blocksAfter: false,
  },
  {
    step: 3,
    code: 'staj_defteri',
    title: 'Staj Defteri',
    description: '30 iş günü günlük kayıtlarını ve defter bilgi formlarını dijital olarak doldurun, bilgileri onaylayın; resmi defterin çıktısını alıp ıslak imzalattıktan sonra taranmış imzalı PDF’i yükleyin. Danışman onayı sonrası işyeri değerlendirmesini siz göndereceksiniz.',
    filler: 'student',
    approver: 'advisor',
    required: true,
    blocksAfter: true,
  },
  {
    step: 4,
    code: 'isyeri_degerlendirme_formu',
    title: 'İş Yeri Staj Değerlendirme (Puanlama) Formu',
    description: 'Staj defteriniz onaylandıktan sonra "Gönder" butonuyla formu işyeri yetkilisinin e-postasına gönderin. İşyeri yetkilisi puanlama formunu doldurup imzalı PDF’i geri yükler; denetleyen sorumlu danışman hocanızdır.',
    filler: 'employer',
    approver: 'advisor',
    required: true,
    blocksAfter: true,
  },
  {
    step: 5,
    code: 'staj_dosyalari_teslim_tutanagi',
    title: 'Staj Dosyaları Teslim Tutanağı',
    description: 'Teslim tutanağı bilgilerini dijital olarak doldurup onaylayın, çıktısını alıp imzalattıktan sonra taranmış PDF’i yükleyin.',
    filler: 'student',
    approver: 'advisor',
    required: true,
    blocksAfter: true,
  },
  {
    step: 6,
    code: 'final_decision',
    title: 'Nihai Staj Sonucu (Başarılı / Başarısız)',
    description: 'Tüm belgeler ve işyeri değerlendirmesi tamamlandıktan sonra danışman nihai kararı verir.',
    filler: 'advisor',
    approver: 'advisor',
    required: true,
    blocksAfter: true,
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
