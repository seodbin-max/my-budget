import { expect, test, type Page } from '@playwright/test'

// 지어낸 데이터. 오늘은 2026-12-22.
const row = (id: string, date: string, amount: number, category: string, merchant: string, source = 'manual') => ({
  id, date, amount, payment: 'c1', merchant, item: '', category, memo: '', kind: 'expense', source, needsCheck: false,
})
const category = (id: string, name: string, icon: string, color: string) => ({
  id, name, icon, color, order: 0, hidden: false, builtIn: true,
})
const rule = (id: string, name: string, day: number, amount: number, variable = false) => ({
  id, kind: 'expense', name, payment: 'c1', category: 'home', day, startMonth: '2026-12', endMonth: null,
  amounts: [{ from: '2026-12', amount }], variable, skipped: [],
})
const budget = (amount: number) => ({ month: '2026-11', scope: 'onward', category: null, amount })

function backup(budgets: object[]) {
  return {
    app: 'budget-solo',
    version: 1,
    exportedAt: '2026-12-22T12:00:00+09:00',
    transactions: [
      row('a', '2026-11-10', 835000, 'etc', '지난달'),
      row('b', '2026-12-03', 110000, 'delivery', '배달가게'),
      row('c', '2026-12-05', 128000, 'cafe', '카페'),
      row('d', '2026-12-09', 64000, 'fashion', '옷가게'),
      row('e', '2026-12-11', 62000, 'food', '장보기'),
      row('f', '2026-12-15', 57500, 'etc', '잡화'),
      row('g', '2026-12-22', 22000, 'delivery', '배달가게'),
      row('h', '2026-12-22', 6500, 'cafe', '카페'),
      row('i', '2026-12-20', 100000, 'etc', '할부였던 것', 'installment'),
    ],
    installments: [],
    fixedRules: [rule('r1', '월세', 1, 250000), rule('r2', '전기요금', 25, 50000, true)],
    budgets,
    cards: [{
      id: 'c1', name: '파랑', issuer: '', color: '#4a66e0', aliases: [], order: 0, goals: [], periodStartDay: 1,
      excludedCategories: [], installmentMode: 'full', active: true,
    }],
    categories: [
      category('delivery', '배달', 'bike', '#d9480f'),
      category('cafe', '외식·카페', 'coffee', '#a45a12'),
      category('fashion', '패션', 'shirt', '#c2255c'),
      category('food', '식료품·편의점', 'shopping-basket', '#2b8a3e'),
      category('home', '주거·공과금', 'house', '#6741d9'),
      category('etc', '기타', 'ellipsis', '#5d6777'),
    ],
    check: { weekday: 0, lastCheckedAt: null, history: [] },
    settings: { darkMode: 'system', textScale: 100, homeSections: [] },
    merchantCategory: {},
  }
}

async function load(page: Page, budgets: object[]) {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00+09:00'))
  await page.goto('./')
  await page.getByRole('button', { name: '설정' }).click()
  await page.getByLabel('백업 불러오기').setInputFiles({
    name: 'test.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup(budgets))),
  })
  await page.getByRole('button', { name: '모두 바꾸기' }).click()
  await expect(page.getByRole('status')).toContainText('불러왔어요')
  await page.getByRole('button', { name: '홈으로' }).click()
}

test.use({ viewport: { width: 390, height: 844 } })

/** 아래 탭에 가리지 않고 첫 화면에 다 보이는지 */
async function expectAboveTabs(page: Page, testId: string) {
  const box = (await page.getByTestId(testId).boundingBox())!
  const tabs = (await page.getByRole('navigation', { name: '아래 탭' }).boundingBox())!
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  expect(box.y + box.height).toBeLessThanOrEqual(tabs.y)
}

test('스크롤 없이 이번 달 지출과 남은 생활비가 보인다', async ({ page }) => {
  await load(page, [budget(1_500_000)])
  // 낸 것 550,000 + 월세 250,000 = 800,000. 전기요금 50,000은 예정.
  await expect(page.getByTestId('spending')).toContainText('800,000원')
  await expect(page.getByTestId('spending')).toContainText('35,000원 적어요')
  const living = page.getByTestId('living')
  await expect(living).toContainText('생활비 650,000원 남았어요')
  await expect(living).toContainText('하루에 65,000원까지')
  await expectAboveTabs(page, 'spending')
  await expectAboveTabs(page, 'living')
  await expect(page.getByRole('list', { name: '오늘 내역' }).getByRole('listitem')).toHaveCount(2)
  await expect(page.getByRole('region', { name: '어디에 썼나요' })).toContainText('배달')
  await expect(page.getByRole('list', { name: '다음에 나갈 돈' })).toContainText('3일 뒤 · 파랑')
  await expect(page.getByRole('list', { name: '다음에 나갈 돈' })).toContainText('약 50,000원')
})

test('지난 달 보기', async ({ page }) => {
  await load(page, [budget(1_500_000)])
  await page.getByRole('button', { name: '지난달' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('11월')
  await expect(page.getByTestId('spending')).toContainText('835,000원')
  await expect(page.getByTestId('living')).toContainText('생활비 665,000원 남았어요')
  await expect(page.getByTestId('living')).not.toContainText('하루에')
  await expect(page.getByRole('region', { name: '이번 주' })).toHaveCount(0)

  // 설정에 다녀와도 보던 달이 유지된다.
  await page.getByRole('button', { name: '설정' }).click()
  await page.getByRole('button', { name: '홈으로' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('11월')
})

test('예산이 없으면 예산 정하기만 보인다', async ({ page }) => {
  await load(page, [])
  await expect(page.getByRole('button', { name: '이번 달 예산 정하기' })).toBeVisible()
  await expect(page.getByTestId('living')).toHaveCount(0)
  await expect(page.getByText('넘었어요')).toHaveCount(0)
})

test('고정비가 예산보다 많다', async ({ page }) => {
  await load(page, [budget(300_000)])
  await expect(page.getByTestId('living')).toContainText('고정비가 예산보다 많아요')
  await expect(page.getByRole('img', { name: /예산/ })).toHaveCount(0)
  await expectAboveTabs(page, 'living')
})

test('기록이 없을 때', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('spending')).toContainText('0원')
  await expect(page.getByText('오늘은 아직 기록이 없어요')).toBeVisible()
  await expect(page.getByRole('region', { name: '어디에 썼나요' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: '숨만 쉬어도 나가는 돈' })).toHaveCount(0)
})
