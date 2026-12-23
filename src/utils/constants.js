export const ROLES = {
  STUDENT: 'student',
  ADVISOR: 'advisor',
  ADMIN: 'admin',
};

export const APPLICATION_STATUS = {
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  REVISION_REQUESTED: 'revision_requested',
  APPROVED_ADVISOR: 'approved_advisor',
  SGK_APPROVED: 'sgk_approved',
  ONGOING: 'ongoing',
  DIARY_SUBMITTED: 'diary_submitted',
  COMPLETED_SUCCESS: 'completed_success',
  COMPLETED_FAIL: 'completed_fail',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
};

export const REQUEST_TYPE = {
  DATE_CHANGE: 'date_change',
  EXTENSION: 'extension',
  CANCELLATION: 'cancellation',
  SICK_LEAVE: 'sick_leave',
  SPECIAL_LEAVE: 'special_leave',
  DOCUMENT_ADD: 'document_add',
  UNEMPLOYMENT_FUND: 'unemployment_fund',
};

export const REQUEST_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
};

export const COMMISSION_DECISION = {
  SUCCESS: 'success',
  FAIL: 'fail',
  REVISION: 'revision',
};

export const PROGRAM_CODES = {
  BVA: 'Büyük Veri Analistliği',
  AYG: 'Arka Yüz Yazılım Geliştirme',
  OGP: 'Oyun Geliştirme ve Programlama',
};

export const PROGRAM_CODE_LIST = Object.keys(PROGRAM_CODES);

