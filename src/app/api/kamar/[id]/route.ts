import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authorizeApi, handleApiError } from '@/lib/api-utils'
import { createAuditLog } from '@/lib/audit'
import { requireSameOrigin } from '@/lib/csrf'
import { projectRoomResponse } from '@/lib/financial-fields'
import {
  FINANCIAL_LOCKED_MESSAGE,
  FINANCIAL_UNLOCK_COOKIE,
  isFinancialUnlocked,
} from '@/lib/financial-unlock'

const VALID_ROOM_STATUSES = ['TERSEDIA', 'TERISI', 'OUT_OF_ORDER', 'MAINTENANCE']

function serializeFasilitas(fasilitas: unknown): string | null {
  if (fasilitas === undefined || fasilitas === null) return null
  if (Array.isArray(fasilitas)) return JSON.stringify(fasilitas)
  if (typeof fasilitas === 'string') {
    const trimmed = fasilitas.trim()
    return trimmed ? trimmed : null
  }
  return null
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = requireSameOrigin(request)
  if (csrfError) return csrfError

  try {
    const auth = await authorizeApi('kamar.write')
    if (auth.error) return auth.error
    const unlocked = await isFinancialUnlocked(
      auth.user,
      request.cookies.get(FINANCIAL_UNLOCK_COOKIE)?.value
    )

    const { id } = await params
    const body = await request.json()

    if (body.type === 'roomType') {
      if (!unlocked) {
        return NextResponse.json({ error: FINANCIAL_LOCKED_MESSAGE }, { status: 403 })
      }
      const existing = await prisma.roomType.findUnique({ where: { id } })
      if (!existing) {
        return NextResponse.json(
          { error: 'Tipe kamar tidak ditemukan.' },
          { status: 404 }
        )
      }

      const updateData: {
        nama?: string
        kapasitas?: number
        fasilitas?: string | null
        deskripsi?: string | null
        aktif?: boolean
      } = {}

      if (body.nama !== undefined) {
        if (typeof body.nama !== 'string' || !body.nama.trim()) {
          return NextResponse.json(
            { error: 'Nama tipe kamar tidak boleh kosong.' },
            { status: 400 }
          )
        }
        updateData.nama = body.nama.trim()
      }

      if (body.kapasitas !== undefined) {
        const kapasitas = Number(body.kapasitas)
        if (!Number.isInteger(kapasitas) || kapasitas < 1) {
          return NextResponse.json(
            { error: 'Kapasitas kamar harus berupa bilangan bulat minimal 1.' },
            { status: 400 }
          )
        }
        updateData.kapasitas = kapasitas
      }

      if (body.fasilitas !== undefined) {
        updateData.fasilitas = serializeFasilitas(body.fasilitas)
      }

      if (body.deskripsi !== undefined) {
        updateData.deskripsi =
          typeof body.deskripsi === 'string' && body.deskripsi.trim()
            ? body.deskripsi.trim()
            : null
      }

      if (body.aktif !== undefined) {
        if (typeof body.aktif !== 'boolean') {
          return NextResponse.json(
            { error: 'Status aktif harus berupa boolean.' },
            { status: 400 }
          )
        }
        updateData.aktif = body.aktif
      }

      const updated = await prisma.roomType.update({
        where: { id },
        data: updateData,
      })

      await createAuditLog({
        userId: auth.user.id,
        aksi: 'UPDATE',
        entitas: 'RoomType',
        entitasId: updated.id,
        dataBefore: {
          nama: existing.nama,
          kapasitas: existing.kapasitas,
          fasilitas: existing.fasilitas,
          deskripsi: existing.deskripsi,
          aktif: existing.aktif,
        },
        dataAfter: {
          nama: updated.nama,
          kapasitas: updated.kapasitas,
          fasilitas: updated.fasilitas,
          deskripsi: updated.deskripsi,
          aktif: updated.aktif,
        },
        keterangan: `Memperbarui tipe kamar: ${updated.nama}`,
      })

      return NextResponse.json(
        projectRoomResponse({ roomType: updated }, unlocked)
      )
    }

    const isMasterEdit =
      body.nomor !== undefined ||
      body.lantai !== undefined ||
      body.roomTypeId !== undefined ||
      body.aktif !== undefined ||
      body.catatan !== undefined
    if (isMasterEdit && !unlocked) {
      return NextResponse.json({ error: FINANCIAL_LOCKED_MESSAGE }, { status: 403 })
    }

    const existing = await prisma.room.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { error: 'Kamar tidak ditemukan.' },
        { status: 404 }
      )
    }

    const updateData: {
      nomor?: string
      status?: string
      lantai?: number | null
      roomTypeId?: string
      aktif?: boolean
      catatan?: string | null
    } = {}

    if (body.nomor !== undefined) {
      if (typeof body.nomor !== 'string' || !body.nomor.trim()) {
        return NextResponse.json(
          { error: 'Nomor kamar tidak boleh kosong.' },
          { status: 400 }
        )
      }
      const nextNomor = body.nomor.trim()
      if (nextNomor !== existing.nomor) {
        const duplicate = await prisma.room.findUnique({ where: { nomor: nextNomor } })
        if (duplicate) {
          return NextResponse.json(
            { error: `Nomor kamar ${nextNomor} sudah digunakan.` },
            { status: 409 }
          )
        }
      }
      updateData.nomor = nextNomor
    }

    if (body.status !== undefined) {
      if (typeof body.status !== 'string' || !VALID_ROOM_STATUSES.includes(body.status)) {
        return NextResponse.json(
          { error: 'Status kamar tidak valid. Pilihan: TERSEDIA, TERISI, OUT_OF_ORDER, MAINTENANCE.' },
          { status: 400 }
        )
      }
      updateData.status = body.status
    }

    if (body.lantai !== undefined) {
      if (body.lantai === null || body.lantai === '') {
        updateData.lantai = null
      } else {
        const lantai = Number(body.lantai)
        if (!Number.isInteger(lantai)) {
          return NextResponse.json(
            { error: 'Lantai harus berupa bilangan bulat.' },
            { status: 400 }
          )
        }
        updateData.lantai = lantai
      }
    }

    if (body.roomTypeId !== undefined) {
      if (typeof body.roomTypeId !== 'string' || !body.roomTypeId.trim()) {
        return NextResponse.json(
          { error: 'Tipe kamar tidak valid.' },
          { status: 400 }
        )
      }
      const roomType = await prisma.roomType.findUnique({
        where: { id: body.roomTypeId.trim() },
      })
      if (!roomType) {
        return NextResponse.json(
          { error: 'Tipe kamar tidak ditemukan.' },
          { status: 404 }
        )
      }
      updateData.roomTypeId = roomType.id
    }

    if (body.aktif !== undefined) {
      if (typeof body.aktif !== 'boolean') {
        return NextResponse.json(
          { error: 'Status aktif harus berupa boolean.' },
          { status: 400 }
        )
      }
      updateData.aktif = body.aktif
    }

    if (body.catatan !== undefined) {
      updateData.catatan =
        typeof body.catatan === 'string' && body.catatan.trim()
          ? body.catatan.trim()
          : null
    }

    const updated = await prisma.room.update({
      where: { id },
      data: updateData,
      include: {
        roomType: true,
      },
    })

    await createAuditLog({
      userId: auth.user.id,
      aksi: 'UPDATE',
      entitas: 'Room',
      entitasId: updated.id,
      dataBefore: {
        nomor: existing.nomor,
        status: existing.status,
        lantai: existing.lantai,
        roomTypeId: existing.roomTypeId,
        aktif: existing.aktif,
        catatan: existing.catatan,
      },
      dataAfter: {
        nomor: updated.nomor,
        status: updated.status,
        lantai: updated.lantai,
        roomTypeId: updated.roomTypeId,
        aktif: updated.aktif,
        catatan: updated.catatan,
      },
      keterangan: `Memperbarui kamar nomor ${updated.nomor}`,
    })

    return NextResponse.json(projectRoomResponse({ room: updated }, unlocked))
  } catch (err) {
    return handleApiError(err, 'PUT /api/kamar/[id]')
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = requireSameOrigin(request)
  if (csrfError) return csrfError

  try {
    const auth = await authorizeApi('kamar.write')
    if (auth.error) return auth.error
    const unlocked = await isFinancialUnlocked(
      auth.user,
      request.cookies.get(FINANCIAL_UNLOCK_COOKIE)?.value
    )
    if (!unlocked) {
      return NextResponse.json({ error: FINANCIAL_LOCKED_MESSAGE }, { status: 403 })
    }

    const { id } = await params
    const targetType = new URL(request.url).searchParams.get('type')

    if (targetType === 'roomType') {
      const existing = await prisma.roomType.findUnique({
        where: { id },
        include: {
          _count: { select: { rooms: true, tariffs: true } },
        },
      })
      if (!existing) {
        return NextResponse.json({ error: 'Tipe kamar tidak ditemukan.' }, { status: 404 })
      }
      if (existing._count.rooms > 0 || existing._count.tariffs > 0) {
        return NextResponse.json(
          { error: 'Tipe kamar tidak dapat dihapus karena masih digunakan oleh kamar atau tarif.' },
          { status: 409 }
        )
      }

      await prisma.roomType.delete({ where: { id } })
      await createAuditLog({
        userId: auth.user.id,
        aksi: 'DELETE',
        entitas: 'RoomType',
        entitasId: id,
        dataBefore: { nama: existing.nama, kapasitas: existing.kapasitas },
        keterangan: `Menghapus tipe kamar: ${existing.nama}`,
      })
      return NextResponse.json({ success: true })
    }

    const existing = await prisma.room.findUnique({
      where: { id },
      include: { _count: { select: { reservations: true } } },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Kamar tidak ditemukan.' }, { status: 404 })
    }
    if (existing.status === 'TERISI') {
      return NextResponse.json(
        { error: 'Kamar sedang terisi oleh tamu dan tidak dapat dihapus.' },
        { status: 409 }
      )
    }
    if (existing._count.reservations > 0) {
      return NextResponse.json(
        { error: 'Kamar memiliki riwayat reservasi. Nonaktifkan kamar lewat menu Edit.' },
        { status: 409 }
      )
    }

    await prisma.room.delete({ where: { id } })
    await createAuditLog({
      userId: auth.user.id,
      aksi: 'DELETE',
      entitas: 'Room',
      entitasId: id,
      dataBefore: {
        nomor: existing.nomor,
        lantai: existing.lantai,
        roomTypeId: existing.roomTypeId,
        status: existing.status,
      },
      keterangan: `Menghapus kamar nomor ${existing.nomor}`,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    return handleApiError(err, 'DELETE /api/kamar/[id]')
  }
}
