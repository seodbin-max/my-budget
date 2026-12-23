import { Check, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { AmountInput, Confirm, focus, SheetTitle, useAction } from '@/components/plans/parts'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { saveCard } from '@/db/cards'
import { CARD_COLORS, defaultColor, ISSUERS, newCard } from '@/lib/cards'
import type { Card, Category } from '@/lib/records'
import { CardPicture } from './CardPicture'

const field = `h-12 min-w-0 rounded-cell border border-edge bg-transparent px-3 ${focus}`

const MODES = [
  ['full', '전액 한 번에', '이용한 달에 전체 금액'],
  ['monthly', '매달 회차만', '달마다 그달 회차 금액'],
  ['exclude', '실적에서 제외', '할부는 넣지 않음'],
] as const

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div>
        <h3 className="m-0 text-16 font-bold">{title}</h3>
        {note && <p className="m-0 text-14 text-mute">{note}</p>}
      </div>
      {children}
    </section>
  )
}

/** 카드 추가와 고치기: 이름, 별명, 색, 카드사, 실적 조건, 종료 처리 */
export function CardSheet({
  card,
  cards,
  categories,
  onClose,
  onSaved,
}: {
  /** 없으면 새 카드 */
  card?: Card
  cards: readonly Card[]
  categories: readonly Category[]
  onClose: () => void
  onSaved: (card: Card) => void
}) {
  const [draft, setDraft] = useState<Card>(() => card ?? newCard(cards))
  const [aliases, setAliases] = useState(() => draft.aliases.join(', '))
  const [goals, setGoals] = useState(() => (draft.goals.length ? draft.goals.map(String) : ['']))
  const [saved, setSaved] = useState<Card>(draft)
  const { error, setError, run } = useAction(() => {})
  const change = (next: Partial<Card>) => {
    setDraft((d) => ({ ...d, ...next }))
    setError('')
  }
  const issuers: string[] = [...ISSUERS]
  if (!issuers.includes(draft.issuer)) issuers.push(draft.issuer)
  const colors: (readonly [string, string])[] = [...CARD_COLORS]
  if (!colors.some(([c]) => c === saved.color)) colors.push([saved.color, '지금 색'])
  const shown = [...categories]
    .sort((a, b) => a.order - b.order)
    .filter((c) => !c.hidden || draft.excludedCategories.includes(c.id))
  const title = card ? '카드 고치기' : '카드 추가'

  async function save(active: boolean) {
    const next: Card = {
      ...draft,
      active,
      aliases: aliases.split(','),
      goals: goals.map((g) => Number(g || 0)),
    }
    let result: Card | undefined
    await run(async () => {
      result = await saveCard(next)
    })
    if (result) {
      setSaved(result)
      onSaved(result)
    }
  }

  return (
    <Sheet label={title} onClose={onClose}>
      <SheetTitle title={title} onClose={onClose} />

      <label className="flex flex-col gap-1">
        <span className="text-14 text-sub">카드 이름</span>
        <input
          className={field}
          autoComplete="off"
          maxLength={20}
          placeholder="예: 신한"
          value={draft.name}
          onChange={(e) => change({ name: e.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-14 text-sub">카드사</span>
        <select
          className={field}
          value={draft.issuer}
          onChange={(e) => {
            const issuer = e.target.value
            // 색을 직접 고르지 않았으면 카드사 색을 따라간다.
            change({ issuer, ...(draft.color === defaultColor(draft.issuer) && { color: defaultColor(issuer) }) })
          }}
        >
          {issuers.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-14 text-sub">별명 (쉼표로 나눠 써요)</span>
        <input
          className={field}
          autoComplete="off"
          value={aliases}
          onChange={(e) => {
            setAliases(e.target.value)
            setError('')
          }}
        />
      </label>

      <Group title="색">
        <div className="flex flex-wrap items-center gap-2">
          {colors.map(([color, name]) => (
            <button
              key={color}
              type="button"
              aria-label={name}
              aria-pressed={draft.color === color}
              className={`grid h-12 w-14 place-items-center rounded-cell border-2 ${focus} ${draft.color === color ? 'border-pri bg-tint' : 'border-transparent'}`}
              onClick={() => change({ color })}
            >
              <CardPicture color={color} />
            </button>
          ))}
        </div>
      </Group>

      <Group title="실적 목표" note="비워 두면 쓴 금액만 보여요. 단계가 여러 개면 더해 주세요">
        {goals.map((goal, index) => (
          <div key={index} className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <AmountInput
                label={`목표 금액 ${index + 1}`}
                value={goal}
                onChange={(digits) => {
                  setGoals((all) => all.map((g, i) => (i === index ? digits : g)))
                  setError('')
                }}
              />
            </div>
            {goals.length > 1 && (
              <button
                type="button"
                aria-label={`목표 금액 ${index + 1} 지우기`}
                className={`grid size-11 shrink-0 place-items-center rounded-cell ${focus}`}
                onClick={() => setGoals((all) => all.filter((_, i) => i !== index))}
              >
                <X aria-hidden="true" size={20} strokeWidth={1.8} />
              </button>
            )}
          </div>
        ))}
        <Button variant="secondary" onClick={() => setGoals((all) => [...all, ''])}>
          단계 더하기
        </Button>
      </Group>

      <label className="flex min-h-12 items-center justify-between gap-3">
        <span className="font-bold">실적 기간 시작일</span>
        <select className={field} value={draft.periodStartDay} onChange={(e) => change({ periodStartDay: Number(e.target.value) })}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
            <option key={day} value={day}>
              매달 {day}일
            </option>
          ))}
        </select>
      </label>

      <Group title="할부는 어떻게 넣나요?">
        {MODES.map(([mode, name, note]) => (
          <button
            key={mode}
            type="button"
            aria-pressed={draft.installmentMode === mode}
            className={`flex min-h-14 flex-col justify-center rounded-control border-2 px-4 py-2 text-left ${focus} ${draft.installmentMode === mode ? 'border-pri bg-tint' : 'border-transparent bg-field'}`}
            onClick={() => change({ installmentMode: mode })}
          >
            <span className="font-bold">{name}</span>
            <span className="text-14 text-sub">{note}</span>
          </button>
        ))}
      </Group>

      <Group title="빠지는 분류" note="카드 설명서를 보고 실적에 안 들어가는 분류를 골라 주세요">
        <div className="flex flex-wrap gap-2">
          {shown.map((c) => {
            const on = draft.excludedCategories.includes(c.id)
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                className={`flex min-h-11 items-center gap-1 rounded-control px-3 text-14 ${focus} ${on ? 'bg-navy font-bold text-white' : 'bg-field'}`}
                onClick={() =>
                  change({
                    excludedCategories: on
                      ? draft.excludedCategories.filter((id) => id !== c.id)
                      : [...draft.excludedCategories, c.id],
                  })
                }
              >
                {on && <Check aria-hidden="true" size={16} strokeWidth={1.8} />}
                {c.name}
              </button>
            )
          })}
        </div>
      </Group>

      {card &&
        (card.active ? (
          <Confirm
            label="카드 종료 처리"
            message="지난 내역과 합계는 그대로 남고, 입력 버튼과 실적에서는 숨겨요."
            confirm="종료하기"
            onConfirm={() => void save(false)}
          />
        ) : (
          <Button variant="secondary" onClick={() => void save(true)}>
            다시 쓰기
          </Button>
        ))}

      <div className="sticky bottom-0 mt-auto -mb-3 flex flex-col gap-3 bg-surface py-3">
        {error && (
          <p role="alert" className="m-0 text-14 font-bold text-warn">
            {error}
          </p>
        )}
        <Button onClick={() => void save(draft.active)}>저장하기</Button>
      </div>
    </Sheet>
  )
}
