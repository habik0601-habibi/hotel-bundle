/**
 * Pakistani mobile numbers in any common format -> '923001234567'
 * (the form WhatsApp links need). Anything else -> null.
 */
export function normalisePkPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  let local: string
  if (digits.startsWith('0092') && digits.length === 14) local = digits.slice(4)
  else if (digits.startsWith('92') && digits.length === 12) local = digits.slice(2)
  else if (digits.startsWith('0') && digits.length === 11) local = digits.slice(1)
  else if (digits.length === 10) local = digits
  else return null
  return /^3\d{9}$/.test(local) ? `92${local}` : null
}

/** '923001234567' -> '+92 300 1234567' */
export const prettyPkPhone = (n: string) => `+92 ${n.slice(2, 5)} ${n.slice(5)}`
