export function calculateTotal(
  items: Array<{ price: number; quantity: number }>,
  taxRate: number,
  fee: number,
) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = 0;
  const tax = Math.round(((subtotal - discount) * taxRate) / 100);
  return { subtotal, discount, tax, serviceCharge: fee, totalAmount: subtotal - discount + tax + fee };
}
