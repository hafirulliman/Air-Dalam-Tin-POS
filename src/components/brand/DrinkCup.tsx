import { useId } from 'react'
import type { Product } from '@/types'
import { cn } from '@/lib/cn'
import { useAppData } from '@/store/dataStore'

/** How the drink inside the can looks */
export type DrinkStyle = 'milky' | 'yogurt' | 'sparkle' | 'tea' | 'cloud' | 'plain'

/**
 * Colour of each flavour, found in the drink's name. When a name has two
 * flavours (e.g. "Choco Berry"), the first word is the main colour.
 */
const FLAVOURS: [RegExp, string][] = [
  [/rootbeer|root beer/i, '#6b3420'],
  [/cookie/i, '#a8774e'],
  [/choco/i, '#7b4a2d'],
  [/strawberr/i, '#f2557f'],
  [/blueberr/i, '#5563d6'],
  [/berry|raspberr/i, '#c22a63'],
  [/mango/i, '#f7a520'],
  [/peach/i, '#fb9a6e'],
  [/lychee|laici/i, '#f4b9c8'],
  [/lemon|lime/i, '#f2d43a'],
  [/mint/i, '#43c59e'],
  [/matcha|green tea/i, '#7fae45'],
  [/grape|anggur/i, '#8a4fc4'],
  [/orange|oren/i, '#f7891f'],
  [/watermelon|tembikai/i, '#f2536a'],
  [/banana|pisang/i, '#f3dc6b'],
  [/caramel|karamel/i, '#c98a3d'],
  [/coffee|kopi/i, '#6f4a33'],
  [/vanilla/i, '#f1e3b5'],
]

/** Up to two flavour colours found in the name (main first) */
export function flavourColours(name: string): string[] {
  const found: { at: number; colour: string }[] = []
  for (const [re, colour] of FLAVOURS) {
    const m = re.exec(name)
    if (m && !found.some((f) => f.colour === colour)) found.push({ at: m.index, colour })
  }
  return found
    .sort((a, b) => a.at - b.at)
    .slice(0, 2)
    .map((f) => f.colour)
}

/** Style from the category (or from the name when there is no category) */
export function drinkStyle(categoryName: string | undefined, name: string): DrinkStyle {
  const s = categoryName ?? name
  if (/milk/i.test(s)) return 'milky'
  if (/yog/i.test(s)) return 'yogurt'
  if (/sparkl|soda|fizz/i.test(s)) return 'sparkle'
  if (/\btea\b|\bteh\b/i.test(s)) return 'tea'
  if (/cloud|float|foam/i.test(s)) return 'cloud'
  return 'plain'
}

/** Mixes a hex colour with white (amount 0..1) */
function lighten(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16)
  if (Number.isNaN(n)) return hex
  const mix = (c: number) => Math.round(c + (255 - c) * amount)
  const r = mix((n >> 16) & 255)
  const g = mix((n >> 8) & 255)
  const b = mix(n & 255)
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`
}

const BODY = 'M27 16h46v95a7 7 0 0 1-7 7H34a7 7 0 0 1-7-7Z'
const MILK = '#f8f1e6'
/** Teh O: every Tea drink is tea-coloured, with its flavour syrup at the bottom */
const TEH_O = '#b8621f'
/** Blue soda layer on top of every Sparkle drink */
const SPARKLE_TOP = '#3f9cf0'

/**
 * The Air Dalam Tin 500ml clear can with the mascot in the middle.
 * Used whenever a product has no uploaded photo.
 */
export function DrinkCup({
  colours,
  style,
  topping,
  className,
}: {
  /** Main flavour colour, then an optional second one */
  colours: string[]
  style: DrinkStyle
  topping?: string
  className?: string
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const clip = `cl${uid}`
  const glass = `gl${uid}`
  const metal = `mt${uid}`
  const main = colours[0]
  const second = colours[1] ?? main

  let liquid
  if (style === 'milky') {
    // Milk with long flavour streaks running down the can
    liquid = (
      <>
        <rect x="20" y="14" width="60" height="108" fill={MILK} />
        <g fill="none" strokeLinecap="round">
          <path d="M29 20c5 14-3 22 2 36s-4 24 1 40 0 14 1 20" stroke={main} strokeWidth="5" opacity=".85" />
          <path d="M41 20c-4 12 5 22 0 34s5 22-1 34 4 18 1 30" stroke={second} strokeWidth="3" opacity=".75" />
          <path d="M55 20c4 16-4 24 1 38s-5 20 0 34 2 16-1 26" stroke={main} strokeWidth="4.5" opacity=".8" />
          <path d="M68 20c-3 14 5 24 0 36s4 22-1 36 2 16 0 26" stroke={second} strokeWidth="3.5" opacity=".75" />
          <path d="M26 40c7 5 12-6 20 0s12 4 18-2 8 2 10 4" stroke={main} strokeWidth="2.6" opacity=".6" />
          <path d="M26 78c8-4 10 7 18 2s12-6 18 0 10 2 12-2" stroke={second} strokeWidth="2.4" opacity=".6" />
        </g>
      </>
    )
  } else if (style === 'yogurt') {
    // Pastel yogurt in soft white layers, with fruit bits
    liquid = (
      <>
        <rect x="20" y="14" width="60" height="108" fill={lighten(main, 0.5)} />
        <path d="M20 36c10-6 18 6 30 0s20 4 30-2v14c-10 6-20-4-30 2s-20-6-30 0Z" fill="#fff" opacity=".7" />
        <path d="M20 64c12 6 18-6 30 0s20-6 30 0v12c-10-6-20 6-30 0s-18 6-30 0Z" fill="#fff" opacity=".6" />
        <path d="M20 90c10-5 20 5 30 0s20 4 30-1v8c-10 5-20-4-30 1s-20-5-30 0Z" fill="#fff" opacity=".5" />
        <g fill={second}>
          <circle cx="33" cy="28" r="2.6" />
          <circle cx="63" cy="31" r="2.2" />
          <circle cx="35" cy="58" r="2.4" />
          <circle cx="66" cy="58" r="2.8" />
          <circle cx="32" cy="84" r="2.2" />
          <circle cx="67" cy="86" r="2.6" />
          <circle cx="48" cy="101" r="2" />
        </g>
      </>
    )
  } else {
    liquid = (
      <>
        <rect x="20" y="14" width="60" height="108" fill={style === 'tea' ? TEH_O : main} />
        <rect x="33" y="24" width="10" height="9" rx="2" fill="#fff" opacity=".22" transform="rotate(-12 38 28)" />
        <rect x="55" y="28" width="9" height="9" rx="2" fill="#fff" opacity=".18" transform="rotate(14 59 32)" />
        {style === 'sparkle' && (
          <g fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1">
            <circle cx="33" cy="98" r="1.6" />
            <circle cx="35" cy="88" r="1.1" />
            <circle cx="66" cy="96" r="1.8" />
            <circle cx="64" cy="84" r="1.2" />
            <circle cx="68" cy="50" r="1.3" />
            <circle cx="31" cy="54" r="1.4" />
          </g>
        )}
        {style === 'sparkle' && (
          <path d="M20 14h60v20c-6 4-10-2-16 2s-10-3-16 1-10-3-16 1-8-2-12 0Z" fill={SPARKLE_TOP} />
        )}
        {style === 'cloud' && <path d="M20 14h60v12c-6 4-10-2-16 2s-10-3-16 1-10-3-16 1-8-2-12 0Z" fill={topping ?? MILK} />}
      </>
    )
  }

  return (
    <svg viewBox="0 0 100 124" className={className} aria-hidden>
      <defs>
        <clipPath id={clip}>
          <path d={BODY} />
        </clipPath>
        <linearGradient id={glass} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset=".2" stopColor="#fff" stopOpacity=".05" />
          <stop offset=".85" stopColor="#fff" stopOpacity=".03" />
          <stop offset="1" stopColor="#fff" stopOpacity=".22" />
        </linearGradient>
        <linearGradient id={metal} x1="0" x2="1">
          <stop offset="0" stopColor="#8c94a3" />
          <stop offset=".35" stopColor="#eef1f5" />
          <stop offset=".7" stopColor="#b9c0cc" />
          <stop offset="1" stopColor="#7d8594" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="120" rx="26" ry="3" fill="#000" opacity=".35" />
      <g clipPath={`url(#${clip})`}>
        {liquid}
        {/* syrup settled at the bottom */}
        {style === 'tea' ? (
          // Tea: a deeper layer of the flavour so lemon, mango, peach… still show
          <path d="M20 96c6-3 10 2 16 0s10-3 16 0 10 2 16-1 8 1 12 0v26H20Z" fill={main} />
        ) : (
          <>
            <rect x="20" y="105" width="60" height="16" fill={main} />
            <rect x="20" y="105" width="60" height="16" fill="#000" opacity=".2" />
          </>
        )}
        <rect x="20" y="10" width="60" height="110" fill={`url(#${glass})`} />
      </g>
      <path d={BODY} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.2" />
      <rect x="30.5" y="22" width="2.4" height="84" rx="1.2" fill="#fff" opacity=".45" />
      {/* Air Dalam Tin mascot, centred between the lid and the bottom */}
      <image href="/brand/mascot-small.webp" x="38.5" y="44" width="23" height="46" preserveAspectRatio="xMidYMid meet" />
      {/* aluminium lid */}
      <rect x="26" y="7" width="48" height="10" rx="3.5" fill={`url(#${metal})`} stroke="#5c6472" strokeWidth=".6" />
      <rect x="26" y="12" width="48" height="1" fill="#5c6472" opacity=".5" />
    </svg>
  )
}

/** Product photo if uploaded, otherwise the can in the flavour's colours */
export function ProductImage({
  product,
  className,
}: {
  product: Pick<Product, 'name' | 'tint' | 'topping' | 'imageUrl'> & { categoryId?: string }
  className?: string
}) {
  const categoryName = useAppData((s) => s.categories.find((c) => c.id === product.categoryId)?.name)
  if (product.imageUrl) {
    return <img src={product.imageUrl} alt="" className={cn('object-cover', className)} loading="lazy" />
  }
  const found = flavourColours(product.name)
  return (
    <DrinkCup
      colours={found.length ? found : [product.tint]}
      style={drinkStyle(categoryName, product.name)}
      topping={product.topping}
      className={className}
    />
  )
}
