import mongoose from 'mongoose';
import { REQUEST_STATUS, REQUEST_TYPE } from '../utils/constants.js';

const requestSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    requestType: { type: String, enum: Object.values(REQUEST_TYPE), required: true },
    title: { type: String, required: true, trim: true },
    reason: { type: String, required: true },
    newStartDate: { type: String },
    newEndDate: { type: String },
    additionalDays: { type: Number, default: 0 },
    documentFile: { type: String },

    salaryPaid: { type: Number },
    bankName: { type: String },
    iban: { type: String },
    salarySlipFile: { type: String },

    status: { type: String, enum: Object.values(REQUEST_STATUS), default: REQUEST_STATUS.PENDING },
    advisorResponse: { type: String },
    respondedAt: { type: Date },
  },
  { timestamps: true }
);

export const Request = mongoose.model('Request', requestSchema);
