import crypto from 'crypto';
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

export function createLoginChallenge() {
  const nonce = crypto.randomBytes(16).toString('hex');
  const issuedAt = Date.now();
  const challengeToken = jwt.sign(
    { type: 'login_challenge', nonce, issuedAt },
    env.jwtAccessSecret,
    { expiresIn: '10m' }
  );
  return { challengeToken, issuedAt };
}

function verifyBotCheck({ challengeToken, website, formStartedAt }) {
  // Honeypot: gercek kullanici bu alani gormez/doldurmaz.
  if (website && String(website).trim().length > 0) {
    throw new AppError('Dogrulama basarisiz. Lutfen sayfayi yenileyip tekrar deneyin.', 400, 'BOT_DETECTED');
  }

  let payload;
  try {
    payload = jwt.verify(challengeToken, env.jwtAccessSecret);
  } catch {
    throw new AppError('Dogrulama suresi doldu. Lutfen tekrar deneyin.', 400, 'INVALID_CHALLENGE');
  }

  if (payload.type !== 'login_challenge') {
    throw new AppError('Gecersiz dogrulama.', 400, 'INVALID_CHALLENGE');
  }

  const now = Date.now();
  const startedAt = Number(formStartedAt);
  const elapsedMs = now - startedAt;

  // Cok hizli gonderim (bot) veya gecersiz zaman damgasi.
  if (!Number.isFinite(startedAt) || startedAt > now + 5000 || elapsedMs < 1200) {
    throw new AppError('Dogrulama basarisiz. Lutfen tekrar deneyin.', 400, 'BOT_DETECTED');
  }

  // Token suresi dolmus/eski form.
  if (now - Number(payload.issuedAt) > 10 * 60 * 1000) {
    throw new AppError('Dogrulama suresi doldu. Lutfen tekrar deneyin.', 400, 'INVALID_CHALLENGE');
  }
}

export async function login({ identifier, password, challengeToken, website, formStartedAt }) {
  verifyBotCheck({ challengeToken, website, formStartedAt });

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
