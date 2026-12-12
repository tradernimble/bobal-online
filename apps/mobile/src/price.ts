/**
 * Catalog `startingPricePaise` is the minimum active ticket price in paise
 * (a decimal string, e.g. "15000" = ₹150). Null means there is no active ticket.
 */
export function formatFromPrice(startingPricePaise?: string | number | null): string | null {
  if (startingPricePaise == null) return null;
  const raw = String(startingPricePaise).trim();
  if (!/^\d+$/.test(raw)) return null;
  const padded = raw.padStart(3, "0");
  const rupees = padded.slice(0, -2).replace(/^0+(?=\d)/, "");
  const paise = padded.slice(-2);
  const amount = paise === "00" ? rupees : `${rupees}.${paise}`;
  return `From ₹${amount}`;
}
