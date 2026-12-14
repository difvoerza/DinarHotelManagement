import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'
import { isLateCheckOutWib } from '../wib-time'

const mocks = vi.hoisted(() => ({
  authorizeApi: vi.fn(),
  unlocked: false,
  prisma: {
    room: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    roomType: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    auditLog: { create: vi.fn() },
  },
}))

vi.mock('@/lib/prisma', () => ({ prisma: mocks.prisma }))
vi.mock('@/lib/api-utils', () => ({
  authorizeApi: mocks.authorizeApi,
  handleApiError: (error: unknown) =>
    NextResponse.json({ error: error instanceof Error ? error.message : 'internal error' }, { status: 500 }),
}))
vi.mock('@/lib/csrf', () => ({ requireSameOrigin: vi.fn(() => null) }))
vi.mock('@/lib/financial-unlock', () => ({
  FINANCIAL_LOCKED_MESSAGE: 'Kunci Keuangan terkunci',
  FINANCIAL_UNLOCK_COOKIE: 'financial-unlock-token',
  isFinancialUnlocked: vi.fn(async () => mocks.unlocked),
}))

import { GET as listKamar, POST as createKamar } from '../../app/api/kamar/route'
import { PUT as updateKamar, DELETE as deleteKamar } from '../../app/api/kamar/[id]/route'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.unlocked = false
  mocks.authorizeApi.mockResolvedValue({ user: { id: 'user-1' }, error: null })
  mocks.prisma.auditLog.create.mockResolvedValue({ id: 'audit-1' })
})

describe('isLateCheckOutWib', () => {
  const scheduledCheckOut = new Date('2026-04-14T17:00:00.000Z') // 2026-04-15 00:00 WIB

  it('never charges late check-out when still inside the reserved stay period even past 12:00 WIB', () => {
    expect(isLateCheckOutWib(new Date('2026-04-14T16:59:00.000Z'), scheduledCheckOut, '12:00')).toBe(
      false
    ) // 2026-04-14 23:59 WIB
    expect(isLateCheckOutWib(new Date('2026-04-14T08:00:00.000Z'), scheduledCheckOut, '12:00')).toBe(
      false
    ) // 2026-04-14 15:00 WIB
  })

  it('checks the standard check-out time on the scheduled check-out day', () => {
    expect(isLateCheckOutWib(new Date('2026-04-15T05:00:00.000Z'), scheduledCheckOut, '12:00')).toBe(
      false
    ) // 2026-04-15 12:00 WIB
    expect(isLateCheckOutWib(new Date('2026-04-15T05:01:00.000Z'), scheduledCheckOut, '12:00')).toBe(
      true
    ) // 2026-04-15 12:01 WIB
  })

  it('treats any time on a day after scheduled check-out as late', () => {
    expect(isLateCheckOutWib(new Date('2026-04-16T02:00:00.000Z'), scheduledCheckOut, '12:00')).toBe(
      true
    ) // 2026-04-16 09:00 WIB
  })
})

describe('financial-key-gated Kamar CRUD', () => {
  it('allows listing rooms and room types while financial key is locked', async () => {
    mocks.prisma.roomType.findMany.mockResolvedValue([{ id: 'rt-1', nama: 'VIP', _count: { rooms: 1 } }])
    mocks.prisma.room.findMany.mockResolvedValue([
      { id: 'room-1', nomor: '01', status: 'TERSEDIA', aktif: true, roomType: { id: 'rt-1', nama: 'VIP' } },
    ])

    const res = await listKamar(new NextRequest('http://localhost/api/kamar'))
    const data = await res.json()

    expect(res.status).toBe(200)
    expect(data.rooms).toHaveLength(1)
    expect(data.roomTypes).toHaveLength(1)
  })

  it('blocks master room create, master edit, and delete while financial key is locked', async () => {
    const createRes = await createKamar(
      new NextRequest('http://localhost/api/kamar', {
        method: 'POST',
        headers: { origin: 'http://localhost', 'content-type': 'application/json' },
        body: JSON.stringify({ nomor: '99', roomTypeId: 'rt-1' }),
      })
    )
    expect(createRes.status).toBe(403)

    const masterEditRes = await updateKamar(
      new NextRequest('http://localhost/api/kamar/room-1', {
        method: 'PUT',
        headers: { origin: 'http://localhost', 'content-type': 'application/json' },
        body: JSON.stringify({ nomor: '101' }),
      }),
      { params: Promise.resolve({ id: 'room-1' }) }
    )
    expect(masterEditRes.status).toBe(403)

    const deleteRes = await deleteKamar(
      new NextRequest('http://localhost/api/kamar/room-1', {
        method: 'DELETE',
        headers: { origin: 'http://localhost' },
      }),
      { params: Promise.resolve({ id: 'room-1' }) }
    )
    expect(deleteRes.status).toBe(403)
  })

  it('still allows quick status updates when financial key is locked', async () => {
    mocks.prisma.room.findUnique.mockResolvedValue({
      id: 'room-1',
      nomor: '01',
      status: 'TERSEDIA',
      lantai: 1,
      roomTypeId: 'rt-1',
      aktif: true,
      catatan: null,
    })
    mocks.prisma.room.update.mockResolvedValue({
      id: 'room-1',
      nomor: '01',
      status: 'MAINTENANCE',
      lantai: 1,
      roomTypeId: 'rt-1',
      aktif: true,
      catatan: null,
      roomType: { id: 'rt-1', nama: 'VIP' },
    })

    const res = await updateKamar(
      new NextRequest('http://localhost/api/kamar/room-1', {
        method: 'PUT',
        headers: { origin: 'http://localhost', 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'MAINTENANCE' }),
      }),
      { params: Promise.resolve({ id: 'room-1' }) }
    )
    expect(res.status).toBe(200)
  })

  it('allows editing room nomor and deleting unused rooms when financial key is unlocked', async () => {
    mocks.unlocked = true
    mocks.prisma.room.findUnique
      .mockResolvedValueOnce({
        id: 'room-1',
        nomor: '01',
        status: 'TERSEDIA',
        lantai: 1,
        roomTypeId: 'rt-1',
        aktif: true,
        catatan: null,
      })
      .mockResolvedValueOnce(null) // no duplicate nomor
    mocks.prisma.room.update.mockResolvedValue({
      id: 'room-1',
      nomor: '01A',
      status: 'TERSEDIA',
      lantai: 1,
      roomTypeId: 'rt-1',
      aktif: true,
      catatan: null,
      roomType: { id: 'rt-1', nama: 'VIP' },
    })

    const editRes = await updateKamar(
      new NextRequest('http://localhost/api/kamar/room-1', {
        method: 'PUT',
        headers: { origin: 'http://localhost', 'content-type': 'application/json' },
        body: JSON.stringify({ nomor: '01A' }),
      }),
      { params: Promise.resolve({ id: 'room-1' }) }
    )
    expect(editRes.status).toBe(200)
    expect((await editRes.json()).room.nomor).toBe('01A')

    mocks.prisma.room.findUnique.mockResolvedValueOnce({
      id: 'room-1',
      nomor: '01A',
      status: 'TERSEDIA',
      lantai: 1,
      roomTypeId: 'rt-1',
      _count: { reservations: 1 },
    })
    const blockedDelete = await deleteKamar(
      new NextRequest('http://localhost/api/kamar/room-1', {
        method: 'DELETE',
        headers: { origin: 'http://localhost' },
      }),
      { params: Promise.resolve({ id: 'room-1' }) }
    )
    expect(blockedDelete.status).toBe(409)
  })
})
