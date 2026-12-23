import mongoose from 'mongoose';
import { env } from '../config/env.js';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongodbUri);
  console.log('[db] MongoDB baglantisi basarili');
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
