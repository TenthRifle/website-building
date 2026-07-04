const puppeteer = require('puppeteer')
const fs = require('fs')

const SCROLL_PX = 2400   // lands in the "About" section with canvas fully open
const OUT = "c:\\Users\\Sa'adAlly\\OneDrive - Centennial Schools\\Documents\\Sa'ad - Personal\\Agentic Workflows\\3D Animated Websites\\comparison.png"

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'

async function run() {
  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: fs.existsSync(EDGE) ? EDGE : undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  try {
    // ── 1. Old site ─────────────────────────────────────────────────────────
    console.log('[1/3] Capturing old site...')
    const p1 = await browser.newPage()
    await p1.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
    await p1.goto('https://www.bealignedchiro.co.za/', { waitUntil: 'networkidle2', timeout: 30000 })
    await new Promise(r => setTimeout(r, 1800))
    const oldBuf = await p1.screenshot()
    await p1.close()
    console.log('    done.')

    // ── 2. New site — scroll into animation section ──────────────────────────
    console.log('[2/3] Loading new site (waiting for frames)...')
    const p2 = await browser.newPage()
    await p2.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
    await p2.goto('http://localhost:3131', { waitUntil: 'networkidle2', timeout: 60000 })

    // Wait until loader is gone (all 192 frames preloaded)
    await p2.waitForFunction(
      () => document.getElementById('loader')?.style.display === 'none',
      { timeout: 120000 }
    )
    console.log('    frames ready, scrolling...')

    // Scroll to position and force GSAP ScrollTrigger to recalculate
    await p2.evaluate(y => window.scrollTo(0, y), SCROLL_PX)
    await new Promise(r => setTimeout(r, 500))
    await p2.evaluate(() => { if (window.ScrollTrigger) window.ScrollTrigger.update() })
    await new Promise(r => setTimeout(r, 1400))   // let rAF draw the canvas frame

    const newBuf = await p2.screenshot()
    await p2.close()
    console.log('    done.')

    // ── 3. Composite ────────────────────────────────────────────────────────
    console.log('[3/3] Building composite...')
    const oldB64 = oldBuf.toString('base64')
    const newB64 = newBuf.toString('base64')

    const html = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body {
    background: #080808;
    width: 2900px; height: 940px;
    display: flex; flex-direction: column;
    font-family: -apple-system, 'Inter', sans-serif;
  }
  .top-bar {
    height: 20px;
    background: #131313;
    border-bottom: 1px solid #222;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 9px;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: #444;
    flex-shrink: 0;
  }
  .panels { display: flex; flex: 1; }
  .panel { position: relative; flex: 1; overflow: hidden; }
  .chrome-bar {
    height: 28px;
    background: #1c1c1c;
    display: flex; align-items: center;
    padding: 0 14px; gap: 6px;
    border-bottom: 1px solid #2a2a2a;
  }
  .dot { width: 9px; height: 9px; border-radius: 50%; }
  .r { background:#ff5f57; } .y { background:#febc2e; } .g { background:#28c840; }
  .url-pill {
    flex:1; text-align:center;
    font-size:9px; color:#555; letter-spacing:0.06em;
    background:#111; border-radius:3px;
    padding:3px 10px; max-width:320px; margin:0 auto;
    overflow:hidden; white-space:nowrap; text-overflow:ellipsis;
  }
  .panel img { width:100%; height:872px; object-fit:cover; object-position:top; display:block; }
  .badge {
    position:absolute; bottom:0; left:0; right:0;
    height:32px; display:flex; align-items:center; justify-content:center;
    font-size:9px; font-weight:600; letter-spacing:0.22em; text-transform:uppercase;
  }
  .b-before { background:rgba(0,0,0,0.7); color:#555; }
  .b-after  { background:rgba(0,201,167,0.14); color:#00c9a7; border-top:1px solid rgba(0,201,167,0.28); }
  .divider  { width:3px; background:#080808; flex-shrink:0; }
</style>
</head>
<body>
  <div class="top-bar">Be Aligned Chiro &nbsp;·&nbsp; Before vs After</div>
  <div class="panels">
    <div class="panel">
      <div class="chrome-bar">
        <span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
        <div class="url-pill">bealignedchiro.co.za</div>
      </div>
      <img src="data:image/png;base64,${oldB64}" />
      <div class="badge b-before">Before</div>
    </div>
    <div class="divider"></div>
    <div class="panel">
      <div class="chrome-bar">
        <span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
        <div class="url-pill">New Site — Scroll Animation Section</div>
      </div>
      <img src="data:image/png;base64,${newB64}" />
      <div class="badge b-after">After</div>
    </div>
  </div>
</body>
</html>`

    const cp = await browser.newPage()
    await cp.setViewport({ width: 2900, height: 940, deviceScaleFactor: 1 })
    await cp.setContent(html, { waitUntil: 'domcontentloaded' })
    await new Promise(r => setTimeout(r, 600))
    await cp.screenshot({ path: OUT, fullPage: false })
    console.log('Saved to:', OUT)

  } finally {
    await browser.close()
  }
}

run().catch(e => { console.error(e.message); process.exit(1) })
