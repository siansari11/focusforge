/**
 * `electron . --smoke --demo` renders every main view and the widget (closed
 * and open), writes PNG screenshots to ./smoke-output and exits non-zero if
 * any renderer threw. Used in CI and for README screenshots.
 */
import type { BrowserWindow } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { TimerService } from './timerService'

const ROUTES = ['/list/today', '/list/project/demo-5', '/board/today', '/timer', '/progress', '/report', '/sounds', '/achievements', '/settings', '/setup/welcome', '/setup/workday', '/setup/google', '/setup/chrome', '/setup/done']

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

function whenLoaded(win: BrowserWindow): Promise<void> {
  return win.webContents.isLoading() ? new Promise((r) => win.webContents.once('did-finish-load', () => r())) : Promise.resolve()
}

export async function runSmokeTest(opts: {
  main: BrowserWindow
  widget: BrowserWindow
  timer: TimerService
  focusTaskId: string | null
  outDir: string
}): Promise<void> {
  const { main, widget, timer, focusTaskId, outDir } = opts
  fs.mkdirSync(outDir, { recursive: true })
  const errors: string[] = []
  for (const w of [main, widget]) {
    w.webContents.on('console-message', (_e, level, message) => {
      if (level >= 3) errors.push(message)
    })
  }
  await Promise.all([whenLoaded(main), whenLoaded(widget)])
  main.setBounds({ width: 1280, height: 820 })
  main.showInactive()
  widget.showInactive()
  await wait(1200)

  // Start a timer on a task so the timer view & widget show live state.
  timer.command({ type: 'start', taskId: focusTaskId })

  for (const route of ROUTES) {
    await main.webContents.executeJavaScript(`location.hash = ${JSON.stringify('#' + route)}`)
    await wait(900)
    const img = await main.webContents.capturePage()
    fs.writeFileSync(path.join(outDir, `main${route.replace(/\//g, '_')}.png`), img.toPNG())
    if (route === '/setup/google') {
      // Also capture the expanded "Yes, sync" state of the wizard.
      await main.webContents.executeJavaScript(`document.querySelector('.choice')?.click()`)
      await wait(600)
      fs.writeFileSync(path.join(outDir, 'main_setup_google_yes.png'), (await main.webContents.capturePage()).toPNG())
    }
  }

  fs.writeFileSync(path.join(outDir, 'widget_collapsed.png'), (await widget.webContents.capturePage()).toPNG())
  await widget.webContents.executeJavaScript(`document.querySelector('[data-testid="widget-toggle"]')?.click()`)
  await wait(900)
  fs.writeFileSync(path.join(outDir, 'widget_open.png'), (await widget.webContents.capturePage()).toPNG())

  timer.command({ type: 'stop' })
  fs.writeFileSync(path.join(outDir, 'console-errors.txt'), errors.join('\n'))
  if (errors.length) {
    console.error(`[smoke] ${errors.length} renderer error(s):\n${errors.join('\n')}`)
    process.exitCode = 1
  } else {
    console.log(`[smoke] OK – screenshots in ${outDir}`)
  }
}
