import mongoose from 'mongoose';
import { DOCUMENT_STATUS } from '../utils/documentFlow.js';

const applicationDocumentSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true, index: true },
    code: { type: String, required: true },
    step: { type: Number, required: true },
    title: { type: String, required: true },
    filler: { type: String, enum: ['student', 'employer', 'advisor', 'sgk'], default: 'student' },
    approver: { type: String, enum: ['advisor', 'sgk', 'employer', 'advisor_final'], default: 'advisor' },
    required: { type: Boolean, default: true },

    status: {
      type: String,
      enum: Object.values(DOCUMENT_STATUS),
      default: DOCUMENT_STATUS.PENDING,
    },

    // Admin sablonu (o an yuklu olan surumun kopyasi)
    templateId: { type: mongoose.Schema.Types.ObjectId, ref: 'DocumentTemplate' },
    templateFileName: { type: String, default: '' },
    templateOriginalName: { type: String, default: '' },

    // Dijital ortamdan otomatik doldurulan belgeler icin girilen alanlar ve ekran onayi
    formData: { type: mongoose.Schema.Types.Mixed, default: {} },
    formConfirmedAt: { type: Date },
    formConfirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    formConfirmedByRole: { type: String, default: '' },

    // Ogrenci/isyeri tarafindan yuklenen imzali PDF
    signedFile: { type: String, default: '' },
    signedOriginalName: { type: String, default: '' },
    uploadedAt: { type: Date },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // Onay / duzeltme
    approvedAt: { type: Date },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedByRole: { type: String, default: '' },
    reviewNote: { type: String, default: '' },

    // Isyeri degerlendirme adimi (e-posta / token)
    employerToken: { type: String, index: true, sparse: true },
    employerEmail: { type: String, default: '' },
    employerEmailSentAt: { type: Date },
    employerReturnedAt: { type: Date },
  },
  { timestamps: true }
);

applicationDocumentSchema.index({ applicationId: 1, code: 1 }, { unique: true });

export const ApplicationDocument = mongoose.model('ApplicationDocument', applicationDocumentSchema);
