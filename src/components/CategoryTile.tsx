import {
  Bike, BookOpen, Bus, Cat, CircleQuestionMark, Coffee, Ellipsis, Flame, Gamepad2, Gift, HeartPulse, House,
  LampDesk, Plane, Shirt, ShoppingBasket, Sparkles, TrendingUp, Wifi, Zap, type LucideIcon,
} from 'lucide-react'
import type { CSSProperties } from 'react'
import { categoryStyle } from '@/lib/categoryStyle'
import type { Category } from '@/lib/records'

const icons: Record<string, LucideIcon> = {
  bike: Bike,
  'book-open': BookOpen,
  bus: Bus,
  cat: Cat,
  'circle-help': CircleQuestionMark,
  coffee: Coffee,
  ellipsis: Ellipsis,
  flame: Flame,
  'gamepad-2': Gamepad2,
  gift: Gift,
  'heart-pulse': HeartPulse,
  house: House,
  'lamp-desk': LampDesk,
  plane: Plane,
  shirt: Shirt,
  'shopping-basket': ShoppingBasket,
  sparkles: Sparkles,
  'trending-up': TrendingUp,
  wifi: Wifi,
  zap: Zap,
}

/** 고정지출은 분류 색을 쓰고 전기·가스는 아이콘만 바꾼다(DESIGN.md). */
export function utilityIcon(name: string): string | undefined {
  return name.includes('전기') ? 'zap' : name.includes('가스') ? 'flame' : undefined
}

/** 분류 색을 CSS 변수로. category-tile, category-stroke 클래스가 라이트·다크를 고른다. */
export function categoryVars(category: Category | undefined): CSSProperties {
  const [color, background, darkColor, darkBackground] = categoryStyle(category).colors
  return {
    '--tile': color,
    '--tile-bg': background,
    '--tile-dark': darkColor,
    '--tile-bg-dark': darkBackground,
  } as CSSProperties
}

/** DESIGN.md 아이콘 타일. 크기는 44, 48, 52, 모서리는 크기의 34%. */
export function CategoryTile({ category, size = 44, icon }: { category?: Category; size?: 44 | 48 | 52; icon?: string }) {
  const style = categoryStyle(category)
  const Icon = icons[icon ?? style.icon] ?? CircleQuestionMark
  return (
    <span
      aria-hidden="true"
      className={`category-tile grid shrink-0 place-items-center rounded-[34%] ${size === 52 ? 'size-13' : size === 48 ? 'size-12' : 'size-11'}`}
      style={categoryVars(category)}
    >
      <Icon size={size === 52 ? 28 : size === 48 ? 26 : 24} strokeWidth={1.8} fill="currentColor" fillOpacity={0.2} />
    </span>
  )
}
