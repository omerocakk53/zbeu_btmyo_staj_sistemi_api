import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    summary: { type: String, required: true, trim: true },
    body: { type: String, default: '' },
    category: {
      type: String,
      enum: ['duyuru', 'haber', 'bilgilendirme', 'yonetmelik'],
      default: 'duyuru',
    },
    documentNo: { type: String, trim: true },
    publishedAt: { type: Date, default: Date.now },
    isPinned: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true },
    link: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

announcementSchema.index({ isPublished: 1, isPinned: -1, publishedAt: -1 });

export const Announcement = mongoose.model('Announcement', announcementSchema);
