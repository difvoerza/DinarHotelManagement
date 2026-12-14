import { describe, expect, it } from 'vitest'
import { resolveReservationReceiptCharge } from '../visit-receipt'

describe('resolveReservationReceiptCharge', () => {
  it('uses posted folio.totalCharge when folio charges exist', () => {
    expect(
      resolveReservationReceiptCharge({
        status: 'CHECKED_IN',
        totalKeseluruhan: 360000,
        folio: { totalCharge: 180000, charges: [{ id: 'c1' }] },
      })
    ).toBe(180000)
  })

  it('falls back to reservation.totalKeseluruhan for confirmed/tentative stays without folio charges', () => {
    expect(
      resolveReservationReceiptCharge({
        status: 'CONFIRMED',
        totalKeseluruhan: 180000,
        folio: { totalCharge: 0, charges: [] },
      })
    ).toBe(180000)
    expect(
      resolveReservationReceiptCharge({
        status: 'TENTATIVE',
        totalKeseluruhan: 240000,
        folio: null,
      })
    ).toBe(240000)
  })

  it('returns 0 for cancelled or no-show stays without posted folio charges', () => {
    expect(
      resolveReservationReceiptCharge({
        status: 'CANCELLED',
        totalKeseluruhan: 180000,
        folio: { totalCharge: 0, charges: [] },
      })
    ).toBe(0)
    expect(
      resolveReservationReceiptCharge({
        status: 'NO_SHOW',
        totalKeseluruhan: 180000,
        folio: { totalCharge: 0, charges: [] },
      })
    ).toBe(0)
  })
})
