import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['student', 'advisor', 'admin', 'universitesgksorumlusu'], required: true },
    programCode: { type: String, enum: ['BVA', 'AYG', 'OGP'], trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    fullName: { type: String, required: true, trim: true },
    tcNo: { type: String, trim: true },
    studentNo: { type: String, trim: true },
    gender: { type: String, default: 'Erkek' },
    phone: { type: String, trim: true },
    birthDate: { type: String },
    birthPlace: { type: String },
    fatherName: { type: String },
    motherName: { type: String },
    department: { type: String, default: 'Bilişim Teknolojileri Meslek Yüksekokulu' },
    // program adi programCode'dan otomatik atanir (bkz. users.service / constants PROGRAM_CODES)
    program: { type: String, trim: true },
    classYear: { type: Number, default: 2 },
    address: { type: String },
    city: { type: String, default: 'Zonguldak' },
    district: { type: String, default: 'Kdz. Ereğli' },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  return obj;
};

export const User = mongoose.model('User', userSchema);
