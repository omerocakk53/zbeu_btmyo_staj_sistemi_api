import mongoose from 'mongoose';

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sector: { type: String, trim: true },
    taxNo: { type: String, trim: true },
    taxOffice: { type: String, trim: true },
    sgkNo: { type: String, trim: true },
    phone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    website: { type: String, trim: true },
    city: { type: String, trim: true },
    district: { type: String, trim: true },
    address: { type: String, trim: true },
    employeeCount: { type: Number, default: 10 },
    isVerified: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Company = mongoose.model('Company', companySchema);
