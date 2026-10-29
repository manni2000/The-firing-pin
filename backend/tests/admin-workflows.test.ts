import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

test('admin workflows preserve capacity, financial history and staff permissions', { timeout: 120000 }, async t => {
  const db = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = db.getUri('admin-workflow-tests');
  process.env.JWT_ACCESS_SECRET = 'test-admin-access-secret-at-least-32-characters';
  process.env.JWT_REFRESH_SECRET = 'test-admin-refresh-secret-at-least-32-characters';
  process.env.FRONTEND_URL = 'http://localhost:3000';
  process.env.ADMIN_URL = 'http://localhost:3001';
  process.env.PAYMENT_PROVIDER = 'disabled';
  const { app } = await import('../src/app.js');
  const { Activity, User, Settings, Booking, Payment, Ticket, Refund, Audit, Slot, Content } = await import('../src/models.js');
  const { slotsFor, today, quote } = await import('../src/services/core.js');
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
    const admin = await User.create({ fullName: 'Test Admin', email: 'admin@example.com', role: 'superadmin', passwordHash: 'test-only' });
    const staff = await User.create({ fullName: 'Test Viewer', email: 'viewer@example.com', role: 'readonly', passwordHash: 'test-only' });
    const cookie = (u: any) => `access=${jwt.sign({ role: u.get('role') }, process.env.JWT_ACCESS_SECRET!, { subject: u.id, issuer: 'thefiringpin' })}`;
    const authorized = cookie(admin), readOnly = cookie(staff);
    const call = (method: 'get' | 'post' | 'put' | 'delete', path: string, body?: any, auth = authorized) => {
      const r = request(app)[method]('/api/v1' + path).set('Cookie', auth).set('Content-Type', 'application/json');
      return body === undefined ? r : r.send(body);
    };
    await Settings.create({ key: 'main', openHour: 13, closeHour: 21, capacity: 2, duration: 60, horizon: 60, cutoffMinutes: 0, guestCheckout: false });
    const experience = await Activity.create({ name: 'Test Precision', slug: 'test-precision', description: 'Test range', basePrice: 200, durationMinutes: 60, minAge: 18, maxParticipants: 2, equipmentCapacity: 2, category: 'Precision', isActive: true, sortOrder: 0 });
    const next = new Date(today() + 'T12:00:00+05:30'); next.setUTCDate(next.getUTCDate() + 1);
    const date = next.toISOString().slice(0, 10);
    const slots = await slotsFor(date);
    await t.test('ten participants can select an activity without a per-activity group cap', async () => {
      const result = await quote([{ activityId: experience.id, quantity: 1 }], date, 10);
      assert.equal(result.totalAmount, 200);
      await assert.rejects(
        quote([{ activityId: experience.id, quantity: 3 }], date, 10),
        /selected activity quantity exceeds available equipment/,
      );
    });
    await t.test('booking offers three fixed IST sessions with participant capacity', async () => {
      assert.deepEqual(slots.map(slot => [
        slot.slotNumber,
        new Date(slot.start.getTime() + 330 * 60000).toISOString().slice(11, 16),
        new Date(slot.end.getTime() + 330 * 60000).toISOString().slice(11, 16),
        slot.remaining,
      ]), [[1, '11:00', '14:00', 2], [2, '15:00', '18:00', 2], [3, '18:00', '20:00', 2]]);
    });
    let bookingId: string;

    await t.test('customer forms create and edit profiles without exposing hashes or allowing staff modification', async () => {
      const input = { fullName: 'Walk-in Guest', email: 'guest@example.com', phone: '9876543210', isActive: true };
      assert.equal((await call('post', '/admin/customers', input, readOnly)).status, 403);
      const created = await call('post', '/admin/customers', { ...input, role: 'superadmin' });
      assert.equal(created.status, 201); assert.equal(created.body.data.role, 'customer');
      assert.equal(created.body.data.passwordHash, undefined);
      assert.equal((await call('put', `/admin/customers/${created.body.data._id}`, { ...input, fullName: 'Updated Guest' })).status, 200);
      assert.equal((await call('put', `/admin/customers/${admin.id}`, input)).status, 404);
      assert.equal((await call('delete', `/admin/customers/${admin.id}`, {})).status, 404);
    });
    const input = () => ({ slotId: String(slots[0]._id), participantCount: 1, activities: [{ activityId: experience.id, quantity: 1 }], guestDetails: { fullName: 'Walk-in Guest', email: 'guest@example.com', phone: '9876543210' }, instructions: 'Test only', acceptTerms: true, marketingConsent: false, requestKey: randomUUID(), paymentReference: 'receipt-test-1', paymentReceived: true, expectedTotal: 200 });
    await t.test('manual booking verifies receipt, links customer, creates payment and ticket atomically', async () => {
      assert.equal((await call('post', '/admin/bookings', input(), readOnly)).status, 403);
      assert.equal((await call('post', '/admin/bookings', { ...input(), expectedTotal: 1 })).status, 409);
      assert.equal((await call('post', '/admin/bookings', { ...input(), paymentReceived: false })).status, 400);
      const created = await call('post', '/admin/bookings', input());
      assert.equal(created.status, 201, JSON.stringify(created.body));
      bookingId = created.body.data._id;
      assert.equal(created.body.data.bookingStatus, 'confirmed');
      assert.equal(created.body.data.paymentStatus, 'paid');
      assert.ok(created.body.data.userId);
      const customers = await call('get', '/admin/customers');
      assert.equal(customers.status, 200);
      const summary = customers.body.data.find((customer: any) => customer._id === created.body.data.userId);
      assert.ok(summary);
      assert.equal(summary.bookingCount, 1);
      assert.equal(summary.participantCount, created.body.data.participantCount);
      assert.equal(summary.totalAmount, 200);
      assert.equal(summary.activities[0].name, 'Test Precision');
      assert.equal(summary.bookings[0]._id, bookingId);
      assert.equal(summary.passwordHash, undefined);
      assert.equal(summary.bookings[0].accessHash, undefined);
      const dashboard = await call('get', '/admin/dashboard');
      assert.equal(dashboard.status, 200);
      assert.ok(dashboard.body.data.recentCustomers.some((customer: any) => customer._id === summary._id));
      const payment = await Payment.findOne({ bookingId });
      assert.equal(payment!.get('provider'), 'offline'); assert.equal(payment!.get('amount'), 20000);
      assert.ok(await Ticket.exists({ bookingId }));
      assert.ok(await Audit.exists({ resourceId: bookingId, action: 'create-manual-booking' }));
      const edit = await call('put', `/admin/bookings/${bookingId}`, { fullName: 'Corrected Guest', email: 'guest@example.com', phone: '9876543210', instructions: 'Updated contact notes', totalAmount: 1, paymentStatus: 'failed' });
      assert.equal(edit.status, 200);
      assert.equal(edit.body.data.guestDetails.fullName, 'Corrected Guest');
      assert.equal(edit.body.data.totalAmount, 200);
      assert.equal(edit.body.data.paymentStatus, 'paid');
    });
    await t.test('duplicate receipt rolls back booking and capacity; full slots reject overbooking', async () => {
      const duplicate = await call('post', '/admin/bookings', input());
      assert.equal(duplicate.status, 409);
      assert.equal(await Booking.countDocuments(), 1);
      assert.equal((await Slot.findById(slots[0]._id))!.get('reserved'), 1);
      assert.equal((await call('post', '/admin/bookings', { ...input(), paymentReference: 'receipt-test-2' })).status, 201);
      assert.equal((await call('post', '/admin/bookings', { ...input(), paymentReference: 'receipt-test-3' })).status, 409);
      assert.equal((await Slot.findById(slots[0]._id))!.get('reserved'), 2);
    });
    await t.test('refund requires paid funds, validates amount and records offline return', async () => {
      assert.equal((await call('post', `/admin/bookings/${bookingId}/refund-request`, { amount: 20001, reason: 'Test refund reason' })).status, 409);
      assert.equal((await call('post', `/admin/bookings/${bookingId}/refund-request`, { amount: 10000, reason: 'Test partial refund' })).status, 409);
      const created = await call('post', `/admin/bookings/${bookingId}/refund-request`, { amount: 20000, reason: 'Customer requested cancellation' });
      assert.equal(created.status, 201);
      const refundId = created.body.data._id;
      assert.equal((await call('post', `/admin/refunds/${refundId}/approve`, {})).status, 400);
      assert.equal((await call('post', `/admin/refunds/${refundId}/approve`, { reference: 'return-receipt-1' }, readOnly)).status, 403);
      assert.equal((await call('post', `/admin/refunds/${refundId}/approve`, { reference: 'return-receipt-1' })).status, 200);
      assert.equal((await Refund.findById(refundId))!.get('status'), 'refunded');
      assert.equal((await Payment.findOne({ bookingId }))!.get('status'), 'refunded');
      const { ticketToken } = await import('../src/services/core.js');
      assert.equal((await call('post', '/admin/check-in', { token: ticketToken(bookingId) })).status, 409);
    });
    await t.test('archive preserves reservations and financial history cannot be deleted', async () => {
      assert.equal((await call('delete', `/admin/activities/${experience.id}`, {}, readOnly)).status, 403);
      assert.equal((await call('delete', `/admin/activities/${experience.id}`, {})).status, 200);
      assert.equal((await Activity.findById(experience.id))!.get('isActive'), false);
      assert.equal(await Booking.countDocuments(), 2);
      assert.equal((await call('delete', `/admin/bookings/${bookingId}`, {})).status, 405);
      assert.equal((await call('delete', `/admin/payments/${(await Payment.findOne({ bookingId }))!.id}`, {})).status, 405);
      assert.equal((await call('post', `/admin/bookings/${bookingId}/cancel`, {})).status, 200);
      assert.equal((await Slot.findById(slots[0]._id))!.get('reserved'), 1);
    });
    await t.test('server search and content deletion respect separate legal policies', async () => {
      const page = await Content.create({ title: 'Test FAQ', slug: 'test-faq', body: 'Test answer', kind: 'faq' });
      const policy = await Content.create({ title: 'Test Policy', slug: 'test-policy', body: 'Test terms', kind: 'legal' });
      assert.equal((await call('get', '/admin/content?search=FAQ')).body.meta.total, 1);
      const list = await call('get', '/admin/content');
      assert.equal(list.body.data.length, 1);
      assert.equal((await call('delete', `/admin/content/${policy.id}`, {})).status, 404);
      assert.equal((await call('delete', `/admin/content/${page.id}`, {})).status, 200);
      assert.ok(await Content.exists({ _id: policy.id }));
      assert.equal((await call('get', '/admin/customers?search=updated')).body.meta.total, 1);
    });
  } finally {
    await mongoose.disconnect();
    await db.stop();
  }
});
