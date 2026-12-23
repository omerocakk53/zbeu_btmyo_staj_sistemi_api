import mongoose from 'mongoose';

const documentTemplateSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true },
    step: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    fileName: { type: String, default: '' },
    originalName: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    size: { type: Number, default: 0 },
    version: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const DocumentTemplate = mongoose.model('DocumentTemplate', documentTemplateSchema);
