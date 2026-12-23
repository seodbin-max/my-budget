import { expect, test, type Page } from '@playwright/test'

// 지어낸 데이터. 오늘은 2026-12-22.
const tx = (id: string, date: string, amount: number, category: string, extra: object = {}) => ({
  id, date, amount, payment: '현금', merchant: id, item: '', category, memo: '', kind: 'expense',
  source: 'manual', needsCheck: false, ...extra,
})
const category = (id: string, name: string, icon: string, color: string) => ({
  id, name, icon, color, order: 0, hidden: false, builtIn: true,
})

const backup = {
  app: 'budget-solo',
  version: 1,
  exportedAt: '2026-12-22T12:00:00+09:00',
  transactions: [
    tx('지난옷', '2026-11-05', 100_000, 'fashion'),
    tx('지난배달', '2026-11-07', 80_000, 'delivery'),
    tx('배민', '2026-12-03', 30_000, 'delivery'),
    tx('주식회사 우아한형제들', '2026-12-08', 19_000, 'delivery'),
    tx('옷가게', '2026-12-09', 152_000, 'fashion'),
    tx('카페', '2026-12-11', 60_000, 'cafe'),
    tx('장보기', '2026-12-12', 50_000, 'food'),
    tx('보험', '2026-12-10', 200_000, 'home', { source: 'fixed' }),
    tx('버스', '2026-12-15', 20_000, 'bus'),
    tx('잡화', '2026-12-16', 9_000, 'etc'),
    tx('취소', '2026-12-18', -40_000, 'cat'),
    tx('적금', '2026-12-10', 500_000, '', { kind: 'saving', payment: '이체' }),
  ],
  installments: [],
  fixedRules: [],
  budgets: [],
  cards: [],
  categories: [
    category('delivery', '배달', 'bike', '#d9480f'),
    category('cafe', '외식·카페', 'coffee', '#a45a12'),
    category('fashion', '패션', 'shirt', '#c2255c'),
    category('food', '식료품·편의점', 'shopping-basket', '#2b8a3e'),
    category('home', '주거·공과금', 'house', '#6741d9'),
    category('bus', '교통·차량', 'bus', '#1971c2'),
    category('cat', '반려묘', 'cat', '#c2417c'),
    category('etc', '기타', 'ellipsis', '#5d6777'),
  ],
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
  await page.getByRole('navigation').getByRole('button', { name: '소비 패턴' }).click()
})

const region = (page: Page, name: string) => page.getByRole('region', { name })
const weeks = (page: Page) => page.getByRole('list', { name: '주별 금액' }).getByRole('listitem')
const amounts = (page: Page) => page.getByRole('list', { name: '분류별 금액' })

test('주별, 분류, 비교, 자주 쓴 곳이 보이고 전환하면 함께 바뀐다', async ({ page }) => {
  const toggle = page.getByRole('group', { name: '고정·할부' })
  await expect(toggle.getByRole('button', { name: /^전체/ })).toContainText('500,000원')
  await expect(weeks(page)).toHaveCount(4)
  await expect(weeks(page).nth(1)).toContainText('2주, 6~12일, 481,000원')
  await expect(weeks(page).nth(3)).toContainText('진행 중')
  await expect(region(page, '주별 지출')).toContainText('2주차에')
  await expect(region(page, '어디에 썼나요')).toContainText('주거·공과금이가장 큰 비중이에요')
  await expect(amounts(page)).toContainText('-40,000원')
  await expect(region(page, '지난달과 비교')).toContainText('200,000원')
  await expect(region(page, '지난달과 비교')).toContainText('40,000원')
  await expect(region(page, '자주 쓴 곳').getByRole('listitem').first()).toContainText('배민2번49,000원')

  await toggle.getByRole('button', { name: /고정·할부 빼기/ }).click()
  await expect(toggle.getByRole('button', { name: /고정·할부 빼기/ })).toContainText('300,000원')
  await expect(weeks(page).nth(1)).toContainText('281,000원')
  await expect(amounts(page)).not.toContainText('주거·공과금')
  await expect(region(page, '어디에 썼나요')).toContainText('패션이')
  await expect(region(page, '지난달과 비교')).toContainText('60,000원')
})

test('도넛 조각을 고르고 나머지를 펼친다', async ({ page }) => {
  const center = page.getByTestId('donut-center')
  await expect(center).toContainText('주거·공과금37%')
  await amounts(page).getByRole('button', { name: /패션/ }).click()
  await expect(center).toContainText('패션28%')

  const rest = amounts(page).getByRole('button', { name: /나머지 2개/ })
  await rest.click()
  await expect(rest).toHaveAttribute('aria-expanded', 'true')
  await amounts(page).getByRole('button', { name: /교통·차량/ }).click()
  await expect(center).toContainText('교통·차량')

  // 비율의 합은 100
  const texts = await amounts(page).locator('button[aria-pressed]').allInnerTexts()
  const percents = texts.map((t) => Number(/(\d+)%/.exec(t)![1]))
  expect(percents).toHaveLength(7)
  expect(percents.reduce((a, b) => a + b)).toBe(100)
})

test('기록이 없는 달과 짧은 기록', async ({ page }) => {
  await page.getByRole('button', { name: '다음 달' }).click()
  await expect(page.getByText('1월 기록이 없어요')).toBeVisible()
  await expect(page.getByRole('list', { name: '주별 금액' })).toHaveCount(0)
  await page.getByRole('button', { name: '지난달' }).click()
  await page.getByRole('button', { name: '지난달' }).click()
  // 첫 기록(11/5)부터 26일이라 요일 문장을 숨긴다.
  await expect(region(page, '요일별 하루 평균')).not.toContainText('써요')
  await expect(region(page, '지난달과 비교')).toHaveCount(0)
})
