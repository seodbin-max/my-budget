import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { budgetFor } from '@/lib/budget'
import { defaultStartMonth, findFixedRecord } from '@/lib/fixed'
import { remainingAmount } from '@/lib/installment'
import { listBudgets, setBudget } from './budgets'
import { db } from './db'
import { addFixedRule, endFixedRule, listFixedRules, setFixedAmount, skipFixedMonth, type NewFixedRule } from './fixedRules'
import {
  addInstallment,
  cancelInstallment,
  listInstallments,
  payOffInstallment,
  setRoundAmount,
  type NewInstallment,
} from './installments'
import { applyDueCharges } from './schedule'
import { addTransaction, deleteTransaction, listTransactions, updateTransaction } from './transactions'

// 모두 지어낸 데이터
const plan: NewInstallment = {
  merchant: '가게',
  payment: '현금',
  category: 'etc',
  purchaseDate: '2026-12-22',
  total: 100000,
  months: 3,
}

const rent: NewFixedRule = {
  kind: 'expense',
  name: '집세',
  payment: '이체',
  category: 'home',
  day: 5,
  startMonth: '2026-10',
  variable: false,
  amount: 50000,
}

const rows = async () => (await listTransactions()).map((t) => [t.date, t.amount])

beforeEach(async () => {
  await Promise.all([db.transactions, db.installments, db.fixedRules, db.budgets].map((t) => t.clear()))
})

describe('앱을 열 때 채우기', () => {
  it('두 달 만에 열면 두 달 치가 들어간다', async () => {
    await addFixedRule(rent, '2026-10-05')
    expect(await rows()).toEqual([['2026-10-05', 50000]])
    await applyDueCharges('2026-12-22')
    expect(await rows()).toEqual([
      ['2026-10-05', 50000],
      ['2026-11-05', 50000],
      ['2026-12-05', 50000],
    ])
  })
  it('연속으로, 또는 동시에 두 번 열어도 한 번만 들어간다', async () => {
    const rule = await addFixedRule(rent, '2026-10-01')
    await Promise.all([applyDueCharges('2026-12-22'), applyDueCharges('2026-12-22')])
    expect(await applyDueCharges('2026-12-22')).toEqual([])
    expect((await listTransactions()).map((t) => t.id)).toEqual([
      `${rule.id}:2026-10`,
      `${rule.id}:2026-11`,
      `${rule.id}:2026-12`,
    ])
  })
  it('나가는 날 전에는 넣지 않고 당일에 넣는다', async () => {
    await addFixedRule({ ...rent, startMonth: '2026-12' }, '2026-12-04')
    expect(await rows()).toEqual([])
    await applyDueCharges('2026-12-05')
    expect(await rows()).toEqual([['2026-12-05', 50000]])
  })
  it('31일은 없는 달에 말일로 들어간다', async () => {
    await addFixedRule({ ...rent, day: 31, startMonth: '2027-01' }, '2027-01-01')
    await applyDueCharges('2027-04-30')
    expect((await rows()).map(([date]) => date)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'])
  })
  it('할부 회차도 날짜가 되면 한 번씩 들어간다', async () => {
    await addInstallment(plan, '2026-12-22')
    expect(await rows()).toEqual([['2026-12-22', 33334]])
    await applyDueCharges('2027-03-01')
    await applyDueCharges('2027-03-01')
    expect(await rows()).toEqual([
      ['2026-12-22', 33334],
      ['2027-01-22', 33333],
      ['2027-02-22', 33333],
    ])
  })
  it('할부를 중간 회차부터 반영하면 그 전 달에는 넣지 않는다', async () => {
    const saved = await addInstallment({ ...plan, purchaseDate: '2026-10-10', startFrom: 3 }, '2026-12-22')
    expect(await rows()).toEqual([['2026-12-10', 33333]])
    expect(remainingAmount(saved, '2026-12-22')).toBe(0)
  })
})

describe('고정 금액과 건너뛰기', () => {
  it('"이번 달부터 계속"은 지난 달을 바꾸지 않는다', async () => {
    const rule = await addFixedRule(rent, '2026-11-10')
    await setFixedAmount(rule.id, '2026-12', 60000, 'onward')
    await applyDueCharges('2027-01-10')
    expect((await rows()).map(([, amount]) => amount)).toEqual([50000, 50000, 60000, 60000])
  })
  it('"이번 달만"은 다음 달에 원래 금액으로 돌아간다', async () => {
    const rule = await addFixedRule(rent, '2026-10-05')
    await setFixedAmount(rule.id, '2026-11', 70000, 'once')
    await applyDueCharges('2026-12-22')
    expect((await rows()).map(([, amount]) => amount)).toEqual([50000, 70000, 50000])
  })
  it('이미 들어간 건도 새 금액이 된다', async () => {
    const rule = await addFixedRule({ ...rent, variable: true }, '2026-10-05')
    await setFixedAmount(rule.id, '2026-10', 45000, 'once')
    expect((await listTransactions())[0]).toMatchObject({ amount: 45000, needsCheck: false })
  })
  it('건너뛴 달은 만들지 않고, 이미 들어갔으면 지운다', async () => {
    const rule = await addFixedRule(rent, '2026-10-05')
    await skipFixedMonth(rule.id, '2026-10')
    await skipFixedMonth(rule.id, '2026-11')
    await applyDueCharges('2026-12-22')
    expect((await rows()).map(([date]) => date)).toEqual(['2026-12-05'])
  })
  it('고정으로 들어온 건을 지우면 다시 생기지 않는다. 날짜를 고친 뒤에 지워도 같다', async () => {
    await addFixedRule(rent, '2026-11-05')
    const [october, november] = await listTransactions()
    await updateTransaction(november!.id, { date: '2026-12-01' })
    await deleteTransaction(october!.id)
    await deleteTransaction(november!.id)
    await applyDueCharges('2026-11-30')
    expect(await rows()).toEqual([])
    expect((await listFixedRules())[0]?.skipped).toEqual(['2026-10', '2026-11'])
  })
  it('달라질 수 있는 금액은 지난번 금액으로 넣고 "금액 확인"을 표시한다', async () => {
    await addFixedRule({ ...rent, variable: true }, '2026-10-05')
    const [first] = await listTransactions()
    expect(first?.needsCheck).toBe(true)
    await updateTransaction(first!.id, { amount: 43000 })
    await applyDueCharges('2026-12-22')
    expect((await listTransactions()).map((t) => [t.amount, t.needsCheck])).toEqual([
      [43000, false],
      [43000, true],
      [43000, true],
    ])
  })
  it('금액을 그대로 확인해도 표시가 사라진다', async () => {
    await addFixedRule({ ...rent, variable: true }, '2026-10-05')
    const [first] = await listTransactions()
    await updateTransaction(first!.id, { needsCheck: false })
    expect((await listTransactions())[0]?.needsCheck).toBe(false)
  })
  it('달라질 수 있는 금액도 "이번 달부터 계속"으로 바꾼 값을 따른다', async () => {
    const rule = await addFixedRule({ ...rent, variable: true }, '2026-10-05')
    await setFixedAmount(rule.id, '2026-11', 80000, 'onward')
    await applyDueCharges('2026-12-22')
    expect((await rows()).map(([, amount]) => amount)).toEqual([50000, 80000, 80000])
  })
  it.each([
    ['2026-12-04', ['2026-10-05', '2026-11-05']],
    ['2026-12-05', ['2026-10-05', '2026-11-05', '2026-12-05']],
  ])('%s에 끝내면 그 뒤로는 나가지 않는다', async (today, dates) => {
    const rule = await addFixedRule(rent, '2026-10-05')
    await endFixedRule(rule.id, today)
    await applyDueCharges('2027-06-01')
    expect((await rows()).map(([date]) => date)).toEqual(dates)
  })
  it('고정 저축은 저축으로 들어간다', async () => {
    await addFixedRule({ ...rent, kind: 'saving', name: '적금' }, '2026-10-05')
    expect(await listTransactions()).toMatchObject([{ kind: 'saving', category: '', source: 'fixed' }])
  })
})

describe('이중 기록 막기', () => {
  it('같은 달에 같은 가맹점이 있으면 다음 달부터를 고른다', async () => {
    const manual = { ...plan, date: '2026-12-01', amount: 100, item: '', memo: '', needsCheck: false }
    await addTransaction({ ...manual, kind: 'expense', source: 'manual', merchant: '주식회사 집 세' })
    const list = await listTransactions()
    expect(defaultStartMonth(list, '집세', '2026-12')).toBe('2027-01')
    expect(defaultStartMonth(list, '통신비', '2026-12')).toBe('2026-12')
    expect(findFixedRecord(list, '집세', '2026-12')).toBeUndefined()
  })
  it('고정으로 들어간 가맹점을 찾는다', async () => {
    await addFixedRule(rent, '2026-12-22')
    const list = await listTransactions()
    expect(findFixedRecord(list, '집 세', '2026-12')?.date).toBe('2026-12-05')
    expect(findFixedRecord(list, '집세', '2027-01')).toBeUndefined()
  })
})

describe('할부 바꾸기', () => {
  it('한 번에 갚으면 남은 금액이 그 날짜의 한 건이 된다', async () => {
    const saved = await addInstallment(plan, '2026-12-22')
    const after = await payOffInstallment(saved.id, '2027-01-10', '2027-01-10')
    expect(after).toMatchObject({ status: 'paidOff', total: 100000, amounts: [33334] })
    await applyDueCharges('2027-03-01')
    expect(await rows()).toEqual([
      ['2026-12-22', 33334],
      ['2027-01-10', 66666],
    ])
    expect(remainingAmount(after, '2027-01-10')).toBe(0)
  })
  it('갚기 전에 날짜가 지난 회차는 먼저 채운다', async () => {
    const saved = await addInstallment(plan, '2026-12-22')
    await payOffInstallment(saved.id, '2027-01-22', '2027-01-22')
    expect(await rows()).toEqual([
      ['2026-12-22', 33334],
      ['2027-01-22', 33333],
      ['2027-01-22', 33333],
    ])
  })
  it('이미 들어간 회차보다 앞 날짜나 앞날로는 갚지 못한다', async () => {
    const saved = await addInstallment(plan, '2026-12-22')
    await expect(payOffInstallment(saved.id, '2027-01-01', '2027-01-25')).rejects.toThrow()
    await expect(payOffInstallment(saved.id, '2027-02-01', '2027-01-25')).rejects.toThrow()
    expect((await listInstallments())[0]?.status).toBe('active')
  })
  it('남은 할부를 취소하면 앞으로의 회차만 없어진다', async () => {
    const saved = await addInstallment(plan, '2026-12-22')
    await cancelInstallment(saved.id, '2027-01-22')
    await applyDueCharges('2027-03-01')
    expect(await rows()).toEqual([
      ['2026-12-22', 33334],
      ['2027-01-22', 33333],
    ])
    await expect(cancelInstallment(saved.id, '2027-01-22')).rejects.toThrow()
  })
  it('회차 금액을 고치면 전체 금액이 회차 합계가 된다', async () => {
    const saved = await addInstallment(plan, '2026-12-22')
    expect(await setRoundAmount(saved.id, 2, 34000)).toMatchObject({ total: 100667 })
    await setRoundAmount(saved.id, 1, 35000)
    expect(await rows()).toEqual([['2026-12-22', 35000]])
  })
  it('내역에서 회차 금액을 고쳐도 할부가 따라온다', async () => {
    const saved = await addInstallment(plan, '2026-12-22')
    await updateTransaction(`${saved.id}:1`, { amount: 34000 })
    expect((await listInstallments())[0]).toMatchObject({ amounts: [34000, 33333, 33333], total: 100666 })
  })
  it('할부로 들어온 건은 한 건만 지우지 않는다', async () => {
    const saved = await addInstallment(plan, '2026-12-22')
    await expect(deleteTransaction(`${saved.id}:1`)).rejects.toThrow()
    expect(await rows()).toHaveLength(1)
  })
})

describe('예산 저장', () => {
  const base = { month: '2026-12', category: null }

  it('이번 달만 바꾸면 다음 달은 그대로다', async () => {
    await setBudget({ ...base, month: '2026-11', scope: 'onward', amount: 1000 })
    await setBudget({ ...base, scope: 'once', amount: 3000 })
    const list = await listBudgets()
    expect(['2026-11', '2026-12', '2027-01'].map((m) => budgetFor(list, m))).toEqual([1000, 3000, 1000])
  })
  it('계속으로 바꾸면 지난 달은 그대로고 이번 달의 "이번 달만" 값은 대신한다', async () => {
    await setBudget({ ...base, month: '2026-11', scope: 'onward', amount: 1000 })
    await setBudget({ ...base, scope: 'once', amount: 3000 })
    await setBudget({ ...base, scope: 'onward', amount: 2000 })
    const list = await listBudgets()
    expect(['2026-11', '2026-12', '2027-01'].map((m) => budgetFor(list, m))).toEqual([1000, 2000, 2000])
  })
  it('음수나 소수는 저장하지 않는다', async () => {
    await expect(setBudget({ ...base, scope: 'once', amount: -1 })).rejects.toThrow()
    await expect(setBudget({ ...base, scope: 'once', amount: 1.5 })).rejects.toThrow()
    expect(await listBudgets()).toEqual([])
  })
})
