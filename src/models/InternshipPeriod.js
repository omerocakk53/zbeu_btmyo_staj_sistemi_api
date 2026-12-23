import mongoose from 'mongoose';

const internshipPeriodSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    academicYear: { type: String, required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    deadline: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const InternshipPeriod = mongoose.model('InternshipPeriod', internshipPeriodSchema);
