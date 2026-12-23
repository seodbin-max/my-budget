import { X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CardSheet } from '@/components/cards/CardSheet'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { saveEntry, type SavedEntry } from '@/db/entry'
import { loadHomeData, type HomeData } from '@/db/home'
import { isValidDate, monthOf, toKoreaDate } from '@/lib/date'
import {
  entryNotices,
  installmentPreview,
  maxStartFrom,
  planEntry,
  sortByRecentUse,
  type EntryForm,
} from '@/lib/entry'
import { defaultStartMonth } from '@/lib/fixed'
import { monthLabel } from '@/lib/home'
import { MAX_MONTHS, MIN_MONTHS } from '@/lib/installment'
import { normalizeMerchant } from '@/lib/merchant'
import { compactWon, formatWon } from '@/lib/money'
import { activePerformances } from '@/lib/performance'
import { CategoryButtons, PaymentButtons, Segmented } from './Choices'

const focus = 'focus-visible:outline-2 focus-visible:outline-link'
const control = `min-h-11 min-w-0 rounded-cell border-0 bg-transparent text-right font-medium text-ink disabled:text-mute ${focus}`
/** 카드 버튼은 좁아서 100만 이상은 줄인다. */
const buttonWon = (amount: number) => (amount >= 1_000_000 ? compactWon(amount) : formatWon(amount))
const count = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

export function EntryScreen({
  date,
  onClose,
  onSaved,
}: {
  /** 캘린더의 빈 날에서 왔으면 그 날짜. 없으면 오늘 */
  date?: string
  onClose: () => void
  onSaved: (saved: SavedEntry) => void
}) {
  const [today] = useState(() => toKoreaDate(new Date()))
  const [data, setData] = useState<HomeData | 'error' | null>(null)
  const load = useCallback(() => {
    setData(null)
    loadHomeData(today).then(setData, () => setData('error'))
  }, [today])
  useEffect(load, [load])

  return (
    <main className="mx-auto max-w-md pt-[calc(env(safe-area-inset-top)+12px)] pr-[calc(env(safe-area-inset-right)+20px)] pb-[calc(env(safe-area-inset-bottom)+28px)] pl-[calc(env(safe-area-inset-left)+20px)]">
      <div className="-ml-3 flex items-center gap-1">
        <button type="button" aria-label="닫기" className={`grid size-11 place-items-center rounded-cell ${focus}`} onClick={onClose}>
          <X aria-hidden="true" strokeWidth={1.8} />
        </button>
        <h1 className="m-0 text-18 font-bold">기록하기</h1>
      </div>
      {data === null && <p className="text-mute">불러오는 중</p>}
      {data === 'error' && (
        <div role="alert">
          <p className="text-warn">기록을 불러오지 못했어요</p>
          <Button variant="secondary" onClick={load}>
            다시 시도
          </Button>
        </div>
      )}
      {data !== null && data !== 'error' && <Form data={data} today={today} initialDate={date ?? today} onSaved={onSaved} />}
    </main>
  )
}

function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="m-0 text-20 font-bold">{title}</h2>
      {children}
    </section>
  )
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-h-14 items-center justify-between gap-3 border-b border-line">
      <span className="shrink-0 text-sub">{label}</span>
      {children}
    </label>
  )
}

function Form({
  data,
  today,
  initialDate,
  onSaved,
}: {
  data: HomeData
  today: string
  initialDate: string
  onSaved: (saved: SavedEntry) => void
}) {
  const [kind, setKind] = useState<EntryForm['kind']>('expense')
  const [digits, setDigits] = useState('')
  const [payment, setPayment] = useState('')
  const [category, setCategory] = useState('')
  const [merchant, setMerchant] = useState('')
  const [date, setDate] = useState(initialDate)
  const [months, setMonths] = useState(1)
  const [startFrom, setStartFrom] = useState(1)
  const [fixed, setFixed] = useState(false)
  // 고르지 않았으면 입력한 날짜를 따라간다.
  const [day, setDay] = useState<number | null>(null)
  const [variable, setVariable] = useState(false)
  const [start, setStart] = useState<'this' | 'next'>('next')
  const [error, setError] = useState('')
  // 여기서 카드를 더해도 쓰던 칸이 지워지지 않게 따로 둔다.
  const [cards, setCards] = useState(data.cards)
  const [addingCard, setAddingCard] = useState(false)
  const saving = useRef(false)

  const expense = kind === 'expense'
  const amount = digits === '' ? null : Number(digits)
  const installmentMonths = expense && !fixed ? months : 1
  const validDate = isValidDate(date)
  const month = validDate ? monthOf(date) : monthOf(today)
  const recordedStart = normalizeMerchant(merchant) ? defaultStartMonth(data.transactions, merchant, month, kind) : month
  const recorded = recordedStart !== month
  const fixedDay = day ?? Number((validDate ? date : today).slice(8))
  const maxRound = maxStartFrom(date, installmentMonths, today)
  const form: EntryForm = {
    kind,
    payment,
    amount,
    merchant,
    date,
    category,
    months: installmentMonths,
    startFrom: Math.min(startFrom, maxRound),
    fixed,
    fixedDay,
    variable,
    fixedStartMonth: recorded && start === 'next' ? recordedStart : month,
  }
  const preview = installmentPreview(amount, installmentMonths, date)
  const notices = entryNotices(form, data.transactions)
  const usedByPayment = sortByRecentUse(
    cards.filter((c) => c.active),
    data.transactions,
    (t) => t.payment,
    today,
  )
  const remaining = new Map(
    activePerformances({ ...data, cards }, today).flatMap(({ card, status }) =>
      status ? [[card.id, status.done ? '실적 채움' : `${buttonWon(status.remaining)} 남음`] as const] : [],
    ),
  )
  const usedByCategory = sortByRecentUse(
    data.categories.filter((c) => !c.hidden),
    data.transactions,
    (t) => t.category,
    today,
  )

  async function save() {
    if (saving.current) return
    const result = planEntry(form, data.categories)
    if ('error' in result) return setError(result.error)
    saving.current = true
    try {
      onSaved(await saveEntry(result.plan, toKoreaDate(new Date())))
    } catch {
      saving.current = false
      setError('저장하지 못했어요. 다시 눌러 주세요')
    }
  }

  return (
    // form을 쓰지 않는다. 키보드의 완료 키로 저장되지 않게 한다.
    <div
      className="flex flex-col gap-8 pt-4"
      onChange={() => setError('')}
      onClick={() => setError('')}
    >
      <Segmented
        label="지출 또는 저축"
        options={[
          ['expense', '지출'],
          ['saving', '저축'],
        ]}
        value={kind}
        onChange={setKind}
      />

      <Question title={expense ? '얼마를 썼나요?' : '얼마를 모았나요?'}>
        <div className="flex items-baseline gap-1 border-b-2 border-pri pb-1">
          <input
            aria-label="금액"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            className={`h-13 min-w-0 flex-1 border-0 bg-transparent p-0 text-32 font-bold tabular-nums placeholder:text-mute ${focus}`}
            value={amount === null ? '' : amount.toLocaleString('ko-KR')}
            onChange={(e) => setDigits(e.target.value.replace(/\D/g, '').slice(0, 12))}
          />
          <span className="text-20 font-medium">원</span>
        </div>
      </Question>

      <Question title={expense ? '어떤 카드로 냈나요?' : '어디에서 옮겼나요?'}>
        <PaymentButtons
          cards={usedByPayment}
          value={payment}
          onChange={setPayment}
          details={remaining}
          onAddCard={() => setAddingCard(true)}
        />
      </Question>
      {addingCard && (
        <CardSheet
          cards={cards}
          categories={data.categories}
          onClose={() => setAddingCard(false)}
          onSaved={(card) => {
            setCards((all) => [...all, card])
            setPayment(card.id)
            setAddingCard(false)
          }}
        />
      )}

      {expense && (
        <Question title="어디에 썼나요?">
          <CategoryButtons categories={usedByCategory} value={category} onChange={setCategory} />
        </Question>
      )}

      <div className="flex flex-col">
        <Line label={expense ? '가맹점' : '이름'}>
          <input
            className={`${control} flex-1`}
            autoComplete="off"
            enterKeyHint="done"
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            placeholder={expense ? '예: 동네 카페' : '예: 적금'}
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
          />
        </Line>
        <Line label="날짜">
          <input type="date" className={control} value={date} onChange={(e) => setDate(e.target.value)} />
        </Line>
        {expense && (
          <>
            <Line label="할부">
              <select
                className={control}
                disabled={fixed}
                value={installmentMonths}
                onChange={(e) => setMonths(Number(e.target.value))}
              >
                <option value={1}>일시불</option>
                {count(MIN_MONTHS, MAX_MONTHS).map((n) => (
                  <option key={n} value={n}>
                    {n}개월
                  </option>
                ))}
              </select>
            </Line>
            {preview && (
              <p className="m-0 pt-2 text-14 text-sub">
                매달 {formatWon(preview.monthly)}, {monthLabel(preview.endMonth, today)}에 끝나요
              </p>
            )}
            {maxRound > 1 && (
              <Line label="반영 시작">
                <select className={control} value={form.startFrom} onChange={(e) => setStartFrom(Number(e.target.value))}>
                  {count(1, maxRound).map((n) => (
                    <option key={n} value={n}>
                      {n}회차부터
                    </option>
                  ))}
                </select>
              </Line>
            )}
          </>
        )}
        <div className="flex min-h-14 items-center justify-between gap-3">
          <span className="text-sub">
            매달 고정으로 나가요
            {installmentMonths > 1 && <span className="block text-14 text-mute">할부와 함께 켤 수 없어요</span>}
          </span>
          <Switch label="매달 고정" checked={fixed} disabled={installmentMonths > 1} onChange={setFixed} />
        </div>
        {fixed && (
          <div className="flex flex-col gap-2 rounded-control bg-field px-4 py-2">
            <label className="flex min-h-11 items-center justify-between gap-3">
              <span className="text-sub">나가는 날</span>
              <select className={control} value={fixedDay} onChange={(e) => setDay(Number(e.target.value))}>
                {count(1, 31).map((n) => (
                  <option key={n} value={n}>
                    매달 {n}일
                  </option>
                ))}
              </select>
            </label>
            <div className="flex min-h-11 items-center justify-between gap-3">
              <span className="text-sub">금액이 달라질 수 있음</span>
              <Switch label="금액이 달라질 수 있음" checked={variable} onChange={setVariable} />
            </div>
            {recorded && (
              <div className="flex flex-col gap-2 pb-2">
                <p className="m-0 text-14 text-sub">{monthLabel(month, today)}은 이미 기록되어 있어요</p>
                <Segmented
                  label="시작하는 달"
                  options={[
                    ['next', '다음 달부터'],
                    ['this', '이 달부터'],
                  ]}
                  value={start}
                  onChange={setStart}
                />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3">
        {notices.map((notice) => (
          <p key={notice} role="status" className="m-0 rounded-control bg-field px-4 py-3 text-14 text-sub">
            {notice}
          </p>
        ))}
        {error && (
          <p role="alert" className="m-0 text-14 font-bold text-warn">
            {error}
          </p>
        )}
        <Button
          onClick={(e) => {
            // 위의 onClick이 방금 알린 말을 지우지 않게 한다.
            e.stopPropagation()
            void save()
          }}
        >
          저장하기
        </Button>
      </div>
    </div>
  )
}
