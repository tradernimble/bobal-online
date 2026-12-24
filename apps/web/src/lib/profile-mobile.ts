/** Profile mobile: exactly 10 digits, and not one digit repeated. */
export function profileMobileError(value: string): string | null {
  const mobile = value.trim();
  if (!/^[0-9]{10}$/.test(mobile)) {
    return "Mobile must be exactly 10 digits.";
  }
  if (/^(\d)\1{9}$/.test(mobile)) {
    return "Mobile number cannot use the same digit for every place.";
  }
  return null;
}

/** Checkout uses the same 10-digit / repeated-digit rules, with booking copy. */
export function bookingMobileError(value: string): string | null {
  return profileMobileError(value) ? "enter valid number" : null;
}
