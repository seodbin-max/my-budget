// DESIGN.md "분류 색과 아이콘" 표. 색은 [라이트 색, 라이트 바탕, 다크 색, 다크 바탕].
import type { Category } from './records'

export interface CategoryStyle {
  name: string
  icon: string
  colors: readonly [string, string, string, string]
}

const table: CategoryStyle[] = [
  { name: '배달', icon: 'bike', colors: ['#d9480f', '#ffe4da', '#ff8348', '#59312a'] },
  { name: '외식·카페', icon: 'coffee', colors: ['#a45a12', '#f5e5da', '#e5914a', '#49332b'] },
  { name: '식료품·편의점', icon: 'shopping-basket', colors: ['#2b8a3e', '#e0ede0', '#62bd6d', '#244135'] },
  { name: '생활·가전', icon: 'lamp-desk', colors: ['#0b7a8f', '#dfeaee', '#5bb3c9', '#1d3c4c'] },
  { name: '반려묘', icon: 'cat', colors: ['#c2417c', '#f9e3ea', '#fb76ad', '#4e2f46'] },
  { name: '패션', icon: 'shirt', colors: ['#c2255c', '#fae1e5', '#ff7099', '#502a3d'] },
  { name: '뷰티·위생', icon: 'sparkles', colors: ['#9c36b5', '#f2e1f4', '#e279fa', '#412d57'] },
  { name: '교통·차량', icon: 'bus', colors: ['#1971c2', '#e3e8f6', '#6ba9ff', '#213a5a'] },
  { name: '여행·숙박', icon: 'plane', colors: ['#0c8599', '#e0ecef', '#57b7cc', '#1e3f4f'] },
  { name: '의료·건강', icon: 'heart-pulse', colors: ['#d6303a', '#ffe2df', '#ff807b', '#572d33'] },
  { name: '주거·공과금', icon: 'house', colors: ['#6741d9', '#ece1fa', '#b786ff', '#332e61'] },
  { name: '통신·구독', icon: 'wifi', colors: ['#3b5bdb', '#e7e5fa', '#8b98ff', '#283361'] },
  { name: '문화·취미·게임', icon: 'gamepad-2', colors: ['#7b3fe4', '#efe2fc', '#cb86ff', '#382e64'] },
  { name: '교육·도서', icon: 'book-open', colors: ['#2f7a55', '#dfeae4', '#69b38b', '#233c3b'] },
  { name: '투자·트레이딩', icon: 'trending-up', colors: ['#087f5b', '#deebe5', '#55b991', '#1d3e3d'] },
  { name: '기부·선물', icon: 'gift', colors: ['#c93a6e', '#fbe3e8', '#ff78a6', '#512e42'] },
  { name: '기타', icon: 'ellipsis', colors: ['#5d6777', '#e5e7e9', '#9ba5b7', '#2e3745'] },
  { name: '미분류', icon: 'circle-help', colors: ['#5d6777', '#e5e7e9', '#9ba5b7', '#2e3745'] },
]

const unknown = table[table.length - 1]!

// 기획서 7번 "처음 들어 있는 분류 18개"의 순서
const DEFAULT_ORDER = [
  '배달', '외식·카페', '식료품·편의점', '반려묘', '생활·가전', '뷰티·위생', '패션', '교통·차량', '여행·숙박',
  '의료·건강', '주거·공과금', '통신·구독', '문화·취미·게임', '교육·도서', '투자·트레이딩', '기부·선물', '기타', '미분류',
]

export const DEFAULT_CATEGORIES: readonly Category[] = DEFAULT_ORDER.map((name, order) => {
  const style = table.find((s) => s.name === name)!
  return { id: `builtin-${order + 1}`, name, icon: style.icon, color: style.colors[0], order, hidden: false, builtIn: true }
})

/** 색은 저장된 색 → 이름 순, 아이콘은 저장된 아이콘 → 이름 순으로 표에서 찾는다. */
export function categoryStyle(category: Category | undefined): CategoryStyle {
  if (!category) return unknown
  const named = table.find((s) => s.name === category.name)
  const colored = table.find((s) => s.colors[0] === category.color.toLowerCase())
  const colors = (colored ?? named ?? unknown).colors
  const icon = table.some((s) => s.icon === category.icon) ? category.icon : (named ?? unknown).icon
  return { name: category.name, icon, colors }
}
