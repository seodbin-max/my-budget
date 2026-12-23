// 기획서 7번의 백업 파일. 이전용 파일도 같은 형식이다.
import { assertValidBudget, budgetKey, type Budget } from './budget'
import { toKoreaDate } from './date'
import { assertValidFixedRule, type FixedRule } from './fixed'
import { assertValidInstallment, type Installment } from './installment'
import type { Card, Category, Check, MerchantCategory, Settings } from './records'
import { assertValidTransaction, type Transaction } from './transaction'

export const BACKUP_APP = 'budget-solo'
export const BACKUP_VERSION = 1

export interface BackupData {
  transactions: Transaction[]
  installments: Installment[]
  fixedRules: FixedRule[]
  budgets: Budget[]
  cards: Card[]
  categories: Category[]
  check: Check
  settings: Settings
  merchantCategory: MerchantCategory
}

export interface Backup extends BackupData {
  app: typeof BACKUP_APP
  version: typeof BACKUP_VERSION
  /** 한국 시간 "YYYY-MM-DDTHH:mm:ss+09:00" */
  exportedAt: string
}

/** 불러올 수 없는 파일. message는 화면에 그대로 보여준다. */
export class BackupError extends Error {}

type Obj = Record<string, unknown>
type Check_ = (value: unknown) => boolean

const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str: Check_ = (v) => typeof v === 'string'
const int: Check_ = (v) => Number.isSafeInteger(v)
const bool: Check_ = (v) => typeof v === 'boolean'
const oneOf =
  (...values: string[]): Check_ =>
  (v) =>
    values.includes(v as string)
const listOf =
  (item: Check_): Check_ =>
  (v) =>
    Array.isArray(v) && v.every(item)
const orNull =
  (item: Check_): Check_ =>
  (v) =>
    v === null || item(v)
const shape =
  (fields: Record<string, Check_>): Check_ =>
  (v) =>
    isObject(v) && Object.entries(fields).every(([key, ok]) => ok(v[key]))

const perfOverride: Check_ = (v) => v === undefined || v === null || v === 'include' || v === 'exclude'

const transactionShape = shape({
  id: str,
  date: str,
  amount: int,
  payment: str,
  merchant: str,
  item: str,
  category: str,
  memo: str,
  kind: oneOf('expense', 'saving'),
  source: oneOf('import', 'manual', 'fixed', 'installment'),
  needsCheck: bool,
  perfOverride,
})
const installmentShape = shape({
  id: str,
  merchant: str,
  payment: str,
  category: str,
  purchaseDate: str,
  total: int,
  months: int,
  amounts: listOf(int),
  startFrom: int,
  status: oneOf('active', 'paidOff', 'cancelled'),
  perfOverride,
})
const fixedRuleShape = shape({
  id: str,
  kind: oneOf('expense', 'saving'),
  name: str,
  payment: str,
  category: str,
  day: int,
  startMonth: str,
  endMonth: orNull(str),
  amounts: listOf(shape({ from: str, amount: int })),
  variable: bool,
  skipped: listOf(str),
})
const budgetShape = shape({ month: str, scope: oneOf('once', 'onward'), category: orNull(str), amount: int })
const cardShape = shape({
  id: str,
  name: str,
  issuer: str,
  color: str,
  aliases: listOf(str),
  order: int,
  goals: listOf(int),
  periodStartDay: int,
  excludedCategories: listOf(str),
  installmentMode: oneOf('full', 'monthly', 'exclude'),
  active: bool,
})
const categoryShape = shape({ id: str, name: str, icon: str, color: str, order: int, hidden: bool, builtIn: bool })
const checkShape = shape({ weekday: int, lastCheckedAt: orNull(str), history: listOf(str) })
const settingsShape = shape({ darkMode: oneOf('system', 'on', 'off'), textScale: int, homeSections: listOf(str) })

function readList<T>(
  file: Obj,
  field: string,
  label: string,
  ok: Check_,
  keyOf: (item: T) => string,
  assert: (item: T) => void = () => {},
): T[] {
  const list = file[field]
  if (!Array.isArray(list)) throw new BackupError(`파일에 ${label} 목록이 없어요`)
  const keys = new Set<string>()
  list.forEach((item: unknown, index) => {
    const wrong = () => new BackupError(`${label} ${index + 1}번째 값이 올바르지 않아요`)
    if (!ok(item)) throw wrong()
    try {
      assert(item as T)
    } catch {
      throw wrong()
    }
    const key = keyOf(item as T)
    if (keys.has(key)) throw new BackupError(`${label}에 같은 번호가 두 번 있어요`)
    keys.add(key)
  })
  return list as T[]
}

/** 파일 글자를 읽고 전부 확인한다. 하나라도 틀리면 BackupError. */
export function parseBackup(text: string): Backup {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    throw new BackupError('파일이 깨졌거나 백업 파일이 아니에요')
  }
  if (!isObject(file) || file.app !== BACKUP_APP) throw new BackupError('이 앱의 백업 파일이 아니에요')
  if (file.version !== BACKUP_VERSION) throw new BackupError('이 앱이 읽을 수 없는 버전의 백업 파일이에요')
  if (!str(file.exportedAt)) throw new BackupError('파일을 만든 날짜가 없어요')
  if (!checkShape(file.check)) throw new BackupError('점검 기록이 올바르지 않아요')
  if (!settingsShape(file.settings)) throw new BackupError('설정이 올바르지 않아요')
  if (!isObject(file.merchantCategory) || !Object.values(file.merchantCategory).every(str)) {
    throw new BackupError('가맹점 분류가 올바르지 않아요')
  }

  const byId = (item: { id: string }) => item.id
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: file.exportedAt as string,
    transactions: readList<Transaction>(file, 'transactions', '거래', transactionShape, byId, assertValidTransaction),
    installments: readList<Installment>(file, 'installments', '할부', installmentShape, byId, assertValidInstallment),
    fixedRules: readList<FixedRule>(file, 'fixedRules', '고정', fixedRuleShape, byId, assertValidFixedRule),
    budgets: readList<Budget>(
      file,
      'budgets',
      '예산',
      budgetShape,
      (b) => budgetKey(b.month, b.scope, b.category),
      assertValidBudget,
    ),
    cards: readList<Card>(file, 'cards', '카드', cardShape, byId),
    categories: readList<Category>(file, 'categories', '분류', categoryShape, byId),
    check: file.check as Check,
    settings: file.settings as Settings,
    merchantCategory: file.merchantCategory as MerchantCategory,
  }
}

const seoulTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Seoul',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

export function createBackup(data: BackupData, now: Date): Backup {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: `${toKoreaDate(now)}T${seoulTime.format(now)}+09:00`,
    ...data,
  }
}

export function backupFileName(backup: Backup): string {
  return `가계부-백업-${backup.exportedAt.slice(0, 10)}.json`
}
