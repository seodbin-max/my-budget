import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import { useState } from 'react'
import { TabBar } from '@/components/home/TabBar'
import { focus } from '@/components/plans/parts'
import { Button } from '@/components/ui/button'
import { useHomeData } from '@/components/useHomeData'
import type { HomeData } from '@/db/home'
import { monthOf } from '@/lib/date'
import { formatWon } from '@/lib/money'
import { activePerformances, type CardPerformance } from '@/lib/performance'
import type { Card } from '@/lib/records'
import { CardPicture } from './CardPicture'
import { CardSheet } from './CardSheet'
import { PerfBar } from './parts'
import { PaymentsSheet, REASONS } from './PaymentsSheet'

const day = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일`
const left = (p: CardPerformance) =>
  p.daysLeft === 0 ? '오늘까지예요' : `${day(p.current.period.end)}까지 ${p.daysLeft}일 남았어요`

/** 카드 실적(기획서 4-9)과 카드 관리 */
export function CardsScreen({
  onBack,
  onHome,
  onAdd,
  onCalendar,
  onPattern,
}: {
  onBack: () => void
  onHome: () => void
  onAdd: () => void
  onCalendar: () => void
  onPattern: () => void
}) {
  const { state, reload } = useHomeData()
  return (
    <div className="min-h-dvh bg-ground pb-[calc(env(safe-area-inset-bottom)+88px)]">
      <main className="mx-auto max-w-md">
        <div className="bg-surface pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
          <div className="flex items-center gap-1 px-2 pt-3">
            <button type="button" aria-label="뒤로" className={`grid size-11 place-items-center rounded-cell ${focus}`} onClick={onBack}>
              <ChevronLeft aria-hidden="true" strokeWidth={1.8} />
            </button>
            <h1 className="m-0 text-18 font-bold">카드 실적</h1>
          </div>
        </div>
        {state.status === 'loading' && <p className="m-0 p-5 text-mute">불러오는 중</p>}
        {state.status === 'error' && (
          <div className="p-5" role="alert">
            <p className="m-0 mb-4 text-warn">기록을 불러오지 못했어요</p>
            <Button variant="secondary" onClick={reload}>
              다시 시도
            </Button>
          </div>
        )}
        {state.status === 'ready' && <Ready data={state.data} today={state.today} onChanged={reload} />}
      </main>
      <TabBar onAdd={onAdd} onHome={onHome} onCalendar={onCalendar} onPattern={onPattern} />
    </div>
  )
}

function Headline({ list, today }: { list: CardPerformance[]; today: string }) {
  const goals = list.filter((p) => p.status)
  const filled = goals.filter((p) => p.status!.reached !== null).length
  const sameEnd = goals.every((p) => p.current.period.end === goals[0]?.current.period.end)
  const calendarMonth = goals.every((p) => p.card.periodStartDay === 1)
  return (
    <div data-testid="card-headline" className="flex flex-col gap-1 bg-surface px-5 pt-3 pb-6">
      {list.length === 0 ? (
        <h2 className="m-0 text-24 font-light">아직 카드가 없어요</h2>
      ) : goals.length === 0 ? (
        <h2 className="m-0 text-24 font-light">
          실적 목표를 정하면
          <br />
          남은 금액을 알려드려요
        </h2>
      ) : (
        <>
          <h2 className="m-0 text-24 font-light">
            {calendarMonth ? `${Number(monthOf(today).slice(5))}월엔` : '이번 기간엔'} 카드 {goals.length}장 중
            <br />
            <strong className="font-bold">{filled}장</strong> 채웠어요
          </h2>
          {sameEnd && <p className="m-0 text-14 text-mute">{left(goals[0]!)}</p>}
        </>
      )}
    </div>
  )
}

function Ready({ data, today, onChanged }: { data: HomeData; today: string; onChanged: () => void }) {
  const list = activePerformances(data, today)
  const ended = data.cards.filter((c) => !c.active).sort((a, b) => a.order - b.order)
  const [editing, setEditing] = useState<Card | 'new' | null>(null)
  const [paying, setPaying] = useState<string | null>(null)
  const [showEnded, setShowEnded] = useState(false)
  const paid = list.find((p) => p.card.id === paying)
  const sameEnd = list.filter((p) => p.status).every((p) => p.current.period.end === list.find((x) => x.status)?.current.period.end)

  return (
    <>
      <Headline list={list} today={today} />
      <div className="flex flex-col gap-3 py-3">
        {list.map((p) => (
          <CardBlock
            key={p.card.id}
            performance={p}
            showPeriod={!sameEnd || !p.status}
            onPayments={() => setPaying(p.card.id)}
            onEdit={() => setEditing(p.card)}
          />
        ))}
        {list.length > 0 && <p className="m-0 px-5 text-14 text-mute">카드사 앱의 금액과 다를 수 있어요</p>}
        <div className="mx-4">
          <Button variant="secondary" className="bg-surface" onClick={() => setEditing('new')}>
            카드 추가
          </Button>
        </div>
        {ended.length > 0 && (
          <section aria-label="종료한 카드" className="mx-4 flex flex-col gap-2">
            <button
              type="button"
              aria-expanded={showEnded}
              className={`flex min-h-11 items-center justify-center gap-1 rounded-cell text-14 text-mute ${focus}`}
              onClick={() => setShowEnded(!showEnded)}
            >
              종료한 카드 {ended.length}장
              {showEnded ? (
                <ChevronUp aria-hidden="true" size={18} strokeWidth={1.8} />
              ) : (
                <ChevronDown aria-hidden="true" size={18} strokeWidth={1.8} />
              )}
            </button>
            {showEnded &&
              ended.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`flex min-h-16 items-center gap-3 rounded-card bg-surface px-5 text-left ${focus}`}
                  onClick={() => setEditing(c)}
                >
                  <CardPicture color={c.color} />
                  <span className="min-w-0 flex-1 font-medium break-words">{c.name}</span>
                  <ChevronRight aria-hidden="true" size={18} strokeWidth={1.8} />
                </button>
              ))}
          </section>
        )}
      </div>
      {editing && (
        <CardSheet
          card={editing === 'new' ? undefined : editing}
          cards={data.cards}
          categories={data.categories}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            onChanged()
          }}
        />
      )}
      {paid && (
        <PaymentsSheet
          performance={paid}
          categories={data.categories}
          onClose={() => setPaying(null)}
          onChanged={onChanged}
        />
      )}
    </>
  )
}

function CardBlock({
  performance,
  showPeriod,
  onPayments,
  onEdit,
}: {
  performance: CardPerformance
  showPeriod: boolean
  onPayments: () => void
  onEdit: () => void
}) {
  const { card, current, status, previous, pending } = performance
  const reasons = [...new Set(current.items.flatMap((i) => (i.excluded ? [REASONS[i.excluded]] : [])))]
  return (
    <section aria-label={card.name} className="mx-4 flex flex-col gap-3.5 rounded-card bg-surface p-5 tabular-nums">
      <div className="flex items-center gap-4">
        <CardPicture color={card.color} width={84} />
        <div className="flex min-w-0 flex-col">
          <span className="text-14 text-sub break-words">{card.name}</span>
          <strong className={`text-20 font-bold ${status?.done ? 'text-good' : ''}`}>
            {!status
              ? `${formatWon(current.used)} 썼어요`
              : status.done
                ? '다 채웠어요'
                : `${formatWon(status.remaining)} 남았어요`}
          </strong>
        </div>
      </div>
      {status && (
        <div className="flex flex-col gap-2">
          <PerfBar percent={status.percent} done={status.done} thick />
          <p className="m-0 flex flex-wrap justify-between gap-x-3 text-14">
            <span className="font-bold">{formatWon(current.counted)} 인정</span>
            <span className="text-mute">목표 {formatWon(status.goal)}</span>
          </p>
        </div>
      )}
      {(showPeriod || pending > 0 || previous?.status || (status && !status.done && status.reached !== null)) && (
        <div className="flex flex-col gap-1 text-14 text-mute">
          {status && !status.done && status.reached !== null && (
            <p className="m-0 text-good">{formatWon(status.reached)} 단계는 채웠어요</p>
          )}
          {pending > 0 && <p className="m-0">예정된 고정지출 {formatWon(pending)}이 나가면 채워져요</p>}
          {previous?.status && (
            <p className="m-0">
              지난 기간
              {previous.status.reached === null ? '은 못 채웠어요' : `에 ${formatWon(previous.status.reached)} 채웠어요`}
              {' · '}
              {formatWon(previous.counted)} 인정
            </p>
          )}
          {showPeriod && <p className="m-0">{left(performance)}</p>}
        </div>
      )}
      {current.items.length > 0 && (
        <button
          type="button"
          className={`flex min-h-11 items-center justify-between gap-3 rounded-cell bg-field px-4 py-2 text-left text-14 ${focus}`}
          onClick={onPayments}
        >
          <span className="min-w-0">
            {reasons.length ? (
              <>
                <strong className="font-bold">빠진 금액 {formatWon(current.excluded)}</strong>
                <span className="block text-mute">{reasons.join(', ')}</span>
              </>
            ) : (
              '결제 보기'
            )}
          </span>
          <ChevronRight aria-hidden="true" size={18} strokeWidth={1.8} className="shrink-0" />
        </button>
      )}
      <Button variant="secondary" onClick={onEdit}>
        실적 조건 바꾸기
      </Button>
    </section>
  )
}
