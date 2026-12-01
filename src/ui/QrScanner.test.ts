import { describe, expect, it } from 'vitest'
import { parseScan } from './QrScanner'

describe('parseScan', () => {
  it('reads a booking QR', () => {
    expect(parseScan('AHB:AH-7K2Q9M')).toEqual({ kind: 'booking', code: 'AH-7K2Q9M' })
  })
  it('reads a typed booking code', () => {
    expect(parseScan('  ah-7k2q9m ')).toEqual({ kind: 'booking', code: 'AH-7K2Q9M' })
  })
  it('reads a room QR url', () => {
    expect(parseScan('http://localhost:5174/stay/abcdefgh23')).toEqual({ kind: 'stay', token: 'abcdefgh23' })
  })
  it('rejects junk', () => {
    expect(parseScan('hello world')).toBeNull()
    expect(parseScan('')).toBeNull()
    expect(parseScan('https://example.com/other')).toBeNull()
  })
})
