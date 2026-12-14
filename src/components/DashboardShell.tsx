'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  BarChart3,
  BedDouble,
  Building2,
  CalendarCheck,
  CreditCard,
  DollarSign,
  LogOut,
  Menu,
  Moon,
  Receipt,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import type { AuthUser } from '@/lib/auth'
import {
  FinancialKeyControl,
  FinancialKeyProvider,
} from '@/components/FinancialKeyContext'
import { DEFAULT_PROPERTY_NAME } from '@/lib/property-branding'

interface NavItem {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operasional',
    items: [
      { href: '/reservasi', label: 'Reservasi & Front Desk', icon: CalendarCheck },
      { href: '/folio', label: 'Folio & Kasir', icon: Receipt },
      { href: '/tamu', label: 'Data Tamu', icon: Users },
    ],
  },
  {
    label: 'Keuangan & Laporan',
    items: [
      { href: '/laporan', label: 'Daily Flash & Laporan', icon: BarChart3 },
      { href: '/pengeluaran', label: 'Pengeluaran & Kas Kecil', icon: DollarSign },
      { href: '/tutup-hari', label: 'Tutup Hari (Night Audit)', icon: Moon },
    ],
  },
  {
    label: 'Pengaturan',
    items: [
      { href: '/kamar', label: 'Master Kamar', icon: BedDouble },
      { href: '/tarif', label: 'Daftar Tarif', icon: CreditCard },
      { href: '/properti', label: 'Setup Properti & Pajak', icon: Building2 },
      { href: '/users', label: 'Pengguna & Audit Log', icon: ShieldCheck },
    ],
  },
]

export default function DashboardShell({
  user,
  propertyName = DEFAULT_PROPERTY_NAME,
  children,
}: {
  user: AuthUser
  propertyName?: string
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!sidebarOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setSidebarOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [sidebarOpen])

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
    router.refresh()
  }

  return (
    <FinancialKeyProvider>
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FCFCFE] text-[#0B1220]">
      <a href="#main-content" className="cd-skip-link">
        Lewati ke konten utama
      </a>

      {/* Mobile Header */}
      <header className="md:hidden flex items-center justify-between bg-white/85 backdrop-blur-md text-[#0B1220] border-b border-[rgba(11,18,32,0.08)] px-4 py-2.5 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 font-semibold text-base min-w-0">
          <div className="w-8 h-8 rounded-[10px] bg-[#1257E3] flex items-center justify-center text-white shrink-0">
            <Building2 className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="truncate font-[family-name:var(--font-display)]">{propertyName}</span>
        </div>
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full border border-[rgba(11,18,32,0.16)] bg-white hover:bg-[#EEF2F8] text-xs font-medium text-[#0B1220]"
          aria-expanded={sidebarOpen}
          aria-controls="dashboard-sidebar"
          aria-label={sidebarOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
        >
          {sidebarOpen ? (
            <X className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Menu className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{sidebarOpen ? 'Tutup' : 'Menu'}</span>
        </button>
      </header>

      {/* Backdrop on mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#0B1220]/45 z-30 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        id="dashboard-sidebar"
        aria-label="Navigasi utama"
        className={`fixed md:sticky top-0 left-0 z-40 h-screen w-68 bg-white border-r border-[rgba(11,18,32,0.08)] text-[#0B1220] flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-5 border-b border-[rgba(11,18,32,0.08)]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[10px] bg-[#1257E3] flex items-center justify-center text-white shrink-0">
              <Building2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-[15px] leading-tight truncate font-[family-name:var(--font-display)] text-[#0B1220]">
                {propertyName}
              </p>
              <p className="text-xs text-[#5A6475]">Operasional Harian</p>
            </div>
          </div>
        </div>

        <nav aria-label="Menu utama" className="flex-1 overflow-y-auto p-3 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-3.5 pt-1 pb-0.5 text-[11px] font-semibold text-[#5A6475]">
                {group.label}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon
                const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 min-h-[44px] px-3.5 py-2 rounded-full text-sm font-medium transition ${
                      isActive
                        ? 'bg-[#DCEBFD] text-[#1257E3] font-semibold'
                        : 'text-[#5A6475] hover:bg-[#EEF2F8] hover:text-[#0B1220]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-[rgba(11,18,32,0.08)] space-y-3 bg-[#FCFCFE]">
          <FinancialKeyControl />
          <div className="px-1 text-xs">
            <p className="font-semibold text-[#0B1220] truncate">{user.nama}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-white border border-[rgba(11,18,32,0.16)] hover:bg-[#FDE7E5] hover:text-[#C5221F] hover:border-[#C5221F]/25 text-[#0B1220] text-xs font-medium transition"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 p-4 md:p-6 lg:p-8 focus:outline-none">
        {children}
      </main>
    </div>
    </FinancialKeyProvider>
  )
}
