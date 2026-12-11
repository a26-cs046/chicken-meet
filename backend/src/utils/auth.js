import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import InvariantError from '../errors/invariant.error.js';

export function generateAccessToken (payload) {
  return jwt.sign(payload, process.env.ACCESS_TOKEN_KEY, { expiresIn: '3h' });
}

export function generateRefreshToken (payload) {
  return jwt.sign(payload, process.env.REFRESH_TOKEN_KEY, { expiresIn: '7d' });
}

export function verifyRefreshToken (refreshToken) {
  try {
    return jwt.verify(refreshToken, process.env.REFRESH_TOKEN_KEY);
  } catch (error) {
    throw new InvariantError('Invalid or expired token');
  }
}

export async function verifyPassword (password, hashedPassword) {
  const match = await bcrypt.compare(password, hashedPassword);
  return match;
}
