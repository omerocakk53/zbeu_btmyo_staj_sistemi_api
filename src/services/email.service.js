import { EmailOutbox } from '../models/EmailOutbox.js';
import { env } from '../config/env.js';

// E-posta gonderimi: SMTP tanimli olsa bile su an outbox'a kaydedilir.
// Boylece gelistirme ortaminda e-posta akisi izlenebilir; gercek SMTP entegrasyonu
// EmailOutbox uzerinden sonradan baglanabilir.
export async function sendEmail({ to, subject, text = '', html = '', link = '', applicationId, documentCode = '' }) {
  const record = await EmailOutbox.create({
    to,
    subject,
    text,
    html,
    link,
    status: 'queued',
    applicationId,
    documentCode,
  });
  if (env.nodeEnv !== 'test') {
    console.log(`[email] to=${to} subject="${subject}" link=${link}`);
  }
  return record;
}
