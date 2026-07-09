import * as vscode from 'vscode'

export interface TypingConfig {
  minDelay: number
  maxDelay: number
  mistakeChance: number
  typoChance: number
  pauseChance: number
  pauseDuration: number
  thinkPauseChance: number
}

export type TypingStatus = 'idle' | 'running' | 'paused' | 'done' | 'stopped'

/**
 * Humanized character-by-character typing into a VS Code TextEditor.
 * Position is tracked as a mutable field so inserts/backspaces stay in sync.
 */
export class TypingEngine {
  private isActive = false
  private isPaused = false
  private speed = 5
  private editor: vscode.TextEditor | null = null
  private pos: vscode.Position = new vscode.Position(0, 0)
  private config: TypingConfig = {
    minDelay: 30,
    maxDelay: 250,
    mistakeChance: 0.04,
    typoChance: 0.08,
    pauseChance: 0.12,
    pauseDuration: 1800,
    thinkPauseChance: 0.18,
  }

  onChar: ((ch: string) => void) | null = null
  onStatus: ((status: TypingStatus, progress?: number) => void) | null = null
  onDone: (() => void) | null = null

  constructor(private code: string, speed: number) {
    this.setSpeed(speed)
  }

  setSpeed(speed: number) {
    this.speed = Math.max(1, Math.min(10, speed))
    // 1 = very slow, 10 = turbo
    this.config.minDelay = Math.max(6, 70 - this.speed * 6)
    this.config.maxDelay = Math.max(28, 420 - this.speed * 35)
    this.config.mistakeChance = Math.max(0.004, 0.07 - this.speed * 0.0055)
    this.config.typoChance = Math.max(0.008, 0.13 - this.speed * 0.01)
    this.config.pauseChance = Math.max(0.04, 0.18 - this.speed * 0.012)
    this.config.thinkPauseChance = Math.max(0.05, 0.22 - this.speed * 0.015)
  }

  setHumanize(options: Partial<Pick<TypingConfig, 'mistakeChance' | 'typoChance' | 'pauseChance'>>) {
    Object.assign(this.config, options)
  }

  pause() {
    if (!this.isActive) return
    this.isPaused = true
    this.onStatus?.('paused')
  }

  resume() {
    if (!this.isActive) return
    this.isPaused = false
    this.onStatus?.('running')
  }

  stop() {
    this.isActive = false
    this.isPaused = false
    this.onStatus?.('stopped')
  }

  get active() {
    return this.isActive
  }

  get paused() {
    return this.isPaused
  }

  async start(targetEditor?: vscode.TextEditor) {
    this.isActive = true
    this.isPaused = false
    this.onStatus?.('running', 0)

    this.editor = targetEditor ?? vscode.window.activeTextEditor ?? null
    if (!this.editor) {
      vscode.window.showErrorMessage('Cods: open a file in the editor first')
      this.finish('stopped')
      return
    }

    // Prefer end of selection (or cursor) so existing content is not wiped
    this.pos = this.editor.selection.active
    await this.revealCursor()

    const total = Math.max(1, this.code.length)
    let written = 0
    const lines = this.code.split('\n')

    for (let li = 0; li < lines.length && this.isActive; li++) {
      const rawLine = lines[li]
      // Keep original indentation so multi-language syntax structure is preserved
      const indent = rawLine.match(/^(\s*)/)?.[1] ?? ''
      const content = rawLine.slice(indent.length)

      if (indent) {
        await this.waitIfPaused()
        if (!this.isActive) break
        await this.insert(indent)
        for (const ch of indent) {
          this.onChar?.(ch)
          written++
        }
        this.onStatus?.('running', written / total)
      }

      let ci = 0
      while (ci < content.length && this.isActive) {
        await this.waitIfPaused()
        if (!this.isActive) break

        const ch = content[ci]

        // Thinking pause before blocks / after keywords
        if (this.shouldThinkPause(ch, content, ci)) {
          await this.sleep(280 + Math.random() * 900)
        }

        // Occasional mid-line stare
        if (Math.random() < this.config.thinkPauseChance * 0.15) {
          await this.sleep(200 + Math.random() * 600)
        }

        // Mistake: wrong key then backspace
        if (Math.random() < this.config.mistakeChance && /[a-zA-Z0-9]/.test(ch) && ci < content.length - 1) {
          const wrong = this.nearbyChar(ch)
          await this.insert(wrong)
          this.onChar?.(wrong)
          await this.sleep(90 + Math.random() * 180)
          await this.backspace()
          this.onChar?.('\b')
          await this.sleep(40 + Math.random() * 90)
        }

        // Extra adjacent key then fix
        if (Math.random() < this.config.typoChance && /[a-zA-Z]/.test(ch) && ci < content.length - 1) {
          await this.insert(ch)
          this.onChar?.(ch)
          written++
          const extra = this.nearbyChar(ch)
          await this.insert(extra)
          this.onChar?.(extra)
          await this.sleep(80 + Math.random() * 160)
          await this.backspace()
          this.onChar?.('\b')
          await this.sleep(35 + Math.random() * 70)
          ci++
          this.onStatus?.('running', written / total)
          continue
        }

        await this.insert(ch)
        this.onChar?.(ch)
        written++

        // Micro-pause after punctuation
        if ('.,;:)]}!?'.includes(ch) && Math.random() < 0.35) {
          await this.sleep(50 + Math.random() * 160)
        }

        // Burst variance
        if (Math.random() < 0.08) {
          await this.sleep(this.getDelay() * 0.3)
        }

        ci++
        if (written % 8 === 0) {
          this.onStatus?.('running', Math.min(0.99, written / total))
        }
      }

      if (li < lines.length - 1 && this.isActive) {
        await this.waitIfPaused()
        if (!this.isActive) break
        await this.insert('\n')
        this.onChar?.('\n')
        written++

        // Random line-level thinking pause
        if (Math.random() < this.config.pauseChance) {
          await this.sleep(this.config.pauseDuration * (0.45 + Math.random() * 0.9))
        } else if (Math.random() < 0.25) {
          await this.sleep(120 + Math.random() * 400)
        }
      }
    }

    this.finish(this.isActive ? 'done' : 'stopped')
  }

  private finish(status: TypingStatus) {
    this.isActive = false
    this.isPaused = false
    this.onStatus?.(status, status === 'done' ? 1 : undefined)
    this.onDone?.()
  }

  private async waitIfPaused() {
    while (this.isPaused && this.isActive) {
      await this.sleep(80)
    }
  }

  private shouldThinkPause(ch: string, line: string, ci: number): boolean {
    if ('{(['.includes(ch) && Math.random() < 0.28) return true
    if (ci > 0 && /\s/.test(line[ci - 1]) && /[a-zA-Z]/.test(ch) && Math.random() < 0.12) return true
    return false
  }

  private async insert(text: string) {
    const editor = this.editor
    if (!editor || !this.isActive) return

    // Re-resolve editor if user switched tabs but we still hold the doc
    const doc = editor.document
    if (doc.isClosed) {
      this.stop()
      return
    }

    const ok = await editor.edit(
      (eb) => {
        eb.insert(this.pos, text)
      },
      { undoStopBefore: false, undoStopAfter: false }
    )

    if (!ok) {
      // Soft retry once
      await this.sleep(30)
      await editor.edit((eb) => eb.insert(this.pos, text), {
        undoStopBefore: false,
        undoStopAfter: false,
      })
    }

    if (text === '\n') {
      this.pos = new vscode.Position(this.pos.line + 1, 0)
    } else {
      this.pos = this.pos.translate(0, text.length)
    }

    editor.selection = new vscode.Selection(this.pos, this.pos)
    await this.revealCursor()
    await this.sleep(this.getDelay())
  }

  private async backspace() {
    const editor = this.editor
    if (!editor || !this.isActive) return
    if (this.pos.character === 0 && this.pos.line === 0) return

    let start: vscode.Position
    if (this.pos.character > 0) {
      start = this.pos.translate(0, -1)
    } else {
      const prevLine = this.pos.line - 1
      const prevLen = editor.document.lineAt(prevLine).text.length
      start = new vscode.Position(prevLine, prevLen)
    }

    await editor.edit(
      (eb) => {
        eb.delete(new vscode.Range(start, this.pos))
      },
      { undoStopBefore: false, undoStopAfter: false }
    )
    this.pos = start
    editor.selection = new vscode.Selection(this.pos, this.pos)
  }

  private async revealCursor() {
    if (!this.editor) return
    this.editor.revealRange(
      new vscode.Range(this.pos, this.pos),
      vscode.TextEditorRevealType.InCenterIfOutsideViewport
    )
  }

  private getDelay() {
    // Human cadence: mostly mid-range with occasional spikes
    const base = this.config.minDelay + Math.random() * (this.config.maxDelay - this.config.minDelay)
    if (Math.random() < 0.06) return base * (1.8 + Math.random())
    if (Math.random() < 0.12) return base * 0.55
    return base
  }

  private nearbyChar(original: string): string {
    const map: Record<string, string> = {
      a: 's', b: 'v', c: 'x', d: 's', e: 'w', f: 'g', g: 'h', h: 'j',
      i: 'o', j: 'k', k: 'l', l: 'k', m: 'n', n: 'm', o: 'p', p: 'o',
      q: 'w', r: 't', s: 'd', t: 'y', u: 'i', v: 'b', w: 'e', x: 'c',
      y: 'u', z: 'x',
      '1': '2', '2': '3', '3': '4', '4': '5', '5': '6',
      '6': '7', '7': '8', '8': '9', '9': '0', '0': '9',
    }
    const lower = original.toLowerCase()
    const r = map[lower]
    if (!r) return original
    return original === lower ? r : r.toUpperCase()
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms))
  }
}
