// 입력 화면의 고르는 버튼들: 둘 중 하나, 결제수단, 분류
import { Banknote, ChevronDown, ChevronUp, Landmark, Plus, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { CardPicture } from '@/components/cards/CardPicture'
import { CategoryTile } from '@/components/CategoryTile'
import type { Card, Category } from '@/lib/records'

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link'
const picked = (on: boolean, off: string) => (on ? 'border-pri bg-tint' : `border-transparent ${off}`)

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly (readonly [T, string])[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex self-start rounded-control bg-field p-1">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          className={`min-h-11 rounded-cell px-4 ${focus} ${key === value ? 'bg-surface font-bold' : 'text-mute'}`}
          onClick={() => onChange(key)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

function IconPicture({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span aria-hidden="true" className="grid h-7 w-11 shrink-0 place-items-center text-sub">
      <Icon size={24} strokeWidth={1.8} />
    </span>
  )
}

export function PaymentButtons({
  cards,
  value,
  onChange,
  details,
  onAddCard,
}: {
  cards: readonly Card[]
  value: string
  onChange: (payment: string) => void
  /** 카드 id → 이름 아래에 보일 말(실적까지 남은 금액) */
  details: ReadonlyMap<string, string>
  onAddCard: () => void
}) {
  const options = [
    ...cards.map((c) => ({ id: c.id, name: c.name, picture: <CardPicture color={c.color} /> })),
    { id: '이체', name: '계좌이체', picture: <IconPicture icon={Landmark} /> },
    { id: '현금', name: '현금', picture: <IconPicture icon={Banknote} /> },
  ]
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map(({ id, name, picture }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          className={`flex min-h-16 min-w-0 items-center gap-2.5 rounded-control border-2 px-3 text-left ${focus} ${picked(id === value, 'bg-field')}`}
          onClick={() => onChange(id)}
        >
          {picture}
          <span className="flex min-w-0 flex-col">
            <span className="font-bold break-words">{name}</span>
            {details.has(id) && <span className="text-14 text-sub tabular-nums">{details.get(id)}</span>}
          </span>
        </button>
      ))}
      <button
        type="button"
        className={`flex min-h-16 min-w-0 items-center gap-2.5 rounded-control border-2 border-transparent bg-field px-3 text-left ${focus}`}
        onClick={onAddCard}
      >
        <IconPicture icon={Plus} />
        <span className="min-w-0 font-bold">카드 추가</span>
      </button>
    </div>
  )
}

const SHOWN = 6

/** 최근 많이 쓴 6개를 먼저 보이고 나머지는 "더보기"에 둔다. */
export function CategoryButtons({
  categories,
  value,
  onChange,
}: {
  categories: readonly Category[]
  value: string
  onChange: (category: string) => void
}) {
  const [all, setAll] = useState(false)
  let list = categories.slice(0, all ? categories.length : SHOWN)
  // 접었을 때도 고른 분류는 보여야 한다.
  const chosen = categories.find((c) => c.id === value)
  if (chosen && !list.includes(chosen)) list = [...list.slice(0, SHOWN - 1), chosen]
  const Chevron = all ? ChevronUp : ChevronDown
  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-3 gap-1">
        {list.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={c.id === value}
            className={`flex min-w-0 flex-col items-center gap-1.5 rounded-control border-2 px-1 py-2.5 text-14 ${focus} ${picked(c.id === value, '')} ${c.id === value ? 'font-bold' : ''}`}
            onClick={() => onChange(c.id === value ? '' : c.id)}
          >
            <CategoryTile category={c} size={48} />
            <span className="max-w-full break-words">{c.name}</span>
          </button>
        ))}
      </div>
      {categories.length > SHOWN && (
        <button
          type="button"
          aria-expanded={all}
          className={`flex min-h-11 items-center justify-center gap-1 text-14 text-mute ${focus}`}
          onClick={() => setAll(!all)}
        >
          {all ? '접기' : '더보기'}
          <Chevron aria-hidden="true" size={18} strokeWidth={1.8} />
        </button>
      )}
    </div>
  )
}
