import { strict as assert } from "node:assert";
import { test } from "node:test";
import { calculateTotal } from "../src/services/pricing.js";

test("charges the activity subtotal without automatic discounts", () => {
  assert.deepEqual(calculateTotal([{ price: 200, quantity: 1 }, { price: 350, quantity: 1 }], 0, 0), {
    subtotal: 550, discount: 0, tax: 0, serviceCharge: 0, totalAmount: 550,
  });
});
test("tax applies to the subtotal and service charge is included", () => {
  assert.deepEqual(calculateTotal([{ price: 200, quantity: 2 }], 18, 20), {
    subtotal: 400, discount: 0, tax: 72, serviceCharge: 20, totalAmount: 492,
  });
});
test("small orders retain their full price and empty orders have no discount", () => {
  assert.equal(calculateTotal([{ price: 50, quantity: 1 }], 0, 0).totalAmount, 50);
  assert.equal(calculateTotal([], 0, 0).discount, 0);
});
