import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BackupError, backupFileName, parseBackup, type Backup } from '@/lib/backup'
import { monthSpending } from '@/lib/summary'
import { exportBackup, restoreBackup } from './backup'
import { setBudget } from './budgets'
import { db } from './db'
import { addFixedRule, skipFixedMonth } from './fixedRules'
import { addInstallment } from './installments'
import { applyDueCharges } from './schedule'
import { addTransaction, listTransactions } from './transactions'

// 지어낸 데이터
const today = '2026-12-22'
const now = new Date('2026-12-22T03:04:05Z')

const sample: Backup = {
  app: 'budget-solo',
  version: 1,
  exportedAt: '2026-12-22T12:00:00+09:00',
  transactions: [
    row('a', '2026-11-03', 10000),
    row('b', '2026-12-01', 6500),
    row('c', '2026-12-01', 6500), // 같은 값도 두 건
    { ...row('d', '2026-12-02', -3000), perfOverride: null, settlement: null } as never,
  ],
  installments: [],
  fixedRules: [],
  budgets: [],
  cards: [
    {
      id: '카드A',
      name: '카드A',
      issuer: '카드A',
      color: '#4a66e0',
      aliases: ['a'],
      order: 0,
      goals: [],
      periodStartDay: 1,
      excludedCategories: [],
      installmentMode: 'full',
      active: false,
    },
  ],
  categories: [{ id: 'food', name: '음식', icon: 'coffee', color: '#a45a12', order: 0, hidden: false, builtIn: true }],
  check: { weekday: 0, lastCheckedAt: null, history: [] },
  settings: { darkMode: 'system', textScale: 100, homeSections: ['cards'] },
  merchantCategory: { 가게: 'food' },
}

function row(id: string, date: string, amount: number) {
  return {
    id,
    date,
    amount,
    payment: '카드A',
    merchant: '가게',
    item: '',
    category: 'food',
    memo: '',
    kind: 'expense' as const,
    source: 'import' as const,
    needsCheck: false,
  }
}

const load = (file: unknown) => restoreBackup(parseBackup(JSON.stringify(file)))

beforeEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('불러오기', () => {
  it('건수와 달별 합계가 파일과 같다', async () => {
    await load(sample)
    const transactions = await listTransactions()
    expect(transactions).toHaveLength(4)
    expect(monthSpending(transactions, '2026-11', today)).toEqual({ amount: 10000, count: 1 })
    expect(monthSpending(transactions, '2026-12', today)).toEqual({ amount: 10000, count: 2 })
  })
  it('두 번 넣어도 늘지 않는다', async () => {
    await load(sample)
    await load(sample)
    expect(await listTransactions()).toHaveLength(4)
    expect(await db.cards.count()).toBe(1)
    expect(await db.categories.count()).toBe(1)
  })
  it('전체 교체라 파일에 없는 기존 기록은 사라진다', async () => {
    await addTransaction(row('old', '2026-12-10', 999))
    await setBudget({ month: '2026-12', scope: 'once', category: null, amount: 100 })
    await load(sample)
    expect(await db.transactions.get('old')).toBeUndefined()
    expect(await db.budgets.count()).toBe(0)
  })
  it('파일의 모든 칸을 그대로 내보낸다', async () => {
    await load(sample)
    const { exportedAt: _a, ...exported } = await exportBackup(now)
    const { exportedAt: _b, ...original } = sample
    expect(exported).toEqual(original)
  })
  it('저장하다 실패하면 기존 데이터가 그대로다', async () => {
    await addTransaction(row('old', '2026-12-10', 999))
    vi.spyOn(db.categories, 'bulkAdd').mockRejectedValueOnce(new Error('저장 공간 부족'))
    await expect(load(sample)).rejects.toThrow()
    expect((await listTransactions()).map((t) => t.id)).toEqual(['old'])
  })
})

describe('깨진 파일', () => {
  const text = JSON.stringify(sample)
  const change = (part: object) => JSON.stringify({ ...sample, ...part })
  it.each([
    ['빈 파일', ''],
    ['중간에 잘린 파일', text.slice(0, text.length / 2)],
    ['JSON이 아닌 글', '날짜,금액'],
    ['배열', '[]'],
    ['다른 앱의 파일', change({ app: 'other' })],
    ['모르는 버전', change({ version: 2 })],
    ['거래 목록 없음', change({ transactions: undefined })],
    ['카드 목록 없음', change({ cards: undefined })],
    ['없는 날짜', change({ transactions: [row('a', '2026-02-30', 1)] })],
    ['글자 금액', change({ transactions: [{ ...row('a', today, 1), amount: '1' }] })],
    ['가맹점 칸 없음', change({ transactions: [{ ...row('a', today, 1), merchant: undefined }] })],
    ['같은 id 두 번', change({ transactions: [row('a', today, 1), row('a', today, 2)] })],
    ['틀린 예산', change({ budgets: [{ month: '2026-13', scope: 'once', category: null, amount: 1 }] })],
    ['틀린 할부', change({ installments: [{ id: 'i' }] })],
    ['틀린 고정', change({ fixedRules: [null] })],
    ['설정 없음', change({ settings: undefined })],
    ['틀린 가맹점 분류', change({ merchantCategory: { 가게: 1 } })],
  ])('%s은 읽지 않는다', (_, broken) => {
    expect(() => parseBackup(broken)).toThrow(BackupError)
  })
})

describe('내보내기', () => {
  it('할부, 고정, 예산을 내보냈다가 그대로 복원한다', async () => {
    await addInstallment(
      { merchant: '전자', payment: '카드A', category: 'food', purchaseDate: '2026-11-15', total: 100000, months: 3 },
      today,
    )
    const rule = await addFixedRule(
      {
        kind: 'expense',
        name: '월세',
        payment: '이체',
        category: 'home',
        day: 25,
        startMonth: '2026-10',
        variable: true,
        amount: 500000,
      },
      today,
    )
    await skipFixedMonth(rule.id, '2026-11')
    await setBudget({ month: '2026-12', scope: 'onward', category: null, amount: 1500000 })
    await setBudget({ month: '2026-12', scope: 'once', category: 'food', amount: 200000 })
    const before = await exportBackup(now)

    await Promise.all(db.tables.map((t) => t.clear()))
    await load(before)

    expect(await exportBackup(now)).toEqual(before)
    expect(before.installments).toHaveLength(1)
    expect(before.fixedRules).toHaveLength(1)
    expect(before.budgets).toHaveLength(2)
    // 복원 뒤에 앱을 열어도 두 번 들어가지 않고 건너뛴 달은 다시 생기지 않는다.
    expect(await applyDueCharges(today)).toEqual([])
  })
  it('빈 저장소도 다시 읽을 수 있는 파일이 된다', async () => {
    const backup = await exportBackup(now)
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup)
  })
  it('시각과 파일 이름은 한국 시간이다', async () => {
    const backup = await exportBackup(new Date('2026-12-31T15:00:00Z'))
    expect(backup.exportedAt).toBe('2027-01-01T00:00:00+09:00')
    expect(backupFileName(backup)).toBe('가계부-백업-2027-01-01.json')
  })
})
