import { test, expect } from '@playwright/test'

test.use({ navigationTimeout: 30000 })
test.setTimeout(120000)

const CSV_CONTENT = `externalId,prompt,expectedAnswer,actualAnswer,modelName,metadata
sample-1,"What is 2+2?","4","4","gpt-4","{}"
sample-2,"What is the capital of France?","Paris","Paris","gpt-4","{}"
sample-3,"Write a haiku about coding","Code flows like water
Debugging through the night
Solution found at dawn","Code flows like water
Debugging through the night
Solution found at dawn","gpt-4","{}`

test('full evaluation workbench flow', async ({ page }) => {
  const DATASET_NAME = 'E2E Demo Dataset ' + Date.now()
  const pageErrors: string[] = []
  const consoleErrors: string[] = []

  page.on('pageerror', (err) => {
    pageErrors.push(err.message)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(`${msg.location().url} | ${msg.text()}`)
    }
  })
  page.on('dialog', (dialog) => {
    dialog.accept()
  })

  // ---- Step 1: root page ----
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /EvalForge/i })).toBeVisible()

  // ---- Step 2: nav to Datasets ----
  await page.getByRole('link', { name: 'Datasets' }).click()
  await page.waitForURL(/\/datasets\/?$/, { timeout: 60000 })
  await expect(page.getByRole('heading', { name: /Datasets/i })).toBeVisible()

  // ---- Step 3: create dataset ----
  await page.getByRole('link', { name: /create dataset/i }).click()
  await page.waitForURL(/\/datasets\/new\/?$/, { timeout: 60000 })
  await expect(page.getByLabel(/name/i)).toBeVisible({ timeout: 30000 })
  await page.getByLabel(/name/i).fill(DATASET_NAME)
  await page.getByLabel(/description/i).fill('E2E test')
  await page.getByLabel(/category/i).fill('general')
  await page.getByRole('button', { name: /create dataset/i }).click()
  await page.waitForURL(/\/datasets\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/, { timeout: 60000 })
  await expect(page.getByText(new RegExp(DATASET_NAME))).toBeVisible()

  // ---- Step 4: import samples ----
  await page.getByRole('button', { name: /import samples/i }).click()
  await page.getByRole('radio', { name: 'CSV' }).check()
  await page.getByPlaceholder(/csv content here/i).fill(CSV_CONTENT)
  await page.getByRole('button', { name: /^import$/i }).click()
  await expect(page.getByText(/\d+ imported of \d+ row\(s\)\./)).toBeVisible({ timeout: 15000 })
  const importText = await page.getByText(/\d+ imported of \d+ row\(s\)\./).textContent()
  const importedMatch = importText?.match(/(\d+) imported of (\d+) row/)
  expect(importedMatch).not.toBeNull()
  if (importedMatch) {
    expect(Number(importedMatch[1])).toBeGreaterThan(0)
  }
  await page.getByRole('button', { name: /cancel/i }).click()
  await expect(page.getByRole('dialog')).toBeHidden()

  // ---- Step 5: create evaluation (5-step flow) ----
  await page.getByRole('link', { name: 'Evaluations' }).click()
  await page.waitForURL(/\/evaluations\/?$/, { timeout: 60000 })
  await page.getByRole('link', { name: /create evaluation/i }).click()
  await page.waitForURL(/\/evaluations\/new\/?$/, { timeout: 60000 })
  await expect(page.getByRole('heading', { name: /new evaluation/i })).toBeVisible()

  // Step 1: select dataset
  await page.getByLabel(new RegExp(DATASET_NAME, 'i')).click({ force: true })
  await page.getByRole('button', { name: /next: metrics/i }).click()

  // Step 2: select metrics exactMatch + tokenF1
  await expect(page.getByRole('heading', { name: /select metrics/i })).toBeVisible()
  await page.getByRole('button', { name: /exact match/i }).click()
  await page.getByRole('button', { name: /token f1/i }).click()
  await page.getByRole('button', { name: /next: weights/i }).click()

  // Step 3: weights 0.5 / 0.5, overall threshold 0.7
  await expect(page.getByRole('heading', { name: /configure metric weights/i })).toBeVisible()
  await page.locator('input[type="number"]').first().fill('0.5')
  await page.locator('input[type="number"]').nth(1).fill('0.5')
  await page.locator('input[type="number"]').nth(2).fill('0.7')
  await page.getByRole('button', { name: /next: review/i }).click()

  // Step 4: review
  await expect(page.getByRole('heading', { name: /review configuration/i })).toBeVisible()
  await expect(page.getByText(new RegExp(DATASET_NAME))).toBeVisible()
  await expect(page.getByText('Exact Match').first()).toBeVisible()
  await expect(page.getByText('Token F1').first()).toBeVisible()
  await page.getByRole('button', { name: /execute evaluation/i }).click()

  // Step 5: execute
  await expect(page.getByRole('heading', { name: /execute evaluation/i })).toBeVisible()
  await page.getByRole('button', { name: /execute evaluation/i }).click()
  await page.waitForURL(/\/evaluations\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/, { timeout: 60000 })
  await expect(page.getByText(/completed/i).first()).toBeVisible({ timeout: 30000 })
  const runId = page.url().match(/\/evaluations\/([^?/#]+)/)?.[1]
  expect(runId).toBeDefined()

  // ---- Step 6: run detail - aggregate metrics, results table, filter failed ----
  await expect(page.getByText('Mean Score').first()).toBeVisible()
  await expect(page.getByText('Pass Rate').first()).toBeVisible()
  await expect(page.getByRole('table').last()).toBeVisible()
  await expect(page.getByRole('row', { name: /sample-1/i })).toBeVisible({ timeout: 15000 })
  await page.getByRole('checkbox', { name: /filter failed/i }).click()

  // ---- Step 7: export report download ----
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('link', { name: /export report/i }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.json$/)

  // ---- Step 8: second evaluation (reuse), then compare both runs ----
  await page.goto('/evaluations/new')
  await page.waitForURL(/\/evaluations\/new\/?$/, { timeout: 60000 })
  await expect(page.getByRole('heading', { name: /new evaluation/i })).toBeVisible()

  await page.getByLabel(new RegExp(DATASET_NAME, 'i')).click({ force: true })
  await page.getByRole('button', { name: /next: metrics/i }).click()
  await page.getByRole('button', { name: /exact match/i }).click()
  await page.getByRole('button', { name: /token f1/i }).click()
  await page.getByRole('button', { name: /next: weights/i }).click()
  await page.getByRole('button', { name: /next: review/i }).click()
  await page.getByRole('button', { name: /execute evaluation/i }).click()
  await expect(page.getByRole('heading', { name: /execute evaluation/i })).toBeVisible()
  await page.getByRole('button', { name: /execute evaluation/i }).click()
  await page.waitForURL(/\/evaluations\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/, { timeout: 60000 })
  await expect(page.getByText(/completed/i).first()).toBeVisible({ timeout: 30000 })
  const secondRunId = page.url().match(/\/evaluations\/([^?/#]+)/)?.[1]
  expect(secondRunId).toBeDefined()
  expect(secondRunId).not.toBe(runId)

  await page.getByRole('link', { name: 'Compare' }).click()
  await page.waitForURL(/\/compare\/?$/, { timeout: 60000 })
  await expect(page.getByRole('heading', { name: /compare runs/i })).toBeVisible()
  await expect(page.getByRole('checkbox').nth(1)).toBeVisible({ timeout: 15000 })
  await page.getByRole('checkbox').first().check()
  await page.getByRole('checkbox').nth(1).check()
  await page.getByRole('button', { name: /compare selected/i }).click()
  await expect(page.getByRole('heading', { name: /metric comparison/i })).toBeVisible()
  await expect(page.getByRole('heading', { name: /overall score by run/i })).toBeVisible()
  await expect(page.getByRole('table').last()).toBeVisible()

  console.log('PAGE ERRORS:', JSON.stringify(pageErrors, null, 2))
  console.log('CONSOLE ERRORS:', JSON.stringify(consoleErrors, null, 2))
})





