import mongoose from 'mongoose';

const dailyLogSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true },
    dayNumber: { type: Number, required: true, min: 1, max: 30 },
    logDate: { type: String, default: '' },
    department: { type: String, default: '' },
    workSummary: { type: String, default: '' },
    learnings: { type: String, default: '' },
    supervisorNotes: { type: String, default: '' },
    isApproved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

dailyLogSchema.index({ applicationId: 1, dayNumber: 1 }, { unique: true });

export const DailyLog = mongoose.model('DailyLog', dailyLogSchema);
