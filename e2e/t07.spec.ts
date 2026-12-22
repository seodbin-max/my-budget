import { expect, test, type Page } from '@playwright/test'

// 지어낸 데이터. 오늘은 2026-12-22. 11월부터 계속 1,000,000원, 고정·할부 없음.
const row = (id: string, date: string, amount: number) => ({
  id, date, amount, payment: '현금', merchant: '가게', item: '', category: 'etc', memo: '', kind: 'expense',
  source: 'manual', needsCheck: false,
})

const backup = (spent: number) => ({
  app: 'budget-solo',
  version: 1,
  exportedAt: '2026-12-22T12:00:00+09:00',
  transactions: [row('a', '2026-11-10', 920000), row('b', '2026-12-05', spent)],
  installments: [],
  fixedRules: [],
  budgets: [{ month: '2026-11', scope: 'onward', category: null, amount: 1000000 }],
  cards: [],
  categories: [
    { id: 'etc', name: '기타', icon: 'ellipsis', color: '#5d6777', order: 1, hidden: false, builtIn: true },
    { id: 'delivery', name: '배달', icon: 'bike', color: '#d9480f', order: 0, hidden: false, builtIn: true },
  ],
  check: { weekday: 0, lastCheckedAt: null, history: [] },
  settings: { darkMode: 'system', textScale: 100, homeSections: [] },
  merchantCategory: {},
})

test.use({ viewport: { width: 390, height: 844 } })

async function load(page: Page, spent: number) {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00+09:00'))
  await page.goto('./')
  await page.getByRole('button', { name: '설정' }).click()
  await page.getByLabel('백업 불러오기').setInputFiles({
    name: 'test.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup(spent))),
  })
  await page.getByRole('button', { name: '모두 바꾸기' }).click()
  await expect(page.getByRole('status')).toContainText('불러왔어요')
  await page.getByRole('button', { name: '홈으로' }).click()
}

async function change(page: Page, amount: string, scope: string) {
  await page.getByRole('button', { name: '예산 바꾸기' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('기타 예산').fill(amount)
  await sheet.getByRole('button', { name: scope }).click()
  await sheet.getByRole('button', { name: '저장하기' }).click()
  await expect(sheet).toHaveCount(0)
}

const living = (page: Page) => page.getByTestId('living')
const go = (page: Page, name: '지난달' | '다음 달') => page.getByRole('button', { name, exact: true }).click()

for (const [scope, next] of [
  ['이번 달만', '1,000,000'],
  ['이번 달부터 계속', '2,000,000'],
] as const) {
  test(`${scope} 바꿔도 지난 달 예산은 그대로`, async ({ page }) => {
    await load(page, 100000)
    await change(page, '2000000', scope)
    await expect(living(page)).toContainText('생활비 1,900,000원 남았어요')
    await go(page, '지난달')
    await expect(living(page)).toContainText('생활비 80,000원 남았어요')
    await go(page, '다음 달')
    await go(page, '다음 달')
    await expect(living(page)).toContainText(`예산 ${next}원`)

    // 앱을 다시 열어도 남아 있다.
    await page.reload()
    await expect(living(page)).toContainText('생활비 1,900,000원 남았어요')
  })
}

test('분류별 예산의 합이 생활비가 되고, 저장하지 않고 닫으면 그대로다', async ({ page }) => {
  await load(page, 100000)
  await page.getByRole('button', { name: '예산 바꾸기' }).click()
  const sheet = page.getByRole('dialog')
  const preview = sheet.getByTestId('living-preview')
  await expect(sheet).toContainText('지금은 전체 예산 1,000,000원을 쓰고 있어요')
  await expect(sheet).toContainText('지난달 생활비 예산 1,000,000원, 쓴 생활비 920,000원')
  await expect(sheet.getByRole('region', { name: '월별 결과' })).toContainText('900,000원 남음')
  await expect(sheet.getByRole('region', { name: '월별 결과' })).toContainText('80,000원 남음')
  await sheet.getByRole('button', { name: '저장하기' }).click()
  await expect(sheet.getByRole('alert')).toHaveText('분류 예산을 하나 이상 써 주세요')
  await sheet.getByLabel('배달 예산').fill('300000')
  await sheet.getByLabel('기타 예산').fill('500000')
  await expect(sheet.getByLabel('기타 예산')).toHaveValue('500,000')
  await expect(preview).toContainText('800,000원')
  await sheet.getByRole('button', { name: '닫기' }).click()
  await expect(living(page)).toContainText('생활비 900,000원 남았어요')

  await page.getByRole('button', { name: '예산 바꾸기' }).click()
  await sheet.getByLabel('배달 예산').fill('300000')
  await sheet.getByLabel('기타 예산').fill('500000')
  await sheet.getByRole('button', { name: '저장하기' }).click()
  await expect(living(page)).toContainText('생활비 700,000원 남았어요')

  // 한 분류를 비우면 합계에서 빠진다.
  await page.getByRole('button', { name: '예산 바꾸기' }).click()
  await expect(sheet.getByLabel('배달 예산')).toHaveValue('300,000')
  await sheet.getByLabel('배달 예산').fill('')
  await sheet.getByRole('button', { name: '저장하기' }).click()
  await expect(living(page)).toContainText('생활비 400,000원 남았어요')
})

for (const [percent, message] of [
  [79, null],
  [80, '주의: 생활비의 80%를 썼어요'],
  [100, '주의: 생활비의 100%를 썼어요'],
  [101, '초과: 생활비의 101%를 썼어요'],
] as const) {
  test(`생활비의 ${percent}% 표시`, async ({ page }) => {
    // 예산을 100,000원으로 바꾸면 쓴 돈이 곧 %가 된다.
    await load(page, percent * 1000)
    await change(page, '100000', '이번 달만')
    if (message) await expect(living(page)).toContainText(message)
    else await expect(living(page)).not.toContainText('썼어요')
  })
}

test('예산이 없으면 여기서 처음 정한다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00+09:00'))
  await page.goto('./')
  await page.getByRole('button', { name: '이번 달 예산 정하기' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('기타 예산').fill('500000')
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await page.getByRole('button', { name: '이번 달 예산 정하기' }).click()
  await expect(sheet.getByLabel('기타 예산')).toHaveValue('')
  await sheet.getByLabel('기타 예산').fill('500000')
  await sheet.getByRole('button', { name: '저장하기' }).click()
  await expect(living(page)).toContainText('생활비 500,000원 남았어요')
})

test('작은 화면에서도 시트는 맨 위부터 보인다', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 500 })
  await load(page, 100000)
  await page.getByRole('button', { name: '예산 바꾸기' }).click()
  const sheet = page.getByRole('dialog')
  // 올라오는 애니메이션이 끝난 뒤를 본다.
  await sheet.evaluate((d) => Promise.all(d.getAnimations({ subtree: true }).map((a) => a.finished)))
  expect(await sheet.evaluate((d) => d.scrollHeight > d.clientHeight)).toBe(true)
  expect(await sheet.evaluate((d) => d.scrollTop)).toBe(0)
})
