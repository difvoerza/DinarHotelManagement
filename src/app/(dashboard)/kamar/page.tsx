'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  DoorOpen,
  Edit3,
  Layers,
  LockKeyhole,
  Plus,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { formatAngka } from '@/lib/format'
import { useFinancialKey } from '@/components/FinancialKeyContext'

type RoomStatus = 'TERSEDIA' | 'TERISI' | 'OUT_OF_ORDER' | 'MAINTENANCE'

interface RoomTypeItem {
  id: string
  nama: string
  kapasitas: number
  fasilitas: string | null
  deskripsi: string | null
  aktif: boolean
  _count?: {
    rooms: number
  }
}

interface RoomItem {
  id: string
  nomor: string
  lantai: number | null
  roomTypeId: string
  roomType: RoomTypeItem
  status: RoomStatus
  aktif: boolean
  catatan: string | null
}

interface KamarSummary {
  total: number
  tersedia: number
  terisi: number
  outOfOrder: number
  kamarTersedia: number
}

const STATUS_OPTIONS: { value: RoomStatus; label: string }[] = [
  { value: 'TERSEDIA', label: 'Tersedia' },
  { value: 'TERISI', label: 'Terisi' },
  { value: 'OUT_OF_ORDER', label: 'Out of Order' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
]

function parseFasilitas(raw: string | null): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean)
    }
  } catch {
    // Fallback to comma-separated text
  }
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function getStatusBadgeClass(status: RoomStatus): string {
  switch (status) {
    case 'TERSEDIA':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200'
    case 'TERISI':
      return 'bg-indigo-100 text-indigo-800 border-indigo-200'
    case 'OUT_OF_ORDER':
      return 'bg-red-100 text-red-800 border-red-200'
    case 'MAINTENANCE':
      return 'bg-amber-100 text-amber-800 border-amber-200'
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200'
  }
}

function getStatusLabel(status: RoomStatus): string {
  return STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status
}

export default function KamarPage() {
  const { unlocked: financialUnlocked } = useFinancialKey()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const [roomTypes, setRoomTypes] = useState<RoomTypeItem[]>([])
  const [rooms, setRooms] = useState<RoomItem[]>([])
  const [summary, setSummary] = useState<KamarSummary>({
    total: 0,
    tersedia: 0,
    terisi: 0,
    outOfOrder: 0,
    kamarTersedia: 0,
  })

  // Filter unit kamar
  const [filterStatus, setFilterStatus] = useState<string>('ALL')
  const [filterRoomType, setFilterRoomType] = useState<string>('ALL')

  // Form tambah tipe kamar
  const [rtNama, setRtNama] = useState('')
  const [rtKapasitas, setRtKapasitas] = useState('2')
  const [rtFasilitas, setRtFasilitas] = useState('')
  const [rtDeskripsi, setRtDeskripsi] = useState('')
  const [submittingRt, setSubmittingRt] = useState(false)

  // Form tambah unit kamar
  const [roomNomor, setRoomNomor] = useState('')
  const [roomLantai, setRoomLantai] = useState('')
  const [roomTypeId, setRoomTypeId] = useState('')
  const [roomStatus, setRoomStatus] = useState<RoomStatus>('TERSEDIA')
  const [roomCatatan, setRoomCatatan] = useState('')
  const [submittingRoom, setSubmittingRoom] = useState(false)

  const [updatingRoomId, setUpdatingRoomId] = useState<string | null>(null)
  const [editingRoom, setEditingRoom] = useState<RoomItem | null>(null)
  const [editRoomForm, setEditRoomForm] = useState({
    nomor: '',
    lantai: '',
    roomTypeId: '',
    status: 'TERSEDIA' as RoomStatus,
    aktif: true,
    catatan: '',
  })
  const [savingEditRoom, setSavingEditRoom] = useState(false)

  const [editingRoomType, setEditingRoomType] = useState<RoomTypeItem | null>(null)
  const [editRtForm, setEditRtForm] = useState({
    nama: '',
    kapasitas: '2',
    fasilitas: '',
    deskripsi: '',
    aktif: true,
  })
  const [savingEditRt, setSavingEditRt] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const fetchKamar = useCallback(async () => {
    try {
      const res = await fetch('/api/kamar')
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Gagal memuat data kamar.')
        return
      }
      const nextRoomTypes: RoomTypeItem[] = Array.isArray(data.roomTypes)
        ? data.roomTypes
        : []
      setRoomTypes(nextRoomTypes)
      setRooms(Array.isArray(data.rooms) ? data.rooms : [])
      if (data.summary) {
        setSummary(data.summary)
      }
      setRoomTypeId((prev) => prev || nextRoomTypes[0]?.id || '')
      setError('')
    } catch {
      setError('Gagal terhubung ke server.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    async function loadInitialRooms() {
      await fetchKamar()
    }
    void loadInitialRooms()
  }, [fetchKamar])

  useEffect(() => {
    if (!editingRoom && !editingRoomType) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (editingRoom && !savingEditRoom) setEditingRoom(null)
      if (editingRoomType && !savingEditRt) setEditingRoomType(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editingRoom, editingRoomType, savingEditRoom, savingEditRt])

  function openEditRoom(room: RoomItem) {
    setFeedback(null)
    setEditingRoom(room)
    setEditRoomForm({
      nomor: room.nomor,
      lantai: room.lantai !== null ? String(room.lantai) : '',
      roomTypeId: room.roomTypeId,
      status: room.status,
      aktif: room.aktif,
      catatan: room.catatan || '',
    })
  }

  async function handleSaveEditRoom(e: React.FormEvent) {
    e.preventDefault()
    if (!editingRoom) return
    setFeedback(null)
    setSavingEditRoom(true)
    try {
      const res = await fetch(`/api/kamar/${editingRoom.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nomor: editRoomForm.nomor,
          lantai: editRoomForm.lantai.trim() ? Number(editRoomForm.lantai) : null,
          roomTypeId: editRoomForm.roomTypeId,
          status: editRoomForm.status,
          aktif: editRoomForm.aktif,
          catatan: editRoomForm.catatan,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Gagal memperbarui unit kamar.' })
        return
      }
      setEditingRoom(null)
      setFeedback({ type: 'success', text: `Kamar ${data.room?.nomor ?? editRoomForm.nomor} berhasil diperbarui.` })
      await fetchKamar()
    } catch {
      setFeedback({ type: 'error', text: 'Terjadi kesalahan jaringan saat memperbarui kamar.' })
    } finally {
      setSavingEditRoom(false)
    }
  }

  async function handleDeleteRoom(room: RoomItem) {
    if (!window.confirm(`Hapus permanen kamar nomor ${room.nomor}?`)) return
    setFeedback(null)
    setDeletingId(room.id)
    try {
      const res = await fetch(`/api/kamar/${room.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Gagal menghapus kamar.' })
        return
      }
      setFeedback({ type: 'success', text: `Kamar nomor ${room.nomor} berhasil dihapus.` })
      await fetchKamar()
    } catch {
      setFeedback({ type: 'error', text: 'Terjadi kesalahan jaringan saat menghapus kamar.' })
    } finally {
      setDeletingId(null)
    }
  }

  function openEditRoomType(rt: RoomTypeItem) {
    setFeedback(null)
    setEditingRoomType(rt)
    setEditRtForm({
      nama: rt.nama,
      kapasitas: String(rt.kapasitas),
      fasilitas: parseFasilitas(rt.fasilitas).join(', '),
      deskripsi: rt.deskripsi || '',
      aktif: rt.aktif,
    })
  }

  async function handleSaveEditRoomType(e: React.FormEvent) {
    e.preventDefault()
    if (!editingRoomType) return
    setFeedback(null)
    setSavingEditRt(true)
    try {
      const fasilitasList = editRtForm.fasilitas
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
      const res = await fetch(`/api/kamar/${editingRoomType.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'roomType',
          nama: editRtForm.nama,
          kapasitas: Number(editRtForm.kapasitas),
          fasilitas: fasilitasList,
          deskripsi: editRtForm.deskripsi,
          aktif: editRtForm.aktif,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Gagal memperbarui tipe kamar.' })
        return
      }
      setEditingRoomType(null)
      setFeedback({ type: 'success', text: `Tipe kamar "${data.roomType?.nama ?? editRtForm.nama}" berhasil diperbarui.` })
      await fetchKamar()
    } catch {
      setFeedback({ type: 'error', text: 'Terjadi kesalahan jaringan saat memperbarui tipe kamar.' })
    } finally {
      setSavingEditRt(false)
    }
  }

  async function handleDeleteRoomType(rt: RoomTypeItem) {
    if (!window.confirm(`Hapus tipe kamar "${rt.nama}"?`)) return
    setFeedback(null)
    setDeletingId(rt.id)
    try {
      const res = await fetch(`/api/kamar/${rt.id}?type=roomType`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Gagal menghapus tipe kamar.' })
        return
      }
      setFeedback({ type: 'success', text: `Tipe kamar "${rt.nama}" berhasil dihapus.` })
      await fetchKamar()
    } catch {
      setFeedback({ type: 'error', text: 'Terjadi kesalahan jaringan saat menghapus tipe kamar.' })
    } finally {
      setDeletingId(null)
    }
  }

  async function handleAddRoomType(e: React.FormEvent) {
    e.preventDefault()
    setFeedback(null)
    setSubmittingRt(true)

    try {
      const fasilitasList = rtFasilitas
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)

      const res = await fetch('/api/kamar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'roomType',
          nama: rtNama,
          kapasitas: Number(rtKapasitas),
          fasilitas: fasilitasList,
          deskripsi: rtDeskripsi,
        }),
      })
      const data = await res.json()

      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: data.error || 'Gagal menambahkan tipe kamar.',
        })
        return
      }

      setRtNama('')
      setRtKapasitas('2')
      setRtFasilitas('')
      setRtDeskripsi('')
      setFeedback({
        type: 'success',
        text: `Tipe kamar "${data.roomType?.nama ?? rtNama}" berhasil ditambahkan.`,
      })
      await fetchKamar()
    } catch {
      setFeedback({
        type: 'error',
        text: 'Terjadi kesalahan jaringan saat menambah tipe kamar.',
      })
    } finally {
      setSubmittingRt(false)
    }
  }

  async function handleAddRoom(e: React.FormEvent) {
    e.preventDefault()
    setFeedback(null)
    setSubmittingRoom(true)

    try {
      const res = await fetch('/api/kamar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nomor: roomNomor,
          lantai: roomLantai ? Number(roomLantai) : null,
          roomTypeId,
          status: roomStatus,
          catatan: roomCatatan,
        }),
      })
      const data = await res.json()

      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: data.error || 'Gagal menambahkan unit kamar.',
        })
        return
      }

      setRoomNomor('')
      setRoomLantai('')
      setRoomStatus('TERSEDIA')
      setRoomCatatan('')
      setFeedback({
        type: 'success',
        text: `Kamar nomor ${data.room?.nomor ?? roomNomor} berhasil ditambahkan.`,
      })
      await fetchKamar()
    } catch {
      setFeedback({
        type: 'error',
        text: 'Terjadi kesalahan jaringan saat menambah kamar.',
      })
    } finally {
      setSubmittingRoom(false)
    }
  }

  async function handleStatusChange(roomId: string, nextStatus: RoomStatus) {
    setFeedback(null)
    setUpdatingRoomId(roomId)

    try {
      const res = await fetch(`/api/kamar/${roomId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      const data = await res.json()

      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: data.error || 'Gagal memperbarui status kamar.',
        })
        return
      }

      setFeedback({
        type: 'success',
        text: `Status kamar ${data.room?.nomor ?? ''} diubah menjadi ${getStatusLabel(nextStatus)}.`,
      })
      await fetchKamar()
    } catch {
      setFeedback({
        type: 'error',
        text: 'Terjadi kesalahan jaringan saat memperbarui status kamar.',
      })
    } finally {
      setUpdatingRoomId(null)
    }
  }

  const filteredRooms = rooms.filter((room) => {
    if (filterStatus !== 'ALL' && room.status !== filterStatus) return false
    if (filterRoomType !== 'ALL' && room.roomTypeId !== filterRoomType) return false
    return true
  })

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="h-8 w-56 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 bg-white rounded-xl border border-slate-200 animate-pulse"
            />
          ))}
        </div>
        <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <BedDouble className="w-6 h-6 text-indigo-600" />
          <span>Master Kamar</span>
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Kelola tipe kamar, daftar unit kamar, dan status kesiapan kamar secara real-time.
        </p>
      </div>

      {!financialUnlocked && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-[14px] bg-[#EEF2F8] border border-[rgba(11,18,32,0.08)] text-sm text-[#0B1220]">
          <LockKeyhole className="w-4 h-4 text-[#1257E3] shrink-0" aria-hidden="true" />
          <span>
            Mode lihat &amp; ubah status cepat. Buka <strong>Kunci Keuangan</strong> di sidebar untuk menambah, mengedit, atau menghapus kamar &amp; tipe kamar.
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 p-3.5 rounded-xl text-sm border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase">
              Total Kamar
            </span>
            <BedDouble className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            {formatAngka(summary.total)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {roomTypes.length} tipe kamar terdaftar
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-700 uppercase">
              Kamar Tersedia
            </span>
            <DoorOpen className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-2">
            {formatAngka(summary.kamarTersedia)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Aktif dikurangi OOO ({formatAngka(summary.tersedia)} siap huni)
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-indigo-700 uppercase">
              Terisi
            </span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-indigo-700 mt-2">
            {formatAngka(summary.terisi)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Sedang digunakan tamu</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-red-700 uppercase">
              Out of Order
            </span>
            <Wrench className="w-4 h-4 text-red-600" />
          </div>
          <p className="text-2xl font-bold text-red-700 mt-2">
            {formatAngka(summary.outOfOrder)}
          </p>
          <p className="text-xs text-slate-500 mt-1">OOO &amp; Maintenance</p>
        </div>
      </div>

      {/* Section Tipe Kamar */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              <h2 className="font-semibold text-slate-900">Daftar Tipe Kamar</h2>
            </div>
            <span className="text-xs text-slate-500">{roomTypes.length} tipe</span>
          </div>

          {roomTypes.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada tipe kamar. Silakan tambahkan tipe kamar baru.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {roomTypes.map((rt) => {
                const fasilitas = parseFasilitas(rt.fasilitas)
                return (
                  <div
                    key={rt.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50/60"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-slate-900">{rt.nama}</h3>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                          <Users className="w-3 h-3" />
                          <span>Maks {rt.kapasitas} tamu</span>
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                          {rt._count?.rooms ?? 0} unit
                        </span>
                        {!rt.aktif && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-200 text-slate-600">
                            Nonaktif
                          </span>
                        )}
                      </div>
                      {rt.deskripsi && (
                        <p className="text-xs text-slate-600">{rt.deskripsi}</p>
                      )}
                      {fasilitas.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {fasilitas.map((fas, idx) => (
                            <span
                              key={`${rt.id}-${idx}`}
                              className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs"
                            >
                              {fas}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {financialUnlocked && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditRoomType(rt)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[rgba(11,18,32,0.16)] bg-white hover:bg-[#EEF2F8] text-xs font-medium text-[#0B1220]"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === rt.id}
                          onClick={() => void handleDeleteRoomType(rt)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#C5221F]/25 bg-[#FDE7E5] hover:bg-[#C5221F] hover:text-white text-xs font-medium text-[#C5221F] disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Hapus
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Form Tambah Tipe Kamar (Khusus Kunci Keuangan) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden h-fit">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2 bg-slate-50/70">
            <Plus className="w-4 h-4 text-indigo-600" />
            <h2 className="font-semibold text-slate-900">Tambah Tipe Kamar</h2>
          </div>

          {!financialUnlocked ? (
            <div className="p-5 text-xs text-[#5A6475]">
              Buka Kunci Keuangan untuk menambahkan tipe kamar baru.
            </div>
          ) : (
          <form onSubmit={handleAddRoomType} className="p-5 space-y-3.5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Nama Tipe <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={rtNama}
                onChange={(e) => setRtNama(e.target.value)}
                placeholder="Contoh: Executive Suite"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Kapasitas (Orang) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                required
                value={rtKapasitas}
                onChange={(e) => setRtKapasitas(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Fasilitas (pisahkan dengan koma)
              </label>
              <input
                type="text"
                value={rtFasilitas}
                onChange={(e) => setRtFasilitas(e.target.value)}
                placeholder="AC, TV, WiFi, Sarapan"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Deskripsi
              </label>
              <textarea
                rows={2}
                value={rtDeskripsi}
                onChange={(e) => setRtDeskripsi(e.target.value)}
                placeholder="Keterangan singkat tipe kamar"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={submittingRt}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-medium rounded-lg transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{submittingRt ? 'Menambahkan...' : 'Tambah Tipe Kamar'}</span>
            </button>
          </form>
          )}
        </div>
      </section>

      {/* Section Daftar Unit Kamar & Tambah Kamar */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
            <div className="flex items-center gap-2">
              <BedDouble className="w-4 h-4 text-indigo-600" />
              <h2 className="font-semibold text-slate-900">Daftar Unit Kamar</h2>
              <span className="text-xs text-slate-500">
                ({filteredRooms.length} dari {rooms.length})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterRoomType}
                onChange={(e) => setFilterRoomType(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ALL">Semua Tipe</option>
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.nama}
                  </option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ALL">Semua Status</option>
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredRooms.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Tidak ada unit kamar yang sesuai filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Nomor</th>
                    <th className="px-5 py-3 font-semibold">Lantai</th>
                    <th className="px-5 py-3 font-semibold">Tipe Kamar</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Ubah Status Cepat</th>
                    {financialUnlocked && (
                      <th className="px-5 py-3 font-semibold text-right">Aksi Admin</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRooms.map((room) => (
                    <tr key={room.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-semibold text-slate-900">
                        <div>{room.nomor}</div>
                        {room.catatan && (
                          <div className="text-xs font-normal text-slate-500">
                            {room.catatan}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {room.lantai !== null ? `Lantai ${room.lantai}` : '-'}
                      </td>
                      <td className="px-5 py-3 text-slate-800">
                        {room.roomType?.nama ?? '-'}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusBadgeClass(
                              room.status
                            )}`}
                          >
                            {getStatusLabel(room.status)}
                          </span>
                          {!room.aktif && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-200 text-slate-600">
                              Nonaktif
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <select
                          aria-label={`Ubah status kamar ${room.nomor}`}
                          disabled={updatingRoomId === room.id}
                          value={room.status}
                          onChange={(e) =>
                            handleStatusChange(room.id, e.target.value as RoomStatus)
                          }
                          className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      {financialUnlocked && (
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditRoom(room)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[rgba(11,18,32,0.16)] bg-white hover:bg-[#EEF2F8] text-xs font-medium text-[#0B1220]"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" /> Edit
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === room.id}
                              onClick={() => void handleDeleteRoom(room)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#C5221F]/25 bg-[#FDE7E5] hover:bg-[#C5221F] hover:text-white text-xs font-medium text-[#C5221F] disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Hapus
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Form Tambah Unit Kamar (Khusus Kunci Keuangan) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden h-fit">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2 bg-slate-50/70">
            <Plus className="w-4 h-4 text-indigo-600" />
            <h2 className="font-semibold text-slate-900">Tambah Unit Kamar</h2>
          </div>

          {!financialUnlocked ? (
            <div className="p-5 text-xs text-[#5A6475]">
              Buka Kunci Keuangan untuk menambahkan unit kamar baru.
            </div>
          ) : (
          <form onSubmit={handleAddRoom} className="p-5 space-y-3.5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Nomor Kamar <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={roomNomor}
                onChange={(e) => setRoomNomor(e.target.value)}
                placeholder="Contoh: 106"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Lantai
              </label>
              <input
                type="number"
                value={roomLantai}
                onChange={(e) => setRoomLantai(e.target.value)}
                placeholder="Contoh: 1"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tipe Kamar <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={roomTypeId}
                onChange={(e) => setRoomTypeId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="" disabled>
                  Pilih tipe kamar
                </option>
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.nama} (Maks {rt.kapasitas} tamu)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Status Awal
              </label>
              <select
                value={roomStatus}
                onChange={(e) => setRoomStatus(e.target.value as RoomStatus)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Catatan
              </label>
              <input
                type="text"
                value={roomCatatan}
                onChange={(e) => setRoomCatatan(e.target.value)}
                placeholder="Catatan opsional"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={submittingRoom || roomTypes.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-medium rounded-lg transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{submittingRoom ? 'Menambahkan...' : 'Tambah Unit Kamar'}</span>
            </button>
          </form>
          )}
        </div>
      </section>

      {/* Modal Edit Unit Kamar */}
      {editingRoom && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/45 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-room-title"
            className="bg-white rounded-[20px] border border-[rgba(11,18,32,0.08)] max-w-md w-full p-6 space-y-4 cd-float-shadow"
          >
            <div className="flex items-center justify-between border-b border-[rgba(11,18,32,0.08)] pb-3">
              <h2 id="edit-room-title" className="font-semibold text-[#0B1220]">
                Edit Kamar {editingRoom.nomor}
              </h2>
              <button
                type="button"
                aria-label="Tutup dialog edit kamar"
                onClick={() => setEditingRoom(null)}
                className="p-1 text-[#5A6475] hover:text-[#0B1220]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEditRoom(e)} className="space-y-3.5">
              <div>
                <label htmlFor="edit-room-nomor" className="block text-xs font-medium text-[#0B1220] mb-1">
                  Nomor Kamar *
                </label>
                <input
                  id="edit-room-nomor"
                  type="text"
                  required
                  value={editRoomForm.nomor}
                  onChange={(e) => setEditRoomForm({ ...editRoomForm, nomor: e.target.value })}
                  className="w-full px-3 py-2 border border-[#7C8799] rounded-[12px] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-room-lantai" className="block text-xs font-medium text-[#0B1220] mb-1">
                    Lantai
                  </label>
                  <input
                    id="edit-room-lantai"
                    type="number"
                    value={editRoomForm.lantai}
                    onChange={(e) => setEditRoomForm({ ...editRoomForm, lantai: e.target.value })}
                    className="w-full px-3 py-2 border border-[#7C8799] rounded-[12px] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="edit-room-type" className="block text-xs font-medium text-[#0B1220] mb-1">
                    Tipe Kamar *
                  </label>
                  <select
                    id="edit-room-type"
                    required
                    value={editRoomForm.roomTypeId}
                    onChange={(e) => setEditRoomForm({ ...editRoomForm, roomTypeId: e.target.value })}
                    className="w-full px-3 py-2 border border-[#7C8799] rounded-[12px] text-sm bg-white"
                  >
                    {roomTypes.map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="edit-room-status" className="block text-xs font-medium text-[#0B1220] mb-1">
                  Status
                </label>
                <select
                  id="edit-room-status"
                  value={editRoomForm.status}
                  onChange={(e) =>
                    setEditRoomForm({ ...editRoomForm, status: e.target.value as RoomStatus })
                  }
                  className="w-full px-3 py-2 border border-[#7C8799] rounded-[12px] text-sm bg-white"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="edit-room-catatan" className="block text-xs font-medium text-[#0B1220] mb-1">
                  Catatan
                </label>
                <input
                  id="edit-room-catatan"
                  type="text"
                  value={editRoomForm.catatan}
                  onChange={(e) => setEditRoomForm({ ...editRoomForm, catatan: e.target.value })}
                  className="w-full px-3 py-2 border border-[#7C8799] rounded-[12px] text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#0B1220]">
                <input
                  type="checkbox"
                  checked={editRoomForm.aktif}
                  onChange={(e) => setEditRoomForm({ ...editRoomForm, aktif: e.target.checked })}
                />
                <span>Kamar aktif digunakan</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[rgba(11,18,32,0.08)]">
                <button
                  type="button"
                  disabled={savingEditRoom}
                  onClick={() => setEditingRoom(null)}
                  className="px-4 py-2 text-xs font-medium text-[#0B1220] border border-[rgba(11,18,32,0.16)] rounded-full hover:bg-[#EEF2F8]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEditRoom}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#1257E3] hover:bg-[#0E46BD] rounded-full disabled:opacity-50"
                >
                  {savingEditRoom ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Tipe Kamar */}
      {editingRoomType && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/45 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-rt-title"
            className="bg-white rounded-[20px] border border-[rgba(11,18,32,0.08)] max-w-md w-full p-6 space-y-4 cd-float-shadow"
          >
            <div className="flex items-center justify-between border-b border-[rgba(11,18,32,0.08)] pb-3">
              <h2 id="edit-rt-title" className="font-semibold text-[#0B1220]">
                Edit Tipe Kamar
              </h2>
              <button
                type="button"
                aria-label="Tutup dialog edit tipe kamar"
                onClick={() => setEditingRoomType(null)}
                className="p-1 text-[#5A6475] hover:text-[#0B1220]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEditRoomType(e)} className="space-y-3.5">
              <div>
                <label htmlFor="edit-rt-nama" className="block text-xs font-medium text-[#0B1220] mb-1">
                  Nama Tipe *
                </label>
                <input
                  id="edit-rt-nama"
                  type="text"
                  required
                  value={editRtForm.nama}
                  onChange={(e) => setEditRtForm({ ...editRtForm, nama: e.target.value })}
                  className="w-full px-3 py-2 border border-[#7C8799] rounded-[12px] text-sm"
                />
              </div>

              <div>
                <label htmlFor="edit-rt-kapasitas" className="block text-xs font-medium text-[#0B1220] mb-1">
                  Kapasitas (Orang) *
                </label>
                <input
                  id="edit-rt-kapasitas"
                  type="number"
                  min={1}
                  required
                  value={editRtForm.kapasitas}
                  onChange={(e) => setEditRtForm({ ...editRtForm, kapasitas: e.target.value })}
                  className="w-full px-3 py-2 border border-[#7C8799] rounded-[12px] text-sm"
                />
              </div>

              <div>
                <label htmlFor="edit-rt-fasilitas" className="block text-xs font-medium text-[#0B1220] mb-1">
                  Fasilitas (pisahkan dengan koma)
                </label>
                <input
                  id="edit-rt-fasilitas"
                  type="text"
                  value={editRtForm.fasilitas}
                  onChange={(e) => setEditRtForm({ ...editRtForm, fasilitas: e.target.value })}
                  className="w-full px-3 py-2 border border-[#7C8799] rounded-[12px] text-sm"
                />
              </div>

              <div>
                <label htmlFor="edit-rt-deskripsi" className="block text-xs font-medium text-[#0B1220] mb-1">
                  Deskripsi
                </label>
                <textarea
                  id="edit-rt-deskripsi"
                  rows={2}
                  value={editRtForm.deskripsi}
                  onChange={(e) => setEditRtForm({ ...editRtForm, deskripsi: e.target.value })}
                  className="w-full px-3 py-2 border border-[#7C8799] rounded-[12px] text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#0B1220]">
                <input
                  type="checkbox"
                  checked={editRtForm.aktif}
                  onChange={(e) => setEditRtForm({ ...editRtForm, aktif: e.target.checked })}
                />
                <span>Tipe kamar aktif</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[rgba(11,18,32,0.08)]">
                <button
                  type="button"
                  disabled={savingEditRt}
                  onClick={() => setEditingRoomType(null)}
                  className="px-4 py-2 text-xs font-medium text-[#0B1220] border border-[rgba(11,18,32,0.16)] rounded-full hover:bg-[#EEF2F8]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEditRt}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#1257E3] hover:bg-[#0E46BD] rounded-full disabled:opacity-50"
                >
                  {savingEditRt ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
