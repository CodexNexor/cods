import * as vscode from 'vscode'
import * as path from 'path'
import { TypingEngine } from './typingEngine'
import { getWorkspaceRoots, listDirectory, openFileInEditor } from './fileTree'
import { getWebviewHtml } from './webview'

let panel: vscode.WebviewPanel | undefined
let engine: TypingEngine | undefined
let targetEditor: vscode.TextEditor | undefined
/** When true, disposing the panel must not stop the typing engine */
let closingPanelForTyping = false
/** Last session so reopen / shortcut start can reuse */
let lastSession: {
  code: string
  speed: number
  path?: string
  mistakes: boolean
  pauses: boolean
} | undefined

export function activate(context: vscode.ExtensionContext) {
  const openCmd = vscode.commands.registerCommand('cods.open', () => {
    openPanel(context)
  })

  const togglePauseCmd = vscode.commands.registerCommand('cods.togglePause', () => {
    if (!engine?.active) {
      vscode.window.setStatusBarMessage('Cods: not typing', 1500)
      return
    }
    if (engine.paused) {
      engine.resume()
      vscode.window.setStatusBarMessage('Cods: resumed', 1200)
    } else {
      engine.pause()
      vscode.window.setStatusBarMessage('Cods: paused', 1200)
    }
  })

  const pauseCmd = vscode.commands.registerCommand('cods.pause', () => {
    if (!engine?.active) return
    engine.pause()
    vscode.window.setStatusBarMessage('Cods: paused', 1200)
  })

  const resumeCmd = vscode.commands.registerCommand('cods.resume', () => {
    if (!engine?.active) return
    engine.resume()
    vscode.window.setStatusBarMessage('Cods: resumed', 1200)
  })

  const stopCmd = vscode.commands.registerCommand('cods.stop', () => {
    if (!engine) {
      vscode.window.setStatusBarMessage('Cods: idle', 1200)
      return
    }
    engine.stop()
    engine = undefined
    vscode.window.setStatusBarMessage('Cods: stopped', 1500)
  })

  const startClipCmd = vscode.commands.registerCommand('cods.startFromClipboard', async () => {
    const editor = vscode.window.activeTextEditor
    if (!editor) {
      vscode.window.showErrorMessage('Cods: open a file first')
      return
    }
    const clip = await vscode.env.clipboard.readText()
    if (!clip.trim()) {
      vscode.window.showErrorMessage('Cods: clipboard is empty')
      return
    }
    targetEditor = editor
    // No panel — pure keyboard path
    hidePanel()
    await startTyping(clip, 5, editor.document.uri.fsPath, true, true)
  })

  context.subscriptions.push(openCmd, togglePauseCmd, pauseCmd, resumeCmd, stopCmd, startClipCmd)
}

export function deactivate() {
  engine?.stop()
  engine = undefined
  panel?.dispose()
  panel = undefined
}

function hidePanel() {
  if (!panel) return
  closingPanelForTyping = true
  panel.dispose()
  panel = undefined
  // flag cleared in onDidDispose; also clear here for safety
  setTimeout(() => {
    closingPanelForTyping = false
  }, 50)
}

function openPanel(context: vscode.ExtensionContext) {
  if (panel) {
    panel.reveal(vscode.ViewColumn.Beside)
    panel.webview.postMessage({ type: 'workspace', roots: getWorkspaceRoots() })
    return
  }

  panel = vscode.window.createWebviewPanel(
    'cods',
    'Cods',
    { viewColumn: vscode.ViewColumn.Beside, preserveFocus: false },
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')],
    }
  )

  // No custom icon — stays minimal in the tab strip
  panel.webview.html = getWebviewHtml(panel.webview)

  panel.webview.onDidReceiveMessage(async (msg) => {
    try {
      switch (msg.type) {
        case 'get-workspace':
          panel?.webview.postMessage({ type: 'workspace', roots: getWorkspaceRoots() })
          break

        case 'list-dir': {
          const files = await listDirectory(msg.path)
          panel?.webview.postMessage({ type: 'dir', path: msg.path, files })
          break
        }

        case 'open-file': {
          targetEditor = await openFileInEditor(msg.path)
          panel?.webview.postMessage({
            type: 'file-opened',
            name: path.basename(msg.path),
            path: msg.path,
          })
          panel?.reveal(vscode.ViewColumn.Beside, false)
          break
        }

        case 'start': {
          lastSession = {
            code: msg.code as string,
            speed: Number(msg.speed) || 5,
            path: msg.path as string | undefined,
            mistakes: msg.mistakes !== false,
            pauses: msg.pauses !== false,
          }
          // Close frontend immediately — keyboard controls only while typing
          hidePanel()
          await startTyping(
            lastSession.code,
            lastSession.speed,
            lastSession.path,
            lastSession.mistakes,
            lastSession.pauses
          )
          break
        }
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e)
      // Panel may already be gone
      if (panel) {
        panel.webview.postMessage({ type: 'error', message })
      } else {
        vscode.window.showErrorMessage(`Cods: ${message}`)
      }
    }
  })

  panel.onDidDispose(() => {
    panel = undefined
    // Only tear down typing if the user closed the panel themselves (not start-hide)
    if (!closingPanelForTyping) {
      // Setup closed — leave engine alone if already running from a previous start
    }
    closingPanelForTyping = false
  })

  setTimeout(() => {
    panel?.webview.postMessage({ type: 'workspace', roots: getWorkspaceRoots() })
  }, 100)
}

async function startTyping(
  code: string,
  speed: number,
  filePath: string | undefined,
  mistakes: boolean,
  pauses: boolean
) {
  engine?.stop()

  let editor = targetEditor
  if (filePath) {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(filePath))
    editor = await vscode.window.showTextDocument(doc, {
      viewColumn: vscode.ViewColumn.One,
      preview: false,
      preserveFocus: false,
    })
    targetEditor = editor
  } else {
    editor = vscode.window.activeTextEditor ?? targetEditor
  }

  if (!editor) {
    vscode.window.showErrorMessage('Cods: no target editor. Select a file first.')
    return
  }

  const end = editor.document.lineAt(editor.document.lineCount - 1).range.end
  editor.selection = new vscode.Selection(end, end)

  engine = new TypingEngine(code, speed)

  if (!mistakes) {
    engine.setHumanize({ mistakeChance: 0, typoChance: 0 })
  }
  if (!pauses) {
    engine.setHumanize({ pauseChance: 0 })
  }

  // Silent while typing — no status bar spinner / no panel
  engine.onStatus = () => {
    /* intentionally quiet */
  }
  engine.onDone = () => {
    engine = undefined
  }

  void engine.start(editor)
}
