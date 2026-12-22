import { expect, test } from '@playwright/test'

test('저장한 숫자가 다시 열어도 남는다', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByTestId('saved')).toHaveText('없음')
  await page.getByLabel('저장할 숫자').fill('12,345')
  await page.getByRole('button', { name: '저장' }).click()
  await expect(page.getByTestId('saved')).toHaveText('12,345원')

  await page.close()
  const reopened = await context.newPage()
  await reopened.goto('./')
  await expect(reopened.getByTestId('saved')).toHaveText('12,345원')
})

test('글꼴이 적용된다', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByText('832,400원')).toBeVisible()
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return document.fonts.check("700 40px 'Spoqa Han Sans Neo'", '832,400원')
  })
  expect(loaded).toBe(true)
})

test('서버 없이도 다시 열린다', async ({ page, context, browserName }) => {
  // Playwright WebKit은 오프라인 상태의 서비스 워커를 흉내 내지 못한다. 아이폰에서 직접 확인한다.
  test.skip(browserName !== 'chromium')
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('832,400원')).toBeVisible()
})
