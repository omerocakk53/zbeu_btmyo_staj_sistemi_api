import mongoose from 'mongoose';

const emailOutboxSchema = new mongoose.Schema(
  {
    to: { type: String, required: true },
    subject: { type: String, required: true },
    text: { type: String, default: '' },
    html: { type: String, default: '' },
    link: { type: String, default: '' },
    status: { type: String, enum: ['queued', 'sent', 'failed'], default: 'queued' },
    error: { type: String, default: '' },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },
    documentCode: { type: String, default: '' },
  },
  { timestamps: true }
);

export const EmailOutbox = mongoose.model('EmailOutbox', emailOutboxSchema);
