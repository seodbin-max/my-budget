import {
  assertValidInstallment,
  charge,
  paidRounds,
  payoffId,
  remainingAmount,
  roundId,
  splitAmount,
  type Installment,
} from '@/lib/installment'
import { db } from './db'
import { fillDue } from './schedule'

export type NewInstallment = Pick<
  Installment,
  'merchant' | 'payment' | 'category' | 'purchaseDate' | 'total' | 'months'
> & { startFrom?: number }

const tables = () => [db.transactions, db.installments, db.fixedRules]

/** 저장하고, 오늘까지 날짜가 된 회차를 지출에 넣는다. */
export async function addInstallment(input: NewInstallment, today: string): Promise<Installment> {
  const installment: Installment = {
    ...input,
    id: crypto.randomUUID(),
    amounts: splitAmount(input.total, input.months),
    startFrom: input.startFrom ?? 1,
    status: 'active',
  }
  assertValidInstallment(installment)
  await db.transaction('rw', tables(), async () => {
    await db.installments.add(installment)
    await fillDue(today)
  })
  return installment
}

export function listInstallments(): Promise<Installment[]> {
  return db.installments.toArray()
}

async function getActive(id: string): Promise<Installment> {
  const installment = await db.installments.get(id)
  if (!installment) throw new Error('할부가 없어요')
  if (installment.status !== 'active') throw new Error('이미 끝낸 할부예요')
  return installment
}

/** 회차 금액을 직접 고친다(이자 등). 전체 금액은 회차 합계가 된다. */
export async function setRoundAmount(id: string, round: number, amount: number): Promise<Installment> {
  return db.transaction('rw', tables(), async () => {
    const before = await getActive(id)
    if (!Number.isInteger(round) || round < 1 || round > before.amounts.length) throw new Error('없는 회차예요')
    const amounts = before.amounts.map((a, i) => (i === round - 1 ? amount : a))
    const after = { ...before, amounts, total: amounts.reduce((a, b) => a + b, 0) }
    assertValidInstallment(after)
    await db.installments.put(after)
    await db.transactions.update(roundId(id, round), { amount })
    return after
  })
}

/** 남은 회차를 없애고 남은 금액을 그 날짜의 지출 1건으로 넣는다. */
export async function payOffInstallment(id: string, date: string, today: string): Promise<Installment> {
  return db.transaction('rw', tables(), async () => {
    await fillDue(today)
    const before = await getActive(id)
    const paid = paidRounds(before, date)
    // 이미 지출에 들어간 회차보다 앞 날짜로 갚으면 두 번 세게 된다.
    if (date > today || date < before.purchaseDate || paid !== paidRounds(before, today)) {
      throw new Error('갚은 날짜가 올바르지 않아요')
    }
    const rest = remainingAmount(before, date)
    if (rest <= 0) throw new Error('남은 금액이 없어요')

    const after: Installment = { ...before, amounts: before.amounts.slice(0, paid), status: 'paidOff' }
    await db.installments.put(after)
    await db.transactions.add(charge(after, payoffId(id), date, rest))
    return after
  })
}

/** 앞으로의 회차만 없앤다. 이미 낸 돈의 환불은 음수 거래로 따로 넣는다. */
export async function cancelInstallment(id: string, today: string): Promise<Installment> {
  return db.transaction('rw', tables(), async () => {
    await fillDue(today)
    const before = await getActive(id)
    const after: Installment = {
      ...before,
      amounts: before.amounts.slice(0, paidRounds(before, today)),
      status: 'cancelled',
    }
    await db.installments.put(after)
    return after
  })
}

/** 저장한 할부를 되돌린다. 할부와 들어간 회차(한 번에 갚은 건 포함)가 모두 사라진다. */
export async function removeInstallment(id: string): Promise<void> {
  await db.transaction('rw', tables(), async () => {
    const installment = await db.installments.get(id)
    if (!installment) return
    const rounds = Array.from({ length: installment.months }, (_, i) => roundId(id, i + 1))
    await db.transactions.bulkDelete([...rounds, payoffId(id)])
    await db.installments.delete(id)
  })
}
