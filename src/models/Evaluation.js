import mongoose from 'mongoose';
import { COMMISSION_DECISION } from '../utils/constants.js';

const evaluationSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true, unique: true },
    advisorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    commissionQ1: { type: Boolean, default: true },
    commissionQ2: { type: Boolean, default: true },
    commissionQ3: { type: Boolean, default: true },
    commissionQ4: { type: Boolean, default: true },

    gradeInterest: { type: Number, default: 85 },
    gradeAttendance: { type: Number, default: 95 },
    gradeLearning: { type: Number, default: 90 },
    gradeResponsibility: { type: Number, default: 85 },
    gradeEfficiency: { type: Number, default: 85 },
    gradeDiscipline: { type: Number, default: 90 },
    gradeTimeMgmt: { type: Number, default: 85 },
    gradeProblemSolving: { type: Number, default: 80 },
    gradeCommunication: { type: Number, default: 90 },
    gradeRules: { type: Number, default: 95 },
    gradeTeamwork: { type: Number, default: 90 },
    gradeImprovement: { type: Number, default: 85 },
    gradeIdeas: { type: Number, default: 85 },

    totalGrade: { type: Number, default: 88 },
    gradeInWords: { type: String, default: '' },
    workplaceFeedback: { type: String, default: '' },
    commissionDecision: { type: String, enum: Object.values(COMMISSION_DECISION), default: COMMISSION_DECISION.SUCCESS },
    interviewScore: { type: Number, default: 90 },
  },
  { timestamps: true }
);

export const Evaluation = mongoose.model('Evaluation', evaluationSchema);
