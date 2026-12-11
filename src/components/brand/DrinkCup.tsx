import { useId } from 'react'
import type { Product } from '@/types'
import { cn } from '@/lib/cn'

/**
 * Illustrated takeaway cup tinted with the drink's colour.
 * Used whenever a product has no uploaded photo, so the catalogue always
 * looks consistent.
 */
export function DrinkCup({ tint, topping, className }: { tint: string; topping?: string; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const liquid = `liq${uid}`
  const glass = `gl${uid}`
  const clip = `cl${uid}`
  return (
    <svg viewBox="0 0 100 124" className={className} aria-hidden>
      <defs>
        <linearGradient id={liquid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tint} stopOpacity="0.95" />
          <stop offset="1" stopColor={tint} stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id={glass} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.25" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="0.8" stopColor="#fff" stopOpacity="0.02" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.16" />
        </linearGradient>
        <clipPath id={clip}>
          <path d="M20 30h60l-7.5 82a6 6 0 0 1-6 5.4H33.5a6 6 0 0 1-6-5.4Z" />
        </clipPath>
      </defs>
      <ellipse cx="50" cy="119" rx="24" ry="3.5" fill="#000" opacity="0.35" />
      <g clipPath={`url(#${clip})`}>
        <rect x="10" y="44" width="80" height="80" fill={`url(#${liquid})`} />
        {/* ice cubes */}
        <rect x="31" y="50" width="14" height="13" rx="3" fill="#fff" opacity="0.22" transform="rotate(-12 38 56)" />
        <rect x="52" y="55" width="13" height="12" rx="3" fill="#fff" opacity="0.18" transform="rotate(14 58 61)" />
        <rect x="40" y="70" width="12" height="11" rx="3" fill="#fff" opacity="0.14" transform="rotate(6 46 75)" />
        {/* darker bottom for depth */}
        <rect x="10" y="96" width="80" height="30" fill="#000" opacity="0.12" />
        {topping && <path d="M10 44c8-7 14 3 22-3s14 4 22-2 16 3 26-2v12H10Z" fill={topping} />}
        <rect x="10" y="24" width="80" height="100" fill={`url(#${glass})`} />
      </g>
      {/* cup outline */}
      <path d="M20 30h60l-7.5 82a6 6 0 0 1-6 5.4H33.5a6 6 0 0 1-6-5.4Z" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.5" />
      {/* label */}
      <rect x="36" y="76" width="28" height="18" rx="4" fill="#fff" opacity="0.9" />
      <text x="50" y="88.5" textAnchor="middle" fontSize="9" fontWeight="800" fontStyle="italic" fill="#0c111b" fontFamily="Inter Variable, sans-serif">
        ADT
      </text>
      {/* dome lid */}
      <path d="M17 30h66" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 29c0-10 12-15 28-15s28 5 28 15" fill="#fff" fillOpacity="0.1" stroke="#fff" strokeOpacity="0.4" strokeWidth="1.5" />
      {/* straw */}
      <path d="M56 15 63 1" stroke="#fff" strokeOpacity="0.55" strokeWidth="4" strokeLinecap="round" />
      {/* highlight */}
      <path d="M25 36 31 106" stroke="#fff" strokeOpacity="0.35" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

/** Product photo if uploaded, otherwise the drink illustration */
export function ProductImage({ product, className }: { product: Pick<Product, 'name' | 'tint' | 'topping' | 'imageUrl'>; className?: string }) {
  if (product.imageUrl) {
    return <img src={product.imageUrl} alt="" className={cn('object-cover', className)} loading="lazy" />
  }
  return <DrinkCup tint={product.tint} topping={product.topping} className={className} />
}
