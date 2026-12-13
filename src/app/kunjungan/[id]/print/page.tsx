import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { can } from '@/lib/permissions'
import {
  FINANCIAL_UNLOCK_COOKIE,
  isFinancialUnlocked,
} from '@/lib/financial-unlock'
import { projectVisitReceipt } from '@/lib/financial-fields'
import {
  formatRupiah,
  formatTanggalWaktuWib,
  terbilangRupiah,
} from '@/lib/format'
import { formatBukuTamuDisplay } from '@/lib/sequence-number'
import { extractWibWallClock } from '@/lib/wib-time'
import { resolvePropertyName } from '@/lib/property-branding'
import { formatPaymentMethodLabel } from '@/lib/cash-basis'
import ThermalReceiptView from '@/components/ThermalReceiptView'

export default async function VisitPrintPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  if (user.mustChangePassword) redirect('/ganti-password')
  if (!can(user, 'reservasi.read')) notFound()

  const cookieStore = await cookies()
  await isFinancialUnlocked(
    user,
    cookieStore.get(FINANCIAL_UNLOCK_COOKIE)?.value
  )

  const { id } = await params
  const [property, visit] = await Promise.all([
    prisma.property.findFirst({
      select: {
        nama: true,
        alamat: true,
        telepon: true,
        jamCheckIn: true,
        jamCheckOut: true,
        lateCheckOutPct: true,
        namaPenandatangan: true,
      },
    }),
    prisma.kunjungan.findUnique({
      where: { id },
      select: {
        id: true,
        nomorBukuTamu: true,
        createdAt: true,
        catatan: true,
        guest: {
          select: {
            id: true,
            nama: true,
            telepon: true,
            email: true,
            kewarganegaraan: true,
            kotaAsal: true,
            alamat: true,
          },
        },
        reservations: {
          orderBy: { room: { nomor: 'asc' } },
          select: {
            id: true,
            kodeBooking: true,
            tanggalCheckIn: true,
            tanggalCheckOut: true,
            jumlahMalam: true,
            jumlahDewasa: true,
            jumlahAnak: true,
            status: true,
            actualCheckIn: true,
            actualCheckOut: true,
            tarifPerMalam: true,
            totalTarif: true,
            totalPajak: true,
            totalServiceCharge: true,
            totalKeseluruhan: true,
            diskonNominal: true,
            lateCheckOut: true,
            biayaTambahan: true,
            room: { select: { nomor: true, roomType: { select: { nama: true } } } },
            folio: {
              select: {
                id: true,
                nomorFolio: true,
                totalCharge: true,
                totalPayment: true,
                balance: true,
                charges: {
                  where: { isVoid: false },
                  orderBy: { tanggal: 'asc' },
                  select: {
                    id: true,
                    tanggal: true,
                    kategori: true,
                    deskripsi: true,
                    nominal: true,
                    pajak: true,
                    serviceCharge: true,
                    total: true,
                  },
                },
                payments: {
                  where: { isVoid: false },
                  orderBy: { tanggal: 'asc' },
                  select: {
                    id: true,
                    tanggal: true,
                    metode: true,
                    nominal: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
  ])

  if (!property || !visit) notFound()
  const receipt = projectVisitReceipt({
    property,
    guest: visit.guest,
    kunjungan: visit,
    reservations: visit.reservations,
  })

  function getRecord(value: unknown): Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new TypeError('The projected visit receipt is invalid.')
    }
    return value as Record<string, unknown>
  }

  const safeProperty = getRecord(receipt.property)
  const safeGuest = getRecord(receipt.guest)
  const safeVisit = getRecord(receipt.kunjungan)
  const reservations = (receipt.reservations as Array<{
    id: string
    kodeBooking: string
    tanggalCheckIn: Date
    tanggalCheckOut: Date
    jumlahMalam: number
    status: string
    actualCheckIn: Date | null
    actualCheckOut: Date | null
    tarifPerMalam: number
    totalKeseluruhan: number
    diskonNominal: number | null
    room: { nomor: string; roomType?: { nama: string } } | null
    folio: {
      totalCharge: number
      totalPayment: number
      balance: number
      charges: Array<{ id: string; kategori: string; deskripsi: string; total: number }>
      payments: Array<{ id: string; metode: string; nominal: number }>
    } | null
  }>).sort((a, b) =>
    (a.room?.nomor ?? '').localeCompare(b.room?.nomor ?? '', 'id-ID', { numeric: true })
  )
  const safePropertyName = resolvePropertyName(
    typeof safeProperty.nama === 'string' ? safeProperty.nama : null
  )
  const signerName =
    typeof safeProperty.namaPenandatangan === 'string'
      ? safeProperty.namaPenandatangan.trim()
      : ''

  // Reservations that haven't checked in yet (CONFIRMED / TENTATIVE) have no
  // posted FolioCharge rows yet; show the reserved stay total on the receipt.
  function reservationReceiptCharge(reservation: (typeof reservations)[number]): number {
    const folioCharges = reservation.folio?.charges ?? []
    if (folioCharges.length > 0) {
      return Math.round(reservation.folio?.totalCharge ?? 0)
    }
    if (reservation.status === 'CANCELLED' || reservation.status === 'NO_SHOW') {
      return 0
    }
    return Math.round(reservation.totalKeseluruhan ?? 0)
  }

  const totalCharge = Math.round(
    reservations.reduce((sum, reservation) => sum + reservationReceiptCharge(reservation), 0)
  )
  const totalPaid = Math.round(
    reservations.reduce((sum, reservation) => sum + Math.round(reservation.folio?.totalPayment ?? 0), 0)
  )
  const totalDue = Math.round(totalCharge - totalPaid)
  const paymentMethods = Array.from(
    new Set(
      reservations.flatMap((reservation) =>
        (reservation.folio?.payments ?? []).map((payment) => payment.metode)
      )
    )
  )
  function scheduledWibTime(date: Date, hhmm: string): Date {
    const dateStr = extractWibWallClock(date).dateStr
    return new Date(`${dateStr}T${hhmm}:00+07:00`)
  }

  return (
    <ThermalReceiptView>
      <header className="border-b border-dashed border-black pb-2.5 text-center">
        <h1 className="text-base font-bold tracking-wide uppercase">{safePropertyName}</h1>
        {safeProperty.alamat ? (
          <p className="mt-0.5 break-words">{String(safeProperty.alamat)}</p>
        ) : null}
        <p>Telp: {String(safeProperty.telepon ?? '-')}</p>
        <p className="mt-1 text-[10px]">
          CI {String(safeProperty.jamCheckIn ?? '')} · CO {String(safeProperty.jamCheckOut ?? '')} WIB · Late CO{' '}
          {Number(safeProperty.lateCheckOutPct ?? 10)}%
        </p>
      </header>

      <section className="space-y-0.5 border-b border-dashed border-black py-2.5">
        <p className="text-center font-bold uppercase tracking-wide pb-1">Kuitansi Tamu</p>
        <div className="flex justify-between gap-2">
          <span>No. Buku Tamu</span>
          <span className="font-semibold">
            {formatBukuTamuDisplay(
              typeof safeVisit.nomorBukuTamu === 'number' ? safeVisit.nomorBukuTamu : null
            )}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Tamu</span>
          <span className="text-right font-semibold">{String(safeGuest.nama ?? '-')}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Kamar</span>
          <span className="text-right font-semibold">
            {reservations.map((reservation) => reservation.room?.nomor ?? '-').join(', ')}
          </span>
        </div>
        <p className="pt-0.5 break-words">Alamat: {String(safeGuest.alamat ?? '-')}</p>
      </section>

      {reservations.map((reservation) => {
        const charges = reservation.folio?.charges ?? []
        const payments = reservation.folio?.payments ?? []
        const fallbackCharge = reservationReceiptCharge(reservation)

        return (
          <section key={reservation.id} className="space-y-1.5 border-b border-dashed border-black py-2.5">
            <div>
              <p className="font-bold">
                Kamar {reservation.room?.nomor ?? '-'} · {reservation.kodeBooking}
              </p>
              <p className="text-[10px]">
                CI:{' '}
                {formatTanggalWaktuWib(
                  reservation.actualCheckIn ??
                    scheduledWibTime(reservation.tanggalCheckIn, String(safeProperty.jamCheckIn ?? '14:00'))
                )}
              </p>
              <p className="text-[10px]">
                CO:{' '}
                {formatTanggalWaktuWib(
                  reservation.actualCheckOut ??
                    scheduledWibTime(reservation.tanggalCheckOut, String(safeProperty.jamCheckOut ?? '12:00'))
                )}
              </p>
              {reservation.diskonNominal && reservation.diskonNominal > 0 ? (
                <p className="text-[10px]">
                  Potongan: -{formatRupiah(reservation.diskonNominal)}
                </p>
              ) : null}
            </div>

            <div className="space-y-1 pt-1">
              {charges.length > 0 ? (
                charges.map((charge) => (
                  <div key={charge.id} className="flex justify-between gap-2 items-start">
                    <span className="break-words">
                      {charge.deskripsi}
                      {charge.kategori === 'LATE_CHECKOUT' ? ' (Late CO)' : ''}
                    </span>
                    <span className="shrink-0 tabular-nums font-medium">
                      {formatRupiah(charge.total)}
                    </span>
                  </div>
                ))
              ) : fallbackCharge > 0 ? (
                <div className="flex justify-between gap-2 items-start">
                  <span className="break-words">
                    Kamar {reservation.room?.nomor ?? '-'} ({reservation.jumlahMalam} mlm &times;{' '}
                    {formatRupiah(Math.round(reservation.tarifPerMalam ?? 0))})
                    <span className="block text-[10px]">Estimasi reservasi</span>
                  </span>
                  <span className="shrink-0 tabular-nums font-medium">
                    {formatRupiah(fallbackCharge)}
                  </span>
                </div>
              ) : null}

              {payments.map((payment) => (
                <div key={payment.id} className="flex justify-between gap-2 items-start">
                  <span>Bayar ({formatPaymentMethodLabel(payment.metode)})</span>
                  <span className="shrink-0 tabular-nums">-{formatRupiah(payment.nominal)}</span>
                </div>
              ))}
            </div>
          </section>
        )
      })}

      <section className="space-y-1 pt-2.5">
        <div className="flex justify-between gap-2">
          <span>Total tagihan</span>
          <span className="tabular-nums">{formatRupiah(totalCharge)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Total terbayar</span>
          <span className="tabular-nums">{formatRupiah(totalPaid)}</span>
        </div>
        <div className="flex justify-between gap-2 border-t border-dashed border-black pt-1 font-bold text-xs">
          <span>Sisa tagihan</span>
          <span className="tabular-nums">{formatRupiah(totalDue)}</span>
        </div>
        <div className="flex justify-between gap-2 pt-0.5">
          <span>Metode</span>
          <span className="text-right">
            {paymentMethods.length
              ? paymentMethods.map((method) => formatPaymentMethodLabel(method)).join(', ')
              : '-'}
          </span>
        </div>
        <p className="pt-1 text-[10px] italic break-words">
          Terbilang: {terbilangRupiah(totalCharge)}
        </p>

        {signerName && (
          <div className="pt-5 text-center">
            <p>Hormat kami,</p>
            <div className="h-10" />
            <p className="inline-block border-t border-black px-4 pt-0.5 font-semibold">
              {signerName}
            </p>
          </div>
        )}

        <p className="border-t border-dashed border-black pt-2 mt-3 text-center text-[10px]">
          Terima kasih atas kunjungan Anda
        </p>
      </section>
    </ThermalReceiptView>
  )
}
