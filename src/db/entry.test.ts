import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import type { EntryPlan } from '@/lib/entry'
import { db } from './db'
import { saveEntry, undoEntry } from './entry'
import { listFixedRules } from './fixedRules'
import { loadHomeData } from './home'
import { listInstallments } from './installments'
import { addTransaction, listTransactions } from './transactions'

// 모두 지어낸 데이터
const today = '2026-12-22'
const once: EntryPlan = {
  type: 'once',
  input: {
    date: today, amount: 6500, payment: '현금', merchant: '가게', item: '', category: '', memo: '',
    kind: 'expense', source: 'manual', needsCheck: false,
  },
}
const installment: EntryPlan = {
  type: 'installment',
  input: {
    merchant: '가게', payment: '현금', category: '', purchaseDate: '2026-10-05', total: 100000, months: 6, startFrom: 1,
  },
}
const fixed: EntryPlan = {
  type: 'fixed',
  input: {
    kind: 'expense', name: '집세', payment: '이체', category: '', day: 5, startMonth: '2026-11',
    variable: false, amount: 50000,
  },
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('저장과 되돌리기', () => {
  it.each([
    ['일시불', once, 1],
    ['할부', installment, 3],
    ['고정', fixed, 2],
  ])('%s: 되돌리면 방금 저장한 것만 모두 사라진다', async (_, plan, count) => {
    await addTransaction({ ...once.input, id: 'keep' })
    const saved = await saveEntry(plan, today)
    expect(await listTransactions()).toHaveLength(1 + count)

    await undoEntry(saved)
    expect((await listTransactions()).map((t) => t.id)).toEqual(['keep'])
    expect(await listInstallments()).toEqual([])
    expect(await listFixedRules()).toEqual([])
  })
})

describe('처음 분류', () => {
  it('분류가 없으면 기본 분류 18개를 한 번만 넣는다', async () => {
    expect((await loadHomeData(today)).categories).toHaveLength(18)
    expect((await loadHomeData(today)).categories).toHaveLength(18)
  })

  it('분류가 있으면 넣지 않는다', async () => {
    await db.categories.add({ id: 'x', name: '하나', icon: '', color: '', order: 0, hidden: false, builtIn: false })
    expect((await loadHomeData(today)).categories).toHaveLength(1)
  })
})
