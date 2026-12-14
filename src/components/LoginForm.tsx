'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Hotel, Lock, User, AlertCircle } from 'lucide-react'

export default function LoginForm({ propertyName }: { propertyName: string }) {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })

      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Login gagal')
        setLoading(false)
        return
      }

      if (data.mustChangePassword) {
        router.push('/ganti-password')
        router.refresh()
        return
      }

      router.push('/reservasi')
      router.refresh()
    } catch {
      setError('Gagal terhubung ke server')
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen cd-blueprint-grid flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[440px] rounded-[28px] bg-[#EEF2F8] p-2 border border-[rgba(11,18,32,0.08)] cd-float-shadow">
        <div className="bg-white rounded-[20px] border border-[rgba(11,18,32,0.08)] p-7 sm:p-8 space-y-6">
          <div className="text-center space-y-2.5">
            <div className="mx-auto w-12 h-12 bg-[#1257E3] rounded-[10px] flex items-center justify-center text-white cd-primary-glow">
              <Hotel className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#0B1220]">
              {propertyName}
            </h1>
            <p className="text-sm text-[#5A6475]">Operasional Harian &amp; Laporan Laba</p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 p-3 text-sm text-[#C5221F] bg-[#FDE7E5] border border-[#C5221F]/20 rounded-[14px]"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-sm font-medium text-[#0B1220] mb-1.5">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#5A6475] absolute left-3.5 top-3.5" aria-hidden="true" />
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username"
                  className="w-full h-11 pl-10 pr-4 bg-white border border-[#7C8799] rounded-[14px] text-sm text-[#0B1220] placeholder:text-[#5A6475]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-[#0B1220] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#5A6475] absolute left-3.5 top-3.5" aria-hidden="true" />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full h-11 pl-10 pr-4 bg-white border border-[#7C8799] rounded-[14px] text-sm text-[#0B1220] placeholder:text-[#5A6475]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 px-6 bg-[#1257E3] hover:bg-[#0E46BD] active:bg-[#0B3A9E] disabled:bg-[#EEF2F8] disabled:text-[#5A6475] disabled:shadow-none text-white font-medium rounded-full text-[15px] transition cd-primary-glow"
            >
              {loading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}
