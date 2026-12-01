import { describe, expect, it } from 'vitest'
import { normalisePkPhone } from './phone'

describe('normalisePkPhone', () => {
  it('normalises PK phones', () => {
    for (const p of ['0300 1234567', '+92 300 1234567', '923001234567', '03001234567', '0300-1234567', '+92-300-123-4567', '0092 300 1234567', '0092-300-1234567']) {
      expect(normalisePkPhone(p)).toBe('923001234567')
    }
  })

  it('rejects junk', () => {
    for (const p of ['12345', 'abc', '', '0400 1234567', '+44 7700 900123', '0300 12345678']) expect(normalisePkPhone(p)).toBeNull()
  })
})
