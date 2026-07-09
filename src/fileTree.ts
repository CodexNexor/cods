import * as vscode from 'vscode'
import * as path from 'path'

export interface FileNode {
  name: string
  path: string
  isDirectory: boolean
  children?: FileNode[]
  ext?: string
}

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.svn',
  '.hg',
  'dist',
  'out',
  'build',
  '.next',
  '.nuxt',
  'coverage',
  '__pycache__',
  '.venv',
  'venv',
  'target',
  '.idea',
  '.vscode',
  '.turbo',
  '.cache',
  'vendor',
])

const CODE_EXTS = new Set([
  'js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'mts', 'cts',
  'py', 'pyw', 'pyi',
  'java', 'kt', 'kts', 'scala', 'groovy',
  'go', 'rs', 'rb', 'php', 'swift',
  'c', 'h', 'cpp', 'cc', 'cxx', 'hpp', 'hxx',
  'cs', 'fs', 'fsx', 'vb',
  'html', 'htm', 'css', 'scss', 'sass', 'less',
  'json', 'jsonc', 'yaml', 'yml', 'toml', 'xml', 'svg',
  'md', 'mdx', 'txt', 'rst',
  'sh', 'bash', 'zsh', 'fish', 'ps1', 'bat', 'cmd',
  'sql', 'graphql', 'gql',
  'dart', 'ex', 'exs', 'erl', 'hrl',
  'lua', 'r', 'R', 'jl', 'nim', 'zig',
  'vue', 'svelte', 'astro',
  'dockerfile', 'makefile', 'cmake',
  'ini', 'cfg', 'conf', 'env', 'properties',
  'proto', 'thrift', 'tf', 'hcl',
])

/**
 * Build a navigable tree of the current workspace (lazy: one directory level).
 */
export async function listDirectory(dirPath: string): Promise<FileNode[]> {
  try {
    const uri = vscode.Uri.file(dirPath)
    const entries = await vscode.workspace.fs.readDirectory(uri)
    const nodes: FileNode[] = []

    for (const [name, type] of entries) {
      if (name.startsWith('.') && name !== '.env' && name !== '.env.local') continue
      if (type === vscode.FileType.Directory && SKIP_DIRS.has(name)) continue

      const fullPath = path.join(dirPath, name)

      if (type === vscode.FileType.Directory) {
        nodes.push({ name, path: fullPath, isDirectory: true })
      } else if (type === vscode.FileType.File) {
        const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''
        const base = name.toLowerCase()
        const isCode =
          CODE_EXTS.has(ext) ||
          base === 'dockerfile' ||
          base === 'makefile' ||
          base === 'cmakelists.txt' ||
          base.startsWith('.env')
        if (isCode) {
          nodes.push({ name, path: fullPath, isDirectory: false, ext })
        }
      }
    }

    nodes.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    })

    return nodes
  } catch {
    return []
  }
}

export function getWorkspaceRoots(): { name: string; path: string }[] {
  const folders = vscode.workspace.workspaceFolders
  if (!folders?.length) return []
  return folders.map((f) => ({ name: f.name, path: f.uri.fsPath }))
}

export async function openFileInEditor(filePath: string): Promise<vscode.TextEditor | undefined> {
  const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(filePath))
  // Keep editor in column One so the Cods panel can sit beside it
  return vscode.window.showTextDocument(doc, {
    viewColumn: vscode.ViewColumn.One,
    preview: false,
    preserveFocus: false,
  })
}
