import bcrypt from 'bcrypt';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export async function listUsers({ role, q }) {
  const filter = {};
  if (role) filter.role = role;
  if (q) {
    filter.$or = [
      { fullName: { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } },
      { studentNo: { $regex: q, $options: 'i' } },
      { tcNo: { $regex: q, $options: 'i' } },
    ];
  }
  const users = await User.find(filter).sort({ role: 1, fullName: 1 });
  return users.map((u) => u.toSafeJSON());
}

export async function getUserById(id) {
  const user = await User.findById(id);
  if (!user) throw new AppError('Kullanici bulunamadi', 404, 'NOT_FOUND');
  return user.toSafeJSON();
}

export async function createUser(payload) {
  const exists = await User.findOne({ email: payload.email.toLowerCase() });
  if (exists) throw new AppError('Bu e-posta ile kayitli kullanici var', 409, 'CONFLICT');

  const passwordHash = await bcrypt.hash(payload.password, 10);
  const user = await User.create({
    ...payload,
    email: payload.email.toLowerCase(),
    passwordHash,
  });
  return user.toSafeJSON();
}

export async function listAdvisors() {
  const advisors = await User.find({ role: 'advisor' }).sort({ fullName: 1 });
  return advisors.map((u) => u.toSafeJSON());
}

export async function deleteUser(id, requesterId) {
  if (String(id) === String(requesterId)) {
    throw new AppError('Kendi hesabinizi silemezsiniz', 400, 'BAD_REQUEST');
  }
  const user = await User.findById(id);
  if (!user) throw new AppError('Kullanici bulunamadi', 404, 'NOT_FOUND');
  if (user.role === 'admin') {
    const adminCount = await User.countDocuments({ role: 'admin' });
    if (adminCount <= 1) throw new AppError('Son admin kullanicisi silinemez', 400, 'BAD_REQUEST');
  }
  await user.deleteOne();
  return { id: String(id), deleted: true };
}
