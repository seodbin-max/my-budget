import { expect, test, type Page } from '@playwright/test'

// 지어낸 데이터. 오늘은 2026-12-22.
const tx = (id: string, date: string, amount: number, extra: object = {}) => ({
  id, date, amount, payment: '현금', merchant: id, item: '', category: 'etc', memo: '', kind: 'expense',
  source: 'manual', needsCheck: false, ...extra,
})
const usual = Array.from({ length: 14 }, (_, i) => tx(`보통${i}`, `2026-12-${String(i + 1).padStart(2, '0')}`, 18_000))

const backup = {
  app: 'budget-solo',
  version: 1,
  exportedAt: '2026-12-22T12:00:00+09:00',
  transactions: [
    ...usual,
    tx('많이', '2026-12-19', 84_000),
    tx('적금', '2026-12-10', 200_000, { kind: 'saving', payment: '이체', category: '' }),
    tx('큰돈', '2026-11-03', 1_234_567),
  ],
  installments: [],
  fixedRules: [{
    id: '월세', kind: 'expense', name: '월세', payment: '이체', category: 'etc', day: 25, startMonth: '2026-12',
    endMonth: null, amounts: [{ from: '2026-12', amount: 500_000 }], variable: false, skipped: [],
  }],
  budgets: [],
  cards: [],
  categories: [{ id: 'etc', name: '기타', icon: 'ellipsis', color: '#5d6777', order: 0, hidden: false, builtIn: true }],
  check: { weekday: 0, lastCheckedAt: null, history: [] },
  settings: { darkMode: 'system', textScale: 100, homeSections: [] },
  merchantCategory: {},
}

test.use({ viewport: { width: 390, height: 844 } })

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00+09:00'))
  await page.goto('./')
  await page.getByRole('button', { name: '설정' }).click()
  await page.getByLabel('백업 불러오기').setInputFiles({
    name: 'test.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', { name: '모두 바꾸기' }).click()
  await expect(page.getByRole('status')).toContainText('불러왔어요')
  await page.getByRole('button', { name: '홈으로' }).click()
})

const totals = (page: Page) => page.getByTestId('totals')
const detail = (page: Page) => page.getByRole('region', { name: '그날 내역' })
const cell = (page: Page, day: number) => page.getByTestId('grid').getByRole('button', { name: new RegExp(`^${day}일,`) })
const openCalendar = (page: Page) => page.getByRole('navigation').getByRole('button', { name: '캘린더' }).click()

test('합계, 날짜 칸, 많이 쓴 날, 예정이 보인다', async ({ page }) => {
  await openCalendar(page)
  await expect(totals(page)).toContainText('336,000원')
  await expect(totals(page)).toContainText('+200,000원')
  await expect(cell(page, 19)).toHaveAccessibleName('19일, 지출 84,000원, 많이 쓴 날')
  await expect(cell(page, 10)).toHaveAccessibleName('10일, 지출 18,000원, 저축 200,000원')
  await expect(cell(page, 25)).toHaveAccessibleName('25일, 나갈 예정 500,000원')
  await expect(detail(page)).toContainText('22일 화요일')

  await cell(page, 19).click()
  await expect(detail(page)).toContainText('84,000원 썼어요')
  await expect(detail(page)).toContainText('보통 하루 18,000원보다 많이 쓴 날이에요')
  await cell(page, 25).click()
  await expect(detail(page)).toContainText('(500,000원)')

  await page.getByRole('button', { name: '지난달' }).click()
  await expect(cell(page, 3)).toContainText('123만')
  await cell(page, 3).click()
  await expect(detail(page)).toContainText('1,234,567원 썼어요')
})

test('빈 날을 눌러 그 날짜로 기록하면 캘린더로 돌아온다', async ({ page }) => {
  await openCalendar(page)
  await cell(page, 18).click()
  await detail(page).getByRole('button', { name: '이 날짜로 기록하기' }).click()
  await expect(page.getByLabel('날짜')).toHaveValue('2026-12-18')
  await page.getByLabel('금액').fill('5000')
  await page.getByRole('button', { name: '현금' }).click()
  await page.getByRole('button', { name: '저장하기' }).click()
  await expect(detail(page)).toContainText('5,000원 썼어요')
  await expect(totals(page)).toContainText('341,000원')
  await page.getByRole('button', { name: '되돌리기' }).click()
  await expect(totals(page)).toContainText('336,000원')
})

test('홈의 이번 주 날짜를 누르면 그날로 간다', async ({ page }) => {
  await page.getByRole('region', { name: '이번 주' }).getByRole('button', { name: /20/ }).click()
  await expect(detail(page)).toContainText('20일 일요일')
  await page.getByRole('navigation').getByRole('button', { name: '홈' }).click()
  await expect(page.getByTestId('spending')).toBeVisible()
})

test('6주짜리 달과 2월이 잘리지 않는다', async ({ page }) => {
  await openCalendar(page)
  const next = page.getByRole('button', { name: '다음 달' })
  await next.click()
  await next.click()
  await expect(cell(page, 28)).toBeVisible()
  await expect(page.getByTestId('grid').getByRole('button')).toHaveCount(28)
  for (let i = 0; i < 3; i++) await next.click()
  await expect(page.getByTestId('grid').locator('> div')).toHaveCount(6) // 2027년 5월
  await expect(cell(page, 31)).toBeVisible()
})
