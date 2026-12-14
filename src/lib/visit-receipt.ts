export interface ReceiptReservationChargeInput {
  status: string
  totalKeseluruhan?: number | null
  folio?: {
    totalCharge?: number | null
    charges?: Array<unknown> | null
  } | null
}

/**
 * Computes the billable amount shown on the visit receipt for one reservation:
 * - Uses posted folio totalCharge whenever FolioCharge rows exist.
 * - Falls back to reservation.totalKeseluruhan for pre-check-in stays
 *   (CONFIRMED / TENTATIVE) so newly created reservations show their price.
 * - Returns 0 for CANCELLED / NO_SHOW stays without posted charges.
 */
export function resolveReservationReceiptCharge(
  reservation: ReceiptReservationChargeInput
): number {
  const folioCharges = reservation.folio?.charges ?? []
  if (folioCharges.length > 0) {
    return Math.round(reservation.folio?.totalCharge ?? 0)
  }
  if (reservation.status === 'CANCELLED' || reservation.status === 'NO_SHOW') {
    return 0
  }
  return Math.round(reservation.totalKeseluruhan ?? 0)
}
