import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, email: user.email },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

export async function login({ identifier, password }) {
  const user = await User.findOne({
    $or: [{ email: identifier }, { studentNo: identifier }, { tcNo: identifier }],
  });

  if (!user) {
    throw new AppError('Gecersiz kullanici bilgisi veya sifre', 401, 'INVALID_CREDENTIALS');
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    throw new AppError('Gecersiz kullanici bilgisi veya sifre', 401, 'INVALID_CREDENTIALS');
  }

  const accessToken = signAccessToken(user);
  return { accessToken, user: user.toSafeJSON() };
}

export async function getMe(userId) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('Kullanici bulunamadi', 404, 'NOT_FOUND');
  return user.toSafeJSON();
}
