import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import type { HomeData } from '@/db/home'
import { cancelInstallment, payOffInstallment, setRoundAmount } from '@/db/installments'
import { isValidDate, monthOf } from '@/lib/date'
import { monthLabel, paymentName } from '@/lib/home'
import { payoffId } from '@/lib/installment'
import { formatWon } from '@/lib/money'
import { payOffMinDate, rounds, type InstallmentRow, type Round } from '@/lib/plans'
import { AmountInput, Confirm, focus, Line, SheetTitle, shortMonth, useAction } from './parts'

const STATUS: Record<Round['status'], string> = { before: '앱에 넣기 전', paid: '냈어요', planned: '예정' }

const fullDate = (date: string) => `${shortMonth(monthOf(date))} ${Number(date.slice(8))}일`

/** 할부 상세(기획서 4-4, 5-3): 회차별 날짜와 금액, 한 번에 갚기, 남은 할부 취소 */
export function InstallmentSheet({
  data,
  row,
  today,
  onClose,
  onChanged,
}: {
  data: HomeData
  row: InstallmentRow
  today: string
  onClose: () => void
  onChanged: () => void
}) {
  const { installment: i, state } = row
  const list = rounds(i, today)
  const roundSum = list.reduce((sum, r) => sum + r.amount, 0)
  const payoff = data.transactions.find((t) => t.id === payoffId(i.id))
  const [editing, setEditing] = useState<number | null>(null)
  const [digits, setDigits] = useState('')
  const [date, setDate] = useState(today)
  const { error, setError, run } = useAction(onChanged)
  const category = data.categories.find((c) => c.id === i.category)
  const name = i.merchant || category?.name || '할부'
  const active = state === 'active'
  const minDate = payOffMinDate(i, today)

  return (
    <Sheet label={name} onClose={onClose}>
      <SheetTitle title={name} onClose={onClose} />

      <dl className="m-0 flex flex-col gap-2 rounded-control bg-field p-4 tabular-nums">
        <Line label="전체 금액">{formatWon(i.total)}</Line>
        <Line label="남은 할부금" strong>
          {formatWon(row.remaining)}
        </Line>
        <Line label="기간">
          {shortMonth(row.startMonth)} ~ {shortMonth(row.endMonth)}
        </Line>
        <Line label="진행">
          {row.paid}/{i.months}회
        </Line>
        <Line label={`${monthLabel(monthOf(today), today)} 금액`}>{formatWon(row.thisMonth)}</Line>
        <Line label="결제수단">{paymentName(i.payment, data.cards)}</Line>
        <Line label="분류">{category?.name ?? '미분류'}</Line>
      </dl>

      <section aria-label="회차" className="flex flex-col">
        <h3 className="m-0 text-16 font-bold">회차별 금액</h3>
        {active && <p className="m-0 mt-1 text-14 text-mute">이자가 있으면 회차를 눌러 금액을 고쳐요</p>}
        <ul className="m-0 flex list-none flex-col p-0 tabular-nums">
          {list.map((r) => {
            const content = (
              <>
                <span className="flex min-w-0 flex-col text-left">
                  <span className="font-medium">
                    {r.round}회 · {fullDate(r.date)}
                  </span>
                  <span className="text-14 text-mute">{STATUS[r.status]}</span>
                </span>
                <span className={`ml-auto text-right ${r.status === 'planned' ? '' : 'font-bold'}`}>
                  {r.status === 'planned' ? `(${formatWon(r.amount)})` : formatWon(r.amount)}
                </span>
              </>
            )
            return (
              <li key={r.round} className="border-b border-line">
                {active ? (
                  <button
                    type="button"
                    aria-expanded={editing === r.round}
                    className={`flex min-h-14 w-full items-center gap-3 rounded-cell py-2 ${focus}`}
                    onClick={() => {
                      setEditing(editing === r.round ? null : r.round)
                      setDigits(String(r.amount))
                      setError('')
                    }}
                  >
                    {content}
                  </button>
                ) : (
                  <div className="flex min-h-14 items-center gap-3 py-2">{content}</div>
                )}
                {editing === r.round && (
                  <div className="flex flex-col gap-2 pb-3">
                    <AmountInput label={`${r.round}회 금액`} value={digits} onChange={setDigits} />
                    <Button
                      variant="secondary"
                      onClick={() => {
                        if (digits === '') return setError('금액을 써 주세요')
                        void run(async () => {
                          await setRoundAmount(i.id, r.round, Number(digits))
                          setEditing(null)
                        })
                      }}
                    >
                      회차 금액 저장
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        <dl className="m-0 mt-3 flex flex-col gap-1 tabular-nums">
          <Line label="회차 합계" strong>
            {formatWon(roundSum)}
          </Line>
          {payoff && (
            <Line label={`한 번에 갚음 · ${fullDate(payoff.date)}`} strong>
              {formatWon(payoff.amount)}
            </Line>
          )}
          {state === 'cancelled' && (
            <Line label={`취소한 ${i.months - i.amounts.length}회`} strong>
              {formatWon(i.total - roundSum)}
            </Line>
          )}
        </dl>
      </section>

      {error && (
        <p role="alert" className="m-0 text-14 font-bold text-warn">
          {error}
        </p>
      )}

      {active && (
        <div className="flex flex-col gap-2">
          <Confirm
            label="남은 금액 한 번에 갚기"
            message={`남은 회차를 없애고 ${formatWon(row.remaining)}을 고른 날짜의 지출 1건으로 넣어요.`}
            confirm="갚기"
            onConfirm={() => {
              if (!isValidDate(date) || date < minDate || date > today) {
                return setError(`갚은 날짜는 ${fullDate(minDate)}부터 오늘까지예요`)
              }
              void run(() => payOffInstallment(i.id, date, today))
            }}
          >
            <label className="flex min-h-11 items-center justify-between gap-3">
              <span className="text-sub">갚은 날짜</span>
              <input
                type="date"
                min={minDate}
                max={today}
                className={`min-h-11 min-w-0 rounded-cell border-0 bg-transparent text-right font-medium text-ink ${focus}`}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value)
                  setError('')
                }}
              />
            </label>
          </Confirm>
          <Confirm
            label="남은 할부 취소"
            message="앞으로의 회차만 없애요. 이미 낸 돈을 환불받았으면 따로 기록해야 해요."
            confirm="취소하기"
            onConfirm={() => void run(() => cancelInstallment(i.id, today))}
          />
        </div>
      )}
    </Sheet>
  )
}
