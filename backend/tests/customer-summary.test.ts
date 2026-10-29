import test from 'node:test';
import assert from 'node:assert/strict';
import { Booking } from '../src/models.js';
import { withCustomerSummaries } from '../src/services/customer-summary.js';

test('customer summaries isolate histories, use the latest reservation and retain signed-up users without bookings', async t => {
  const latest = { _id: 'b2', userId: 'a', activities: [{ name: 'Vector Gel Blaster', quantity: 2, price: 300 }], participantCount: 4, totalAmount: 600, bookingStatus: 'hold', paymentStatus: 'pending' };
  const older = { _id: 'b1', userId: 'a', activities: [], participantCount: 1, totalAmount: 100, bookingStatus: 'confirmed', paymentStatus: 'paid' };
  const other = { _id: 'b3', userId: 'b', activities: [], participantCount: 2, totalAmount: 200 };
  const query: any = {
    select() { return this; }, populate() { return this; },
    sort(value: any) { assert.deepEqual(value, { createdAt: -1 }); return this; },
    async lean() { return [latest, other, older]; },
  };
  t.mock.method(Booking, 'find', (filter: any) => {
    assert.deepEqual(filter, { userId: { $in: ['a', 'b', 'c'] } });
    return query;
  });
  const result = await withCustomerSummaries([{ _id: 'a' }, { _id: 'b' }, { _id: 'c' }]);
  assert.equal(result[0].bookingCount, 2);
  assert.equal(result[0].participantCount, 4);
  assert.equal(result[0].totalAmount, 600);
  assert.deepEqual(result[0].activities, latest.activities);
  assert.equal(result[0].paymentStatus, 'pending');
  assert.deepEqual(result[1].bookings, [other]);
  assert.equal(result[2].bookingStatus, 'no_booking');
  assert.equal(result[2].bookingCount, 0);
  assert.deepEqual(result[2].activities, []);
});
