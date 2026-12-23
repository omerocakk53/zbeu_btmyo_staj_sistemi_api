import { InternshipPeriod } from '../models/InternshipPeriod.js';
import { AppError } from '../utils/AppError.js';

export async function listPeriods() {
  return InternshipPeriod.find().sort({ createdAt: -1 });
}

export async function getActivePeriod() {
  const period = await InternshipPeriod.findOne({ isActive: true }).sort({ createdAt: -1 });
  if (!period) throw new AppError('Aktif staj donemi bulunamadi', 404, 'NOT_FOUND');
  return period;
}

export async function createPeriod(payload) {
  if (payload.isActive) {
    await InternshipPeriod.updateMany({ isActive: true }, { isActive: false });
  }
  return InternshipPeriod.create(payload);
}

export async function updatePeriod(id, payload) {
  const period = await InternshipPeriod.findById(id);
  if (!period) throw new AppError('Donem bulunamadi', 404, 'NOT_FOUND');

  if (payload.isActive === true) {
    await InternshipPeriod.updateMany({ _id: { $ne: id }, isActive: true }, { isActive: false });
  }

  Object.assign(period, payload);
  await period.save();
  return period;
}

export async function activatePeriod(id) {
  const period = await InternshipPeriod.findById(id);
  if (!period) throw new AppError('Donem bulunamadi', 404, 'NOT_FOUND');
  await InternshipPeriod.updateMany({ isActive: true }, { isActive: false });
  period.isActive = true;
  await period.save();
  return period;
}
