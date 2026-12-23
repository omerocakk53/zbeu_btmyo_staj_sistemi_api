import { Company } from '../models/Company.js';
import { AppError } from '../utils/AppError.js';

export async function listCompanies({ q, city } = {}) {
  const filter = {};
  if (q) filter.name = { $regex: q, $options: 'i' };
  if (city) filter.city = { $regex: city, $options: 'i' };
  return Company.find(filter).sort({ name: 1 });
}

export async function getCompanyById(id) {
  const company = await Company.findById(id);
  if (!company) throw new AppError('Firma bulunamadi', 404, 'NOT_FOUND');
  return company;
}

export async function createCompany(payload) {
  return Company.create(payload);
}

export async function updateCompany(id, payload) {
  const company = await Company.findByIdAndUpdate(id, payload, { new: true, runValidators: true });
  if (!company) throw new AppError('Firma bulunamadi', 404, 'NOT_FOUND');
  return company;
}

export async function deleteCompany(id) {
  const company = await Company.findByIdAndDelete(id);
  if (!company) throw new AppError('Firma bulunamadi', 404, 'NOT_FOUND');
  return { deleted: true };
}
