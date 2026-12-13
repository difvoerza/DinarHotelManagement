'use client'

import { useState, type ReactNode } from 'react'
import PrintButton from './PrintButton'

type PaperSize = '80mm' | '58mm' | 'a4'

const PAPER_OPTIONS: Array<{ value: PaperSize; label: string }> = [
  { value: '80mm', label: 'Thermal 80mm' },
  { value: '58mm', label: 'Thermal 58mm' },
  { value: 'a4', label: 'A4' },
]

export default function ThermalReceiptView({ children }: { children: ReactNode }) {
  const [paperSize, setPaperSize] = useState<PaperSize>('80mm')

  const pageCss =
    paperSize === 'a4'
      ? '@page { size: A4; margin: 12mm; }'
      : `@page { size: ${paperSize} auto; margin: 2mm 3mm; }`

  const containerClass =
    paperSize === '58mm'
      ? 'w-[58mm] max-w-full p-2.5 text-[10px] leading-snug font-mono'
      : paperSize === '80mm'
        ? 'w-[80mm] max-w-full p-3.5 text-[11px] leading-snug font-mono'
        : 'w-full max-w-3xl p-6 text-sm leading-normal'

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-3 print:min-h-0 print:bg-white print:p-0">
      <style>{`${pageCss} @media print { html, body { background: #ffffff !important; margin: 0; padding: 0; } }`}</style>

      <div className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs">
          {PAPER_OPTIONS.map((option) => {
            const active = paperSize === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setPaperSize(option.value)}
                className={`rounded-md px-2.5 py-1.5 font-medium transition cursor-pointer ${
                  active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>
        <PrintButton />
      </div>

      <main
        data-paper-size={paperSize}
        className={`mx-auto bg-white text-black shadow-sm border border-slate-200 print:w-full print:max-w-none print:border-0 print:shadow-none print:p-0 ${containerClass}`}
      >
        {children}
      </main>
    </div>
  )
}
