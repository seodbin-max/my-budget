import { expect, test, type Page } from '@playwright/test'

// 지어낸 데이터. 오늘은 2026-12-22. 예산 1,000,000원.
const backup = {
  app: 'budget-solo',
  version: 1,
  exportedAt: '2026-12-22T12:00:00+09:00',
  transactions: [],
  installments: [],
  fixedRules: [],
  budgets: [{ month: '2026-12', scope: 'onward', category: null, amount: 1_000_000 }],
  cards: [{
    id: 'c1', name: '파랑', issuer: '', color: '#4a66e0', aliases: [], order: 0, goals: [], periodStartDay: 1,
    excludedCategories: [], installmentMode: 'full', active: true,
  }],
  categories: [],
  check: { weekday: 0, lastCheckedAt: null, history: [] },
  settings: { darkMode: 'system', textScale: 100, homeSections: [] },
  merchantCategory: {},
}

test.use({ viewport: { width: 390, height: 844 } })

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-22T12:00:00+09:00') })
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

async function fill(page: Page, amount: string) {
  await page.getByRole('button', { name: '기록하기' }).click()
  await page.getByLabel('금액', { exact: true }).fill(amount)
  await page.getByRole('button', { name: '파랑' }).click()
}
const save = (page: Page) => page.getByRole('button', { name: '저장하기' }).click()
const spending = (page: Page) => page.getByTestId('spending')
const living = (page: Page) => page.getByTestId('living')
const undo = (page: Page) => page.getByRole('button', { name: '되돌리기' })

test('빈 칸을 알려주고, 일시불을 저장하고 되돌린다', async ({ page }) => {
  await page.getByRole('button', { name: '기록하기' }).click()
  await save(page)
  await expect(page.getByRole('alert')).toHaveText('비어 있는 칸: 금액, 결제수단')

  await page.getByLabel('금액', { exact: true }).fill('6500')
  await expect(page.getByLabel('금액', { exact: true })).toHaveValue('6,500')
  await page.getByRole('button', { name: '파랑' }).click()
  await page.getByRole('button', { name: '외식·카페' }).click()
  await page.getByLabel('가맹점').fill('카페')
  await save(page)
  await expect(spending(page)).toContainText('6,500원')
  await expect(living(page)).toContainText('생활비 993,500원 남았어요')
  await expect(page.getByRole('list', { name: '오늘 내역' })).toContainText('외식·카페 · 파랑')

  await undo(page).click()
  await expect(spending(page)).toContainText('0원')
  await expect(undo(page)).toHaveCount(0)
})

test('되돌리기는 5초 뒤에 사라진다', async ({ page }) => {
  await fill(page, '1000')
  await save(page)
  await expect(undo(page)).toBeVisible()
  await page.clock.runFor(5100)
  await expect(undo(page)).toHaveCount(0)
})

test('할부는 이번 달 몫만 더하고, 되돌리면 모든 회차가 사라진다', async ({ page }) => {
  await fill(page, '300000')
  await page.getByLabel('날짜').fill('2026-10-10')
  await page.getByLabel('할부').selectOption('3')
  await expect(page.getByText('매달 100,000원, 12월에 끝나요')).toBeVisible()
  await expect(page.getByRole('switch', { name: '매달 고정' })).toBeDisabled()
  await save(page)
  await expect(spending(page)).toContainText('100,000원')
  await expect(living(page)).toContainText('생활비 900,000원 남았어요')

  await undo(page).click()
  await expect(spending(page)).toContainText('0원')
  await page.getByRole('button', { name: '지난달' }).click()
  await expect(spending(page)).toContainText('0원')
})

test('고정: 날짜가 안 되면 예정으로만 빠지고, 같은 가맹점은 알려준다', async ({ page }) => {
  await fill(page, '200000')
  await page.getByLabel('가맹점').fill('월세')
  await page.getByRole('switch', { name: '매달 고정' }).click()
  await page.getByLabel('나가는 날').selectOption('25')
  await save(page)
  await expect(spending(page)).toContainText('0원')
  await expect(living(page)).toContainText('생활비 800,000원 남았어요')
  await expect(page.getByRole('list', { name: '다음에 나갈 돈' })).toContainText('월세')

  await undo(page).click()
  await expect(living(page)).toContainText('생활비 1,000,000원 남았어요')

  await fill(page, '200000')
  await page.getByLabel('가맹점').fill('월세')
  await page.getByRole('switch', { name: '매달 고정' }).click()
  await save(page)
  await expect(spending(page)).toContainText('200,000원')

  await fill(page, '200000')
  await page.getByLabel('가맹점').fill('월세')
  await expect(page.getByText('이번 달 고정지출로 이미 들어갔어요')).toBeVisible()
  await page.getByRole('switch', { name: '매달 고정' }).click()
  await expect(page.getByRole('button', { name: '다음 달부터' })).toHaveAttribute('aria-pressed', 'true')
})

test('저축은 지출에 넣지 않는다', async ({ page }) => {
  await fill(page, '200000')
  await page.getByRole('button', { name: '저축' }).click()
  await expect(page.getByRole('region', { name: '어디에 썼나요?' })).toHaveCount(0)
  await expect(page.getByLabel('할부')).toHaveCount(0)
  await page.getByLabel('이름').fill('적금')
  await save(page)
  await expect(undo(page)).toBeVisible()
  await expect(spending(page)).toContainText('0원')
})
