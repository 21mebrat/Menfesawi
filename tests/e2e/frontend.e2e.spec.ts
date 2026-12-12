import { expect, test } from '@playwright/test'
import { seedAdminWorkspace } from '../helpers/seedUser'

let fixtures: Awaited<ReturnType<typeof seedAdminWorkspace>>
test.beforeAll(async () => {
  fixtures = await seedAdminWorkspace()
})
test.afterAll(async () => {
  await fixtures?.cleanup()
})

let errors: string[]
test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

test('public header, footer and preferences work across routes and reloads', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1200, height: 850 })
  await page.goto('/')
  const header = page.getByRole('banner')
  const footer = page.getByRole('contentinfo')
  await expect(header.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(header.getByRole('link', { name: 'Today', exact: true })).toHaveAttribute(
    'href',
    '/today',
  )
  await expect(header.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  await expect(footer.getByRole('link', { name: /Telegram/ })).toHaveAttribute(
    'href',
    '/community/telegram',
  )
  await expect(footer.getByRole('link', { name: /Facebook/ })).toHaveCount(0)
  await header.screenshot({ path: info.outputPath('desktop-header-light.png') })
  await footer.screenshot({ path: info.outputPath('desktop-footer-light.png') })
  await header.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.locator('html')).toHaveClass('dark')
  await header.getByRole('combobox', { name: 'Language' }).selectOption('am')
  await expect(page.locator('html')).toHaveAttribute('lang', 'am')
  await page.reload()
  await expect(page.locator('html')).toHaveClass('dark')
  await expect(header.getByRole('link', { name: 'ቤተ መጻሕፍት' })).toBeVisible()
  await header.getByRole('link', { name: 'ይግቡ' }).click()
  await expect(page.getByLabel('የይለፍ ቃል', { exact: true })).toBeVisible()
  await expect(footer.getByText('በዓላማ የተዘጋጀ።')).toBeVisible()
  await page.setViewportSize({ width: 960, height: 780 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('authenticated header and search use the public published catalogue', async ({
  page,
}, info) => {
  const login = await page.request.post('/api/users/login', {
    data: { email: fixtures.editor.email, password: fixtures.editor.password },
  })
  expect(login.ok()).toBe(true)
  await page.goto('/')
  const header = page.getByRole('banner')
  await expect(header.getByRole('link', { name: 'My Space' })).toHaveAttribute('href', '/account')
  await header.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.locator('html')).toHaveClass('dark')
  await header.screenshot({ path: info.outputPath('desktop-header-member-dark.png') })
  await page
    .getByRole('contentinfo')
    .screenshot({ path: info.outputPath('desktop-footer-dark.png') })
  await header.getByRole('button', { name: 'Search Menfesawi' }).click()
  const dialog = page.getByRole('dialog', { name: 'Search Menfesawi' })
  const search = dialog.getByRole('searchbox')
  await expect(search).toBeFocused()
  await search.fill('Workspace test')
  const match = dialog.getByRole('link', { name: /^Workspace test publication/ })
  await expect(match).toBeVisible()
  await expect(dialog.getByText('Workspace test book')).toHaveCount(0)
  await match.click()
  await expect(page.locator('main h1')).toHaveText('Workspace test publication')
  await expect(dialog).toBeHidden()
  await header.getByRole('button', { name: 'Search Menfesawi' }).click()
  await search.fill('Workspace test')
  await search.press('Enter')
  await expect(page.getByRole('heading', { name: 'Search results' })).toBeVisible()
  await expect(page.locator('main')).toContainText('Workspace test publication')
  await expect(page.locator('main')).not.toContainText('Workspace test book')
  await header.getByRole('link', { name: 'Library' }).click()
  await expect(header.getByRole('link', { name: 'Library' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByRole('heading', { name: 'Book library' })).toBeVisible()
})

test('mobile bottom navigation, preferences, search and footer groups remain accessible', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  const header = page.getByRole('banner')
  await expect(header.getByRole('button', { name: 'Open navigation' })).toHaveCount(0)
  const tabs = page.getByRole('navigation', { name: 'Quick navigation' })
  await expect(tabs.getByRole('link', { name: 'Login', exact: true })).toHaveAttribute(
    'href',
    '/login?redirect=/account',
  )
  await expect(tabs.getByRole('link', { name: 'My Space' })).toHaveCount(0)
  const home = tabs.getByRole('link', { name: 'Home', exact: true })
  const today = tabs.getByRole('link', { name: 'Today', exact: true })
  await expect(home).toHaveAttribute('aria-current', 'page')
  await today.click()
  await expect(page).toHaveURL(/\/today$/)
  await expect(today).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'Today’s commemorations' })).toBeVisible()
  await home.click()
  await expect(home).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('contentinfo').getByRole('combobox')).toHaveCount(0)
  await expect(page.getByRole('contentinfo').getByRole('button', { name: /theme/i })).toHaveCount(0)
  const trigger = tabs.getByRole('button', { name: 'More', exact: true })
  await trigger.click()
  const menu = page.getByRole('dialog', { name: 'More', exact: true })
  await expect(menu).toBeVisible()
  await menu.screenshot({ path: info.outputPath('mobile-more.png') })
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await trigger.click()
  await menu.getByRole('link', { name: 'Teachings' }).click()
  await expect(menu).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Teachings' })).toBeVisible()
  await header.getByRole('button', { name: 'Search Menfesawi' }).click()
  await expect(page.getByRole('dialog').getByRole('searchbox')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(header.getByRole('button', { name: 'Search Menfesawi' })).toBeFocused()
  const footer = page.getByRole('contentinfo')
  await footer.locator('summary').filter({ hasText: 'Read & Pray' }).click()
  await expect(footer.getByRole('link', { name: 'Synaxarium' })).toBeVisible()
  await trigger.click()
  await menu.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.locator('html')).toHaveClass('dark')
  await page.keyboard.press('Escape')
  await header.screenshot({ path: info.outputPath('mobile-header-dark.png') })
  await page.setViewportSize({ width: 320, height: 620 })
  await trigger.click()
  await menu.getByRole('combobox').selectOption('am')
  await expect(page.locator('html')).toHaveAttribute('lang', 'am')
  await expect(page.getByRole('dialog', { name: 'ተጨማሪ' })).toBeVisible()
  await page.keyboard.press('Escape')
  const amTabs = page.getByRole('navigation', { name: 'ፈጣን ማውጫ' })
  await expect(amTabs.getByRole('button', { name: 'ተጨማሪ' })).toBeFocused()
  await expect(amTabs.getByRole('link')).toHaveCount(5)
  await expect(amTabs.getByRole('link', { name: 'መነሻ' })).toHaveAttribute('href', '/')
  await expect(amTabs.getByRole('link', { name: 'ይግቡ' })).toBeVisible()
  await header.getByRole('button', { name: 'በመንፈሳዊ ውስጥ ፈልግ' }).click()
  const search = page.getByRole('dialog', { name: 'በመንፈሳዊ ውስጥ ፈልግ' })
  await expect(search.getByRole('searchbox')).toBeFocused()
  await expect(search.getByRole('link', { name: 'ቤተ መጻሕፍት' })).toBeVisible()
  expect(
    await search.evaluate(
      (el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth,
    ),
  ).toBe(true)
  await search.screenshot({ path: info.outputPath('mobile-search-am-dark.png') })
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('homepage offers published books, today’s assignments, registration and private resume', async ({
  page,
}, info) => {
  // seedAdminWorkspace has already required an explicit local *_test database.
  const { getPayload } = await import('payload')
  const { default: config } = await import('../../src/payload.config')
  const payload = await getPayload({ config })
  const { randomUUID } = await import('node:crypto')
  const { id: file } = await payload.create({
    collection: 'files',
    data: {
      originalFilename: 'homepage-fixture.pdf',
      mimeType: 'application/pdf',
      ingestionStatus: 'ready',
      isAvailable: true,
      telegram: { fileId: 'test_file', messageId: 1 },
    },
  })
  const books: string[] = []
  let set: string | undefined
  try {
    for (let i = 1; i <= 3; i++) {
      const book = await payload.create({
        collection: 'books',
        data: {
          title: 'Library fixture ' + i,
          slug: randomUUID(),
          file,
          language: ['en'],
          authors: [{ name: 'Test author' }],
          _status: 'published',
        },
      })
      books.push(book.id)
    }
    const date = new Intl.DateTimeFormat('en-u-ca-ethiopic-nu-latn', {
      timeZone: 'Africa/Addis_Ababa',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(new Date())
    const month = date.find((p) => p.type === 'month')!.value
    const months = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'] as const
    const assignment = await payload.create({
      collection: 'daily-readings',
      data: {
        title: 'Reading assigned today',
        slug: randomUUID(),
        dateMode: 'recurring',
        order: 0,
        ethiopianMonth: months[Number(month) - 1],
        ethiopianDay: Number(date.find((p) => p.type === 'day')!.value),
        readings: [{ label: 'First reading', section: fixtures.section }],
        _status: 'published',
      },
    })
    set = assignment.id
    await page.setViewportSize({ width: 1200, height: 1000 })
    await page.goto('/')
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('A moment for your soul.')
    await expect(main.locator('.home-book')).toHaveCount(3)
    await expect(main).not.toContainText('Workspace test book')
    await main.screenshot({ path: info.outputPath('home-guest-desktop.png') })
    await main.locator('.home-book').first().click()
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Library fixture 3')
    await page.goto('/')
    await main.getByRole('link', { name: 'Read today' }).click()
    await expect(main.getByRole('heading', { name: 'Reading assigned today' })).toBeVisible()
    await page.goto('/')
    await main.getByRole('link', { name: 'Create your account' }).click()
    await expect(page.getByLabel('Confirm password', { exact: true })).toBeVisible()
    const login = await page.request.post('/api/users/login', {
      data: { email: fixtures.editor.email, password: fixtures.editor.password },
    })
    expect(login.ok()).toBe(true)
    await page.goto('/')
    await expect(main).toContainText('Choose a reading to begin')
    const save = await page.request.put('/api/reading-progress/mine/' + fixtures.publication, {
      data: { expectedRevision: 0, section: fixtures.section },
    })
    expect(save.ok()).toBe(true)
    await page.reload()
    await expect(main.locator('.home-return-card')).toContainText('Workspace test section')
    await main.getByRole('link', { name: 'Continue reading' }).click()
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Workspace test section')
    await page.goto('/')
    await page.setViewportSize({ width: 390, height: 844 })
    const memberTabs = page.getByRole('navigation', { name: 'Quick navigation' })
    await expect(memberTabs.getByRole('link', { name: 'My Space' })).toHaveAttribute(
      'href',
      '/account',
    )
    await expect(memberTabs.getByRole('link', { name: 'Login' })).toHaveCount(0)
    await expect(main.locator('.home-book:visible')).toHaveCount(1)
    await expect(main.locator('.home-tile:visible')).toHaveCount(2)
    await expect(main.getByRole('link', { name: 'Create your account' })).toHaveCount(0)
    await page.screenshot({ path: info.outputPath('home-member-mobile.png') })
    await memberTabs.getByRole('button', { name: 'More' }).click()
    const preferences = page.getByRole('dialog')
    await preferences.getByRole('combobox').selectOption('am')
    await preferences.getByRole('button', { name: 'ወደ ጨለማ ገጽታ ቀይር' }).click()
    await page.keyboard.press('Escape')
    await expect(page.locator('html')).toHaveClass('dark')
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(/ለነፍስዎ/)
    await page.setViewportSize({ width: 320, height: 720 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  } finally {
    if (set) await payload.delete({ collection: 'daily-readings', id: set })
    for (const id of books) await payload.delete({ collection: 'books', id })
    await payload.delete({ collection: 'files', id: file })
  }
})

test('scripture search opens the exact chapter and verse using names, numbers and passage text', async ({
  page,
}) => {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../../src/payload.config')
  const { getBibleExamplePublicationData } = await import('../../src/lib/server/reading/examples')
  const { randomUUID } = await import('node:crypto')
  const payload = await getPayload({ config })
  const pub = await payload.create({
    collection: 'publications',
    data: { ...getBibleExamplePublicationData(), title: 'Reference fixture', slug: randomUUID() },
  })
  const sections: string[] = [],
    passages: string[] = []
  try {
    for (const name of ['John', '1 John']) {
      const book = await payload.create({
        collection: 'publication-sections',
        data: {
          publication: pub.id,
          typeKey: 'book',
          title: name,
          slug: name.toLowerCase().replace(' ', '-'),
          order: sections.length,
          _status: 'published',
        },
      })
      sections.push(book.id)
      const chapter = await payload.create({
        collection: 'publication-sections',
        data: {
          publication: pub.id,
          parent: book.id,
          typeKey: 'chapter',
          number: 3,
          title: 'Chapter 3',
          slug: 'chapter-3',
          order: 0,
          _status: 'published',
        },
      })
      sections.push(chapter.id)
      const passage = await payload.create({
        collection: 'passages',
        data: {
          section: chapter.id,
          number: 16,
          order: 0,
          text: { english: 'Reference fixture passage', geez: 'ምሳሌ' },
          _status: 'published',
        },
      })
      passages.push(passage.id)
    }
    await page.goto('/login')
    const button = page.getByRole('button', { name: 'Search Menfesawi' })
    const dialog = page.getByRole('dialog')
    await button.click()
    await dialog.getByRole('searchbox').fill('john ፫፥፲፮')
    const link = dialog.getByRole('link', { name: /Reference fixture.*John.*Chapter 3:16/ })
    await expect(link).toHaveCount(1)
    await link.click()
    await expect(page).toHaveURL(
      (url) => url.pathname === '/read/' + sections[1] && url.hash === '#p-' + passages[0],
    )
    await expect(page.locator('p[aria-current=location]')).toContainText(
      'Reference fixture passage',
    )
    await expect(page.locator('#p-' + passages[0])).toBeFocused()
    await button.click()
    await dialog.getByRole('searchbox').fill('John 3')
    await dialog.getByRole('link', { name: /Chapter 3.*Reference fixture.*John/ }).click()
    await expect(page).toHaveURL((url) => url.pathname === '/read/' + sections[1] && !url.hash)
    await button.click()
    await dialog.getByRole('searchbox').fill('3:16')
    await expect(dialog.getByRole('link', { name: /Chapter 3:16/ })).toHaveCount(2)
    await dialog.getByRole('searchbox').fill('ምሳሌ')
    await dialog.getByRole('searchbox').press('Enter')
    const hit = page
      .locator('main')
      .getByRole('link', { name: 'Reference fixture · John · Chapter 3:16', exact: true })
    await hit.click()
    await expect(page.locator('p[aria-current=location]')).toContainText('ምሳሌ')
    await payload.update({
      collection: 'publication-sections',
      id: sections[0],
      data: { _status: 'draft' },
    })
    const response = await page.request.get('/api/public-search?q=3%3A16')
    expect(response.ok()).toBe(true)
    const data = await response.json()
    expect(data.rows.map((row: { id: string }) => row.id)).toEqual([passages[1]])
  } finally {
    for (const id of passages.reverse()) await payload.delete({ collection: 'passages', id })
    for (const id of sections.reverse())
      await payload.delete({ collection: 'publication-sections', id })
    await payload.delete({ collection: 'publications', id: pub.id })
  }
})
