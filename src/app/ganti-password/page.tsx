'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { KeyRound, Lock, AlertCircle, CheckCircle2 } from 'lucide-react'

export default function ChangePasswordPage() {
  const router = useRouter()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (newPassword.length < 8) {
      setError('Password baru minimal 8 karakter.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password baru tidak cocok.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      })

      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Gagal mengganti password.')
        setLoading(false)
        return
      }

      setSuccess(true)
      router.push('/reservasi')
      router.refresh()
    } catch {
      setError('Gagal terhubung ke server.')
      setLoading(false)
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
    router.refresh()
  }

  return (
    <div className="min-h-screen cd-blueprint-grid flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[440px] rounded-[28px] bg-[#EEF2F8] p-2 border border-[rgba(11,18,32,0.08)] cd-float-shadow">
        <div className="bg-white rounded-[20px] border border-[rgba(11,18,32,0.08)] p-7 sm:p-8 space-y-6">
          <div className="text-center space-y-2.5">
            <div className="mx-auto w-12 h-12 bg-[#1257E3] rounded-[10px] flex items-center justify-center text-white cd-primary-glow">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#0B1220]">Wajib Ganti Password</h1>
            <p className="text-sm text-[#5A6475]">
              Demi keamanan akun, silakan ganti password bawaan sebelum melanjutkan.
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 text-sm text-[#C5221F] bg-[#FDE7E5] border border-[#C5221F]/20 rounded-[14px]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 p-3 text-sm text-[#176B39] bg-[#DFF5E4] border border-[#176B39]/20 rounded-[14px]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Password berhasil diperbarui. Mengalihkan...</span>
            </div>
          )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Password Saat Ini
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Masukkan password saat ini"
                className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Password Baru (min. 8 karakter)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Masukkan password baru"
                className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Konfirmasi Password Baru
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password baru"
                className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || success}
            className="w-full h-12 px-6 bg-[#1257E3] hover:bg-[#0E46BD] active:bg-[#0B3A9E] disabled:bg-[#EEF2F8] disabled:text-[#5A6475] disabled:shadow-none text-white font-medium rounded-full text-[15px] transition cursor-pointer cd-primary-glow"
          >
            {loading ? 'Menyimpan...' : 'Simpan Password Baru'}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full h-11 px-6 bg-white hover:bg-[#EEF2F8] text-[#0B1220] border border-[rgba(11,18,32,0.16)] font-medium rounded-full text-sm transition cursor-pointer"
          >
            Keluar
          </button>
        </form>
        </div>
      </div>
    </div>
  )
}
