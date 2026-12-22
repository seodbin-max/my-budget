// 기획서 7번의 카드, 분류, 점검, 설정. 화면과 계산은 각 작업에서 만들고, 지금은 백업에 쓰는 모양만 있다.

export interface Card {
  id: string
  name: string
  issuer: string
  color: string
  aliases: string[]
  order: number
  goals: number[]
  periodStartDay: number
  excludedCategories: string[]
  installmentMode: 'full' | 'monthly' | 'exclude'
  active: boolean
}

export interface Category {
  id: string
  name: string
  icon: string
  color: string
  order: number
  hidden: boolean
  builtIn: boolean
}

export interface Check {
  /** 0 = 일요일 */
  weekday: number
  lastCheckedAt: string | null
  history: string[]
}

export interface Settings {
  darkMode: 'system' | 'on' | 'off'
  textScale: number
  homeSections: string[]
}

/** 가맹점 이름 → 분류 id */
export type MerchantCategory = Record<string, string>

export const DEFAULT_CHECK: Check = { weekday: 0, lastCheckedAt: null, history: [] }

export const DEFAULT_SETTINGS: Settings = {
  darkMode: 'system',
  textScale: 100,
  homeSections: ['categories', 'fixed', 'cards', 'settle'],
}
