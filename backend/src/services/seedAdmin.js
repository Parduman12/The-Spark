import bcrypt from 'bcryptjs';
import { config } from '../config.js';

/** Creates (or updates) the demo staff account from SEED_ADMIN_* settings in backend/.env. */
export async function ensureDemoAdmin(store) {
  const { username, password, name } = config.seedAdmin;
  if (!password || /change-me|your-/i.test(password) || password.length < 10) {
    console.warn('SEED_ADMIN_PASSWORD is missing or too weak (min 10 characters): no demo staff account was created.');
    return null;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  return store.staff.upsert({ username, name, role: 'ID reviewer', passwordHash });
}
