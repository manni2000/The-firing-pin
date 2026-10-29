import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../src/models.js';
import { fixedAdmin } from './fixed-admin.js';

// Explicit provisioning command; never run automatically during API startup.
try {
  const input = z.object({
    SEED_ADMIN_EMAIL: z.email().transform((email) => email.toLowerCase()).optional(),
    SEED_ADMIN_PASSWORD: z.string().min(1).max(100).optional(),
    MONGODB_URI: z.string().min(1),
  }).parse(process.env);
  if (Boolean(input.SEED_ADMIN_EMAIL) !== Boolean(input.SEED_ADMIN_PASSWORD)) {
    throw new Error('Provide both seed email and password, or neither to use the fixed admin.');
  }
  const email = input.SEED_ADMIN_EMAIL ?? fixedAdmin.email;
  const local = process.argv.includes('--local');
  if (local && process.env.NODE_ENV === 'production') throw new Error('Local provisioning is for development only.');
  const uri = local
    ? 'mongodb://127.0.0.1:27018/firing-pin?replicaSet=firingpin-local'
    : input.MONGODB_URI;
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  await User.init();
  const passwordHash = input.SEED_ADMIN_PASSWORD
    ? await bcrypt.hash(input.SEED_ADMIN_PASSWORD, 12)
    : fixedAdmin.passwordHash;
  const user = await User.findOneAndUpdate(
    { email },
    {
      $set: { passwordHash, role: 'superadmin', isActive: true },
      $setOnInsert: { fullName: 'The Firing Pin Admin' },
      $unset: { refreshHash: 1, resetHash: 1, resetExpires: 1 },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  ).select('+passwordHash');
  if (input.SEED_ADMIN_PASSWORD
    ? !await bcrypt.compare(input.SEED_ADMIN_PASSWORD, user!.get('passwordHash'))
    : user!.get('passwordHash') !== fixedAdmin.passwordHash) {
    throw new Error('Password verification failed.');
  }
  console.log(`Admin account provisioned and password verified in ${local ? 'local development' : 'configured'} database.`);
} catch {
  console.error('Admin provisioning failed. Check seed variables, MongoDB connectivity and database permissions.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
