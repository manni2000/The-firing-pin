import mongoose from 'mongoose';
import { Activity, Audit, Booking, Settings, Slot } from '../models.js';

// One-time business-approved schedule migration; subsequent admin edits remain intact.
export async function applyHourlySchedule() {
  let protectedHours = 0;
  await mongoose.connection.transaction(async session => {
    const config = await Settings.findOne().session(session);
    if (!config || config.get('hourlyScheduleVersion') >= 1) return;
    const before = config.toObject();
    const occupied = await Slot.find({ start: { $gt: new Date() }, reserved: { $gt: 0 } }).session(session);
    // Protect existing half-hour reservations rather than moving or cancelling tickets.
    for (const old of occupied) {
      const start = old.get('start') as Date;
      const local = new Date(start.getTime() + 330 * 60000);
      const hourStart = new Date(start.getTime() - local.getUTCMinutes() * 60000);
      const hourEnd = new Date(hourStart.getTime() + 3600000);
      if (start.getTime() !== hourStart.getTime() || old.get('end').getTime() !== hourEnd.getTime()) {
        await Slot.updateOne({ date: old.get('date'), start: hourStart }, {
          $set: { blocked: true },
          $setOnInsert: { date: old.get('date'), start: hourStart, end: hourEnd, capacity: config.get('capacity'), reserved: 0, reservedBookings: 0 },
        }, { upsert: true, session });
        protectedHours++;
      } else {
        const active = { slotId: old._id, bookingStatus: { $in: ['hold', 'confirmed'] } };
        const count = await Booking.countDocuments(active).session(session);
        await Slot.updateOne({ _id: old._id }, { $set: { reservedBookings: count } }, { session });
        await Booking.updateMany(active, { $set: { bookingCapacityCounted: true } }, { session });
      }
    }
    await Slot.updateMany({ start: { $gt: new Date() }, reserved: 0 }, [{ $set: { end: { $add: ['$start', 3600000] } } }], { session });
    config.set({ duration: 60, buffer: 0, bookingLimit: 4, hourlyScheduleVersion: 1 });
    await config.save({ session });
    await Activity.updateMany({ isActive: true }, { $set: { durationMinutes: 60 } }, { session });
    await Audit.create([{ action: 'hourly-session-policy', resourceType: 'schedule', resourceId: String(config._id), before, after: config.toObject() }], { session });
  });
  return { protectedHours };
}
