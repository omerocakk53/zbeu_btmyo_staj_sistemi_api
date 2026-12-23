import mongoose from 'mongoose';
import { APPLICATION_STATUS } from '../utils/constants.js';

const applicationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    periodId: { type: mongoose.Schema.Types.ObjectId, ref: 'InternshipPeriod', required: true },
    advisorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },

    internshipType: { type: String, default: 'Zorunlu Yaz Stajı (30 İş Günü)' },
    courseName: { type: String, default: 'STAJ101 - Zorunlu Yaz Stajı (30 İş Günü)' },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    workDaysCount: { type: Number, default: 30 },
    daysPerWeek: { type: Number, enum: [5, 6], default: 5 },
    worksSaturday: { type: Boolean, default: false },
    insuranceType: { type: String, default: 'Üniversite tarafından sigortalanmak istiyorum (5510 S.K.)' },
    nonWorkingDays: { type: Array, default: [] },
    studentNotes: { type: String },

    companyName: { type: String, required: true, trim: true },
    companySector: { type: String },
    companyTaxNo: { type: String },
    companySgkNo: { type: String },
    companyCity: { type: String },
    companyDistrict: { type: String },
    companyAddress: { type: String },
    companyPhone: { type: String },
    companyEmail: { type: String },
    companyWebsite: { type: String },

    internshipDepartment: { type: String },
    companyRepName: { type: String },
    companyRepTitle: { type: String },
    companyRepPhone: { type: String },
    companyRepEmail: { type: String },
    supervisorName: { type: String },
    supervisorTitle: { type: String },
    supervisorPhone: { type: String },
    supervisorEmail: { type: String },

    contractFile: { type: String },
    spasFile: { type: String },
    isgFile: { type: String },

    sgkStatus: { type: String, enum: ['pending', 'processed', 'completed'], default: 'pending' },
    sgkEntryNo: { type: String },
    sgkEntryDate: { type: String },
    sgkDocumentFile: { type: String },

    status: { type: String, enum: Object.values(APPLICATION_STATUS), default: APPLICATION_STATUS.SUBMITTED },
    statusNote: { type: String },
    rejectionReason: { type: String },
  },
  { timestamps: true }
);

export const Application = mongoose.model('Application', applicationSchema);
