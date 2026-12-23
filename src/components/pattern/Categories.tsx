import { ChevronDown, ChevronUp, Ellipsis } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { CategoryTile } from '@/components/CategoryTile'
import { categoryStyle } from '@/lib/categoryStyle'
import { formatWon } from '@/lib/money'
import { categoryShares, subjectParticle, type Share } from '@/lib/pattern'
import type { Category } from '@/lib/records'
import type { Transaction } from '@/lib/transaction'
import { Donut, type Segment } from './Donut'

const REST = 'rest'
const row = 'flex min-h-14 w-full items-center gap-2.5 rounded-control px-2.5 text-left'
const button = `${row} focus-visible:outline-2 focus-visible:outline-link`

/** "어디에 썼나요": 도넛과 목록 */
export function Categories({
  transactions,
  categories,
  month,
  today,
}: {
  transactions: readonly Transaction[]
  categories: readonly Category[]
  month: string
  today: string
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const { top, rest, others } = categoryShares(transactions, month, today)
  const byId = new Map(categories.map((c) => [c.id, c]))
  const name = (id: string) => categoryStyle(byId.get(id)).name
  const segment = (share: Share): Segment => ({ ...share, name: name(share.id), category: byId.get(share.id) })

  const restShare = {
    amount: rest.reduce((sum, c) => sum + c.amount, 0),
    percent: rest.reduce((sum, c) => sum + c.percent, 0),
  }
  const restName = `나머지 ${rest.length}개`
  const segments = [
    ...top.map(segment),
    ...(open ? rest.map(segment) : rest.length ? [{ id: REST, name: restName, percent: restShare.percent, category: undefined }] : []),
  ]
  // 처음에는 1위. 달이나 전환을 바꿔 고른 분류가 없어져도 1위.
  const selected = segments.find((s) => s.id === picked) ?? segments[0]

  // 고른 줄을 다시 눌러 내역으로 가는 것은 내역 화면(T11)에서.
  const share = (s: Share) => (
    <li key={s.id}>
      <button
        type="button"
        aria-pressed={s.id === selected?.id}
        className={`${button} ${s.id === selected?.id ? 'bg-field' : ''}`}
        onClick={() => setPicked(s.id)}
      >
        <Line
          tile={<CategoryTile category={byId.get(s.id)} />}
          name={name(s.id)}
          percent={s.percent}
          amount={s.amount}
          bold={s.id === selected?.id}
        />
      </button>
    </li>
  )

  return (
    <section aria-label="어디에 썼나요" className="flex flex-col gap-5 px-5 py-7">
      <h2 className="m-0 text-24 font-light">
        {top[0] ? (
          <>
            <strong className="font-bold">{name(top[0].id)}</strong>
            {subjectParticle(name(top[0].id))}
            <br />
            가장 큰 비중이에요
          </>
        ) : (
          '어디에 썼나요'
        )}
      </h2>
      {selected && (
        <Donut
          segments={segments}
          selected={selected}
          onPick={(id) => {
            if (id === REST) setOpen(true)
            else setPicked(id)
          }}
        />
      )}
      <ul aria-label="분류별 금액" className="-mx-2.5 my-0 flex list-none flex-col gap-0.5 p-0">
        {top.map(share)}
        {rest.length > 0 && (
          <li>
            <button type="button" aria-expanded={open} className={button} onClick={() => setOpen(!open)}>
              <Line
                tile={
                  <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-[34%] bg-field text-mute">
                    <Ellipsis strokeWidth={1.8} />
                  </span>
                }
                name={restName}
                percent={restShare.percent}
                amount={restShare.amount}
                after={
                  open ? (
                    <ChevronUp aria-hidden="true" size={18} strokeWidth={1.8} />
                  ) : (
                    <ChevronDown aria-hidden="true" size={18} strokeWidth={1.8} />
                  )
                }
              />
            </button>
          </li>
        )}
        {open && rest.map(share)}
        {others.map((c) => (
          <li key={c.id} className={row}>
            <Line tile={<CategoryTile category={byId.get(c.id)} />} name={name(c.id)} amount={c.amount} />
          </li>
        ))}
      </ul>
      {others.length > 0 && (
        <p className="m-0 text-14 text-mute">
          취소가 더 커서 합계가 0원 이하인 분류는 비율에서 뺐어요
        </p>
      )}
    </section>
  )
}

function Line({
  tile,
  name,
  percent,
  amount,
  bold,
  after,
}: {
  tile: ReactNode
  name: string
  percent?: number
  amount: number
  bold?: boolean
  after?: ReactNode
}) {
  return (
    <>
      {tile}
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-2.5">
        <span className={`flex flex-[1_0_auto] items-center gap-1 ${bold ? 'font-bold' : 'font-medium'}`}>
          {name}
          {after}
        </span>
        {percent !== undefined && <span className="text-14 text-mute tabular-nums">{percent}%</span>}
        <span className="min-w-20 text-right font-bold whitespace-nowrap tabular-nums">{formatWon(amount)}</span>
      </span>
    </>
  )
}
