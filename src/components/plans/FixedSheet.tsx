import { useState } from 'react'
import { Segmented } from '@/components/entry/Choices'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { confirmFixed, endFixedRule, setFixedAmount, skipFixedMonth } from '@/db/fixedRules'
import type { HomeData } from '@/db/home'
import { monthOf } from '@/lib/date'
import { fixedId, type FixedRule } from '@/lib/fixed'
import { monthLabel, paymentName } from '@/lib/home'
import { formatWon } from '@/lib/money'
import { nextFixedCharge } from '@/lib/plans'
import { AmountInput, Confirm, Line, SheetTitle, shortMonth, useAction } from './parts'

/** 고정 상세(기획서 4-4): 금액 바꾸기, 이번 달 건너뛰기, 끝내기 */
export function FixedSheet({
  data,
  rule,
  today,
  onClose,
  onChanged,
}: {
  data: HomeData
  rule: FixedRule
  today: string
  onClose: () => void
  onChanged: () => void
}) {
  const month = monthOf(today)
  const stored = data.transactions.find((t) => t.id === fixedId(rule.id, month))
  // 바꿀 달: 이번 달 몫이 있으면 이번 달, 아니면 다음에 나가는 달
  const target = stored ?? nextFixedCharge(rule, month, data.transactions)
  const targetMonth = target ? monthOf(target.id.slice(rule.id.length + 1)) : null
  const skipped = rule.skipped.includes(month)
  const [digits, setDigits] = useState(target ? String(target.amount) : '')
  const [scope, setScope] = useState<'once' | 'onward'>('once')
  const [done, setDone] = useState('')
  const { error, setError, run } = useAction(onChanged)
  const category = data.categories.find((c) => c.id === rule.category)
  const label = targetMonth ? monthLabel(targetMonth, today) : ''
  const thisLabel = monthLabel(month, today)

  return (
    <Sheet label={rule.name} onClose={onClose}>
      <SheetTitle title={rule.name} onClose={onClose} />

      <dl className="m-0 flex flex-col gap-2 rounded-control bg-field p-4 tabular-nums">
        <Line label="나가는 날">매달 {rule.day}일</Line>
        <Line label="결제수단">{paymentName(rule.payment, data.cards)}</Line>
        {rule.kind === 'expense' && <Line label="분류">{category?.name ?? '미분류'}</Line>}
        <Line label="시작">{shortMonth(rule.startMonth)}</Line>
        {rule.endMonth !== null && <Line label="마지막">{shortMonth(rule.endMonth)}</Line>}
        {target && (
          <Line label={`${label} 금액`} strong>
            {formatWon(target.amount)}
          </Line>
        )}
      </dl>

      {skipped && <p className="m-0 text-14 text-sub">{thisLabel}은 건너뛰었어요</p>}
      {done && (
        <p role="status" className="m-0 text-14 font-bold text-good">
          {done}
        </p>
      )}

      {stored?.needsCheck && stored.date <= today && (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-14 font-bold text-warn">금액 확인이 필요해요</p>
          <Button
            variant="secondary"
            onClick={() =>
              void run(async () => {
                await confirmFixed(rule.id, month)
                setDone('확인했어요')
              })
            }
          >
            이 금액이 맞아요
          </Button>
        </div>
      )}

      {targetMonth && (
        <section aria-label="금액 바꾸기" className="flex flex-col gap-3">
          <h3 className="m-0 text-16 font-bold">금액 바꾸기</h3>
          <AmountInput
            label="새 금액"
            value={digits}
            onChange={(v) => {
              setDigits(v)
              setDone('')
              setError('')
            }}
          />
          <Segmented
            label="언제까지"
            options={[
              ['once', `${label}만`],
              ['onward', `${label}부터 계속`],
            ]}
            value={scope}
            onChange={setScope}
          />
          <Button
            onClick={() => {
              if (digits === '') return setError('금액을 써 주세요')
              void run(async () => {
                await setFixedAmount(rule.id, targetMonth, Number(digits), scope)
                setDone('금액을 바꿨어요')
              })
            }}
          >
            금액 저장
          </Button>
        </section>
      )}

      {error && (
        <p role="alert" className="m-0 text-14 font-bold text-warn">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2">
        {targetMonth === month && (
          <Confirm
            label="이번 달 건너뛰기"
            message={
              stored
                ? `${thisLabel}에 들어간 ${formatWon(stored.amount)} 기록을 지우고 다시 만들지 않아요.`
                : `${thisLabel}에는 나가지 않아요.`
            }
            confirm="건너뛰기"
            onConfirm={() =>
              void run(async () => {
                await skipFixedMonth(rule.id, month)
                setDone('이번 달은 건너뛰었어요')
              })
            }
          />
        )}
        {rule.endMonth === null && (
          <Confirm
            label="끝내기"
            message="앞으로는 나가지 않아요. 이미 들어간 기록은 남아요."
            confirm="끝내기"
            onConfirm={() =>
              void run(async () => {
                await endFixedRule(rule.id, today)
                onClose()
              })
            }
          />
        )}
      </div>
    </Sheet>
  )
}
