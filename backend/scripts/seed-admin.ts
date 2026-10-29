import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../src/models.js';

// Explicit provisioning command; never run automatically during API startup.
try {
  const input = z.object({
    SEED_ADMIN_EMAIL: z.email().transform((email) => email.toLowerCase()),
    SEED_ADMIN_PASSWORD: z.string().min(1).max(100),
    MONGODB_URI: z.string().min(1),
  }).parse(process.env);
  const local = process.argv.includes('--local');
  if (local && process.env.NODE_ENV === 'production') throw new Error('Local provisioning is for development only.');
  const uri = local
    ? 'mongodb://127.0.0.1:27018/firing-pin?replicaSet=firingpin-local'
    : input.MONGODB_URI;
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  await User.init();
  const passwordHash = await bcrypt.hash(input.SEED_ADMIN_PASSWORD, 12);
  const user = await User.findOneAndUpdate(
    { email: input.SEED_ADMIN_EMAIL },
    {
      $set: { passwordHash, role: 'superadmin', isActive: true },
      $setOnInsert: { fullName: 'The Firing Pin Admin' },
      $unset: { refreshHash: 1, resetHash: 1, resetExpires: 1 },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  ).select('+passwordHash');
  if (!await bcrypt.compare(input.SEED_ADMIN_PASSWORD, user!.get('passwordHash'))) {
    throw new Error('Password verification failed.');
  }
  console.log(`Admin account provisioned and password verified in ${local ? 'local development' : 'configured'} database.`);
} catch {
  console.error('Admin provisioning failed. Check seed variables, MongoDB connectivity and database permissions.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
