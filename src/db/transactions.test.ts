import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  addTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  updateTransaction,
  type NewTransaction,
} from './transactions'

// 지어낸 데이터
const input: NewTransaction = {
  date: '2026-12-22',
  amount: 6500,
  payment: '현금',
  merchant: '가게',
  item: '',
  category: 'food',
  memo: '',
  kind: 'expense',
  source: 'manual',
  needsCheck: false,
}

beforeEach(async () => {
  await db.transactions.clear()
})

describe('거래 저장', () => {
  it('저장하면 id가 생기고 다시 읽을 수 있다', async () => {
    const saved = await addTransaction(input)
    expect(saved.id).toBeTruthy()
    expect(await getTransaction(saved.id)).toEqual(saved)
  })
  it('DB를 닫았다 열어도 남는다', async () => {
    const saved = await addTransaction(input)
    db.close()
    await db.open()
    expect(await getTransaction(saved.id)).toEqual(saved)
  })
  it('같은 값을 두 번 저장하면 두 건이 남는다', async () => {
    await addTransaction(input)
    await addTransaction(input)
    expect(await listTransactions()).toHaveLength(2)
  })
  it('같은 id는 덮어쓰지 않는다', async () => {
    await addTransaction({ ...input, id: 'rule1:2026-12' })
    await expect(addTransaction({ ...input, id: 'rule1:2026-12', amount: 1 })).rejects.toThrow()
    expect((await getTransaction('rule1:2026-12'))?.amount).toBe(6500)
  })
  it('0원과 음수(취소)도 저장한다', async () => {
    await addTransaction({ ...input, amount: 0 })
    await addTransaction({ ...input, amount: -6500 })
    expect(await listTransactions()).toHaveLength(2)
  })
  it.each([
    ['소수 금액', { amount: 100.5 }],
    ['숫자가 아닌 금액', { amount: Number.NaN }],
    ['없는 날짜', { date: '2026-02-30' }],
    ['빈 결제수단', { payment: '' }],
  ])('%s은 저장하지 않는다', async (_, wrong) => {
    await expect(addTransaction({ ...input, ...wrong })).rejects.toThrow()
    expect(await listTransactions()).toHaveLength(0)
  })
  it('날짜순으로 돌려준다', async () => {
    await addTransaction({ ...input, date: '2027-01-01' })
    await addTransaction({ ...input, date: '2026-12-31' })
    expect((await listTransactions()).map((t) => t.date)).toEqual(['2026-12-31', '2027-01-01'])
  })
})

describe('거래 수정과 삭제', () => {
  it('바꾼 칸만 바뀐다', async () => {
    const saved = await addTransaction(input)
    await updateTransaction(saved.id, { amount: 7000, category: 'delivery' })
    expect(await getTransaction(saved.id)).toEqual({ ...saved, amount: 7000, category: 'delivery' })
  })
  it('올바르지 않은 값으로는 고치지 않는다', async () => {
    const saved = await addTransaction(input)
    await expect(updateTransaction(saved.id, { amount: 1.5 })).rejects.toThrow()
    expect(await getTransaction(saved.id)).toEqual(saved)
  })
  it('없는 거래는 고치지 않고 새로 만들지도 않는다', async () => {
    await expect(updateTransaction('none', { amount: 1 })).rejects.toThrow()
    expect(await listTransactions()).toHaveLength(0)
  })
  it('지우면 그 건만 사라진다', async () => {
    const first = await addTransaction(input)
    const second = await addTransaction(input)
    await deleteTransaction(first.id)
    expect(await listTransactions()).toEqual([second])
  })
})
