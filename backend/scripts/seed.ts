import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../src/config.js';
import { activityCatalogue } from '../src/activity-catalogue.js';
import { Activity, Settings, Venue } from '../src/models.js';

// Initialize the approved catalogue without overwriting admin changes or reactivating disabled activities.
try {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([Activity.init(), Settings.init(), Venue.init()]);
  let inserted = 0;
  for (const [sortOrder, activity] of activityCatalogue.entries()) {
    const result = await Activity.updateOne(
      { slug: activity.slug },
      { $setOnInsert: { ...activity, sortOrder } },
      { upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    inserted += result.upsertedCount;
  }
  await Settings.updateOne({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true });
  await Venue.updateOne({ slug: 'the-firing-pin' }, { $setOnInsert: { slug: 'the-firing-pin', name: 'The Firing Pin' } }, { upsert: true });
  console.log(`Catalogue ready: ${inserted} activities added; ${await Activity.countDocuments({ isActive: true })} active activities in MongoDB.`);
} catch (error) {
  console.error('Catalogue initialization failed. Check MongoDB connection and database permissions.', { code: (error as { code?: number }).code });
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
