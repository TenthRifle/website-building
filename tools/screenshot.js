/**
 * screenshot.js — Take screenshots of any URL with Puppeteer
 *
 * Usage:
 *   node tools/screenshot.js <url> [output-filename] [--full] [--mobile]
 *
 * Examples:
 *   node tools/screenshot.js http://localhost:3000
 *   node tools/screenshot.js http://localhost:3000 hero.png
 *   node tools/screenshot.js http://localhost:3000 full-page.png --full
 *   node tools/screenshot.js https://example.com example-mobile.png --mobile
 *
 * Output goes to .tmp/screenshots/
 */

const puppeteer = require('puppeteer')
const path = require('path')
const fs = require('fs')

async function screenshot() {
  const args = process.argv.slice(2)

  if (args.length === 0) {
    console.error('Usage: node tools/screenshot.js <url> [filename] [--full] [--mobile]')
    process.exit(1)
  }

  const url = args[0]
  const isFull = args.includes('--full')
  const isMobile = args.includes('--mobile')

  // Determine output filename
  const flagArgs = args.filter(a => a.startsWith('--'))
  const positionalArgs = args.filter(a => !a.startsWith('--'))
  const rawFilename = positionalArgs[1] || null

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const suffix = isFull ? '-full' : isMobile ? '-mobile' : ''
  const filename = rawFilename || `screenshot-${timestamp}${suffix}.png`

  // Ensure output dir exists
  const outputDir = path.join(__dirname, '..', '.tmp', 'screenshots')
  fs.mkdirSync(outputDir, { recursive: true })
  const outputPath = path.join(outputDir, filename)

  // Use system Edge if Puppeteer's bundled Chrome isn't available
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'

  let executablePath
  try {
    const fs2 = require('fs')
    if (fs2.existsSync(chromePath)) executablePath = chromePath
    else if (fs2.existsSync(edgePath)) executablePath = edgePath
  } catch {}

  console.log(`\nLaunching browser${executablePath ? ` (${executablePath.split('\\').pop()})` : ''}...`)
  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  try {
    const page = await browser.newPage()

    if (isMobile) {
      await page.emulate(puppeteer.KnownDevices['iPhone 14'])
    } else {
      await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })
    }

    console.log(`Navigating to: ${url}`)
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 })

    // Force all scroll-reveal elements visible (for full-page screenshots)
    if (isFull) {
      await page.addStyleTag({
        content: '.reveal { opacity: 1 !important; transform: none !important; transition: none !important; }'
      })
    }

    // Scroll through page to trigger IntersectionObserver reveal animations
    await page.evaluate(async () => {
      await new Promise(resolve => {
        const distance = 400
        const delay = 80
        let scrolled = 0
        const scrollHeight = document.body.scrollHeight

        const timer = setInterval(() => {
          window.scrollBy(0, distance)
          scrolled += distance
          if (scrolled >= scrollHeight) {
            clearInterval(timer)
            window.scrollTo(0, 0)
            setTimeout(resolve, 600)
          }
        }, delay)
      })
    })

    // Let animations settle
    await new Promise(resolve => setTimeout(resolve, 1200))

    await page.screenshot({
      path: outputPath,
      fullPage: isFull,
    })

    console.log(`\nScreenshot saved to:\n  ${outputPath}`)
  } finally {
    await browser.close()
  }
}

screenshot().catch(err => {
  console.error('Screenshot failed:', err.message)
  process.exit(1)
})
