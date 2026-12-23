import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, email: user.email, type: 'access' },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, type: 'refresh' },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
}

export async function login({ identifier, password }) {
  const user = await User.findOne({
    $or: [{ email: identifier }, { studentNo: identifier }, { tcNo: identifier }],
  });

  if (!user) throw new AppError('Gecersiz kullanici bilgisi veya sifre', 401, 'INVALID_CREDENTIALS');

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new AppError('Gecersiz kullanici bilgisi veya sifre', 401, 'INVALID_CREDENTIALS');

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  return { accessToken, refreshToken, user: user.toSafeJSON() };
}

export async function refresh(refreshToken) {
  if (!refreshToken) throw new AppError('Refresh token gerekli', 401, 'UNAUTHORIZED');
  try {
    const payload = jwt.verify(refreshToken, env.jwtRefreshSecret);
    if (payload.type !== 'refresh') throw new Error('bad type');
    const user = await User.findById(payload.sub);
    if (!user) throw new AppError('Kullanici bulunamadi', 404, 'NOT_FOUND');
    return {
      accessToken: signAccessToken(user),
      refreshToken: signRefreshToken(user),
      user: user.toSafeJSON(),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Gecersiz veya suresi dolmus refresh token', 401, 'UNAUTHORIZED');
  }
}

export async function getMe(userId) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('Kullanici bulunamadi', 404, 'NOT_FOUND');
  return user.toSafeJSON();
}
