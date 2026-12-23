import { cleanCard } from '@/lib/cards'
import type { PerfItem } from '@/lib/performance'
import type { Card } from '@/lib/records'
import type { PerfOverride } from '@/lib/transaction'
import { db } from './db'

/** 새 카드면 넣고 있던 카드면 고친다. */
export function saveCard(card: Card): Promise<Card> {
  return db.transaction('rw', db.cards, async () => {
    const clean = cleanCard(card, await db.cards.toArray())
    await db.cards.put(clean)
    return clean
  })
}

/** 결제(또는 할부) 한 건의 "실적에 넣기 / 빼기" */
export async function setPerfOverride({ type, id }: PerfItem['target'], perfOverride: PerfOverride): Promise<void> {
  const changed =
    type === 'installment'
      ? await db.installments.update(id, { perfOverride })
      : await db.transactions.update(id, { perfOverride })
  if (!changed) throw new Error('결제를 찾지 못했어요')
}
