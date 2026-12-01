// Short human-friendly codes (booking codes, room tokens) and a seeded PRNG
// so demo data is the same every time it is generated.

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const pick = (n: number, rand: () => number) => {
  let out = ''
  for (let i = 0; i < n; i++) out += ALPHABET[Math.floor(rand() * ALPHABET.length)]
  return out
}

/** e.g. makeCode('AH') -> 'AH-7K2Q9M' */
export function makeCode(prefix: string, rand: () => number = Math.random): string {
  return `${prefix}-${pick(6, rand)}`
}

/** 10-char lowercase token used in room QR URLs. */
export function makeToken(rand: () => number = Math.random): string {
  return pick(10, rand).toLowerCase()
}

/** Short random id for records. */
export const makeId = (prefix: string, rand: () => number = Math.random) => `${prefix}_${pick(8, rand).toLowerCase()}`

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
