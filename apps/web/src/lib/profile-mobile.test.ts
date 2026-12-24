import assert from "node:assert/strict";
import { test } from "node:test";
import { bookingMobileError, profileMobileError } from "./profile-mobile";

test("booking mobile rejects short, long, and repeated digits with enter valid number", () => {
  assert.equal(bookingMobileError("789456123"), "enter valid number");
  assert.equal(bookingMobileError("78945612307"), "enter valid number");
  assert.equal(bookingMobileError("7894561230748"), "enter valid number");
  assert.equal(bookingMobileError("9999999999"), "enter valid number");
  assert.equal(bookingMobileError("0000000000"), "enter valid number");
  assert.equal(bookingMobileError("9876543210"), null);
});

test("profile mobile still uses the same 10-digit repeated-digit rules", () => {
  assert.equal(profileMobileError("7894561230748"), "Mobile must be exactly 10 digits.");
  assert.equal(profileMobileError("9999999999"), "Mobile number cannot use the same digit for every place.");
  assert.equal(profileMobileError("9876543210"), null);
});
