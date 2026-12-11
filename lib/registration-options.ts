// lib/registration-options.ts
//
// Single source of truth for the registration dropdowns.
// Both the public BillingForm and the admin ManualRegistrationForm read from
// here, so the two forms can't drift apart. Add "Elite" as a runner category
// and it shows up in both places at once.

export const GENDERS = ["Male", "Female", "Other"] as const;

export const AGE_CATEGORIES = ["General", "Veteran (47+)"] as const;

export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "O+",
  "O-",
  "AB+",
  "AB-",
] as const;

export const RUNNER_CATEGORIES = ["Amateur"] as const;

/** Payment methods the checkout offers (OrderSummary). */
export const PAYMENT_METHODS = ["shurjopay", "sslcommerz"] as const;

/** Every status an order can hold — used by filters and updateOrderStatus. */
export const ORDER_STATUSES = ["PENDING", "CONFIRMED", "CANCELLED"] as const;

/**
 * Statuses an admin may pick when *creating* a manual registration.
 *
 * CANCELLED is deliberately absent. Nobody enters a registration that is
 * already cancelled — they cancel it afterwards, where updateOrderStatus
 * handles the slot release and sets the payment to FAILED, matching what the
 * ShurjoPay callback does on sp_code=1002.
 */
export const MANUAL_ORDER_STATUSES = ["PENDING", "CONFIRMED"] as const;

export type OrderStatusValue = (typeof ORDER_STATUSES)[number];
export type ManualOrderStatus = (typeof MANUAL_ORDER_STATUSES)[number];

// Bangladeshi mobile: 01XXXXXXXXX / +8801XXXXXXXXX / 8801XXXXXXXXX
export const BD_PHONE_REGEX = /^(?:\+?880|0)1[3-9]\d{8}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidBDPhone = (value: string) =>
  BD_PHONE_REGEX.test(value.replace(/[\s-]/g, ""));

export const isValidEmail = (value: string) => EMAIL_REGEX.test(value.trim());

// ─── ID number: NID / birth registration / passport ───
//
// ON/OFF SWITCH. true = every runner must give an ID number at checkout
// (Bangladesh Police currently requires it for event security).
// false = the field stays on the form as optional: no red *, no police
// disclaimer, and an empty field is fine — but a number that IS typed must
// still be valid. Change it, then rebuild + restart. No database change needed
// (Registration.nationalId is nullable).
export const NATIONAL_ID_REQUIRED = true;

// Bangladesh NID: 10 digits (smart card) or 13 / 17 digits (older cards).
// Birth registration number: 17 digits.
// Passport (foreign runners): 6–9 letters and digits with at least one letter
// (e.g. A01234567). All-digit 6–9 entries are refused on purpose: they're far
// more often a mistyped NID than a passport.
// Runners may type spaces, dashes, lowercase or Bangla digits (০–৯) — stored
// cleaned: uppercase, 0–9, no spaces.

/** Cleaned ID: Bangla → Latin digits, spaces/dashes removed, uppercase. */
export const cleanNationalId = (value: string) =>
  value
    .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .replace(/[\s-]/g, "")
    .toUpperCase();

const NID_OR_BIRTH = /^(\d{10}|\d{13}|\d{17})$/;
const PASSPORT = /^(?=.*[A-Z])[A-Z0-9]{6,9}$/;

export const isValidNationalId = (value: string) => {
  const id = cleanNationalId(value);
  return NID_OR_BIRTH.test(id) || PASSPORT.test(id);
};
