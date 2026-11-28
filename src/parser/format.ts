// Shared rendering/parsing helpers for the .dsb text format
import type { IRBlock, IRInputValue } from '../types/ir-types.js'

export type RenderBlock = (b: IRBlock) => string

const BRACKET_REF = /^\[(.+) v\]$/

export function renderScalar(value: string | number | boolean | IRInputValue[]): string {
  if (Array.isArray(value)) return JSON.stringify(value)
  if (typeof value === 'number') return String(value)
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (BRACKET_REF.test(value)) return value
  if (/^-?\d+(\.\d+)?$/.test(value)) return value
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) return value
  return JSON.stringify(value)
}

export function parseScalar(token: string): string | number | boolean | null | IRInputValue[] {
  if (token === 'true') return true
  if (token === 'false') return false
  if (token === 'null') return null
  const m = BRACKET_REF.exec(token)
  if (m) return m[1]!
  if (/^-?\d+(\.\d+)?$/.test(token)) return Number(token)
  if (token.startsWith('[') && token.endsWith(']')) {
    try {
      const parsed = JSON.parse(token)
      if (Array.isArray(parsed)) return parsed
    } catch { /* not a JSON array */ }
  }
  return token
}

export function tokenizeRest(rest: string): string[] {
  const tokens: string[] = []
  let i = 0
  const n = rest.length
  while (i < n) {
    const ch = rest[i]
    if (ch === ' ' || ch === '\t') { i++; continue }
    if (ch === '"') {
      const j = rest.indexOf('"', i + 1)
      if (j === -1) throw new Error(`Unterminated quoted string: ${rest}`)
      tokens.push(rest.slice(i, j + 1))
      i = j + 1
      continue
    }
    if (ch === '[') {
      const end = findBracketEnd(rest, i)
      tokens.push(rest.slice(i, end + 1))
      i = end + 1
      continue
    }
    if (ch === '<') {
      const j = rest.indexOf('?>', i)
      if (j === -1) throw new Error(`Unterminated boolean block: ${rest}`)
      tokens.push(rest.slice(i, j + 2))
      i = j + 2
      continue
    }
    if (ch === '(') {
      const j = rest.indexOf(')', i)
      if (j === -1) throw new Error(`Unterminated block ref: ${rest}`)
      tokens.push(rest.slice(i, j + 1))
      i = j + 1
      continue
    }
    let j = i
    while (j < n && rest[j] !== ' ' && rest[j] !== '\t') j++
    tokens.push(rest.slice(i, j))
    i = j
  }
  return tokens
}

function findBracketEnd(rest: string, start: number): number {
  let depth = 0
  let inQuote = false
  for (let i = start; i < rest.length; i++) {
    const ch = rest[i]
    if (inQuote) {
      if (ch === '"') inQuote = false
      continue
    }
    if (ch === '"') { inQuote = true; continue }
    if (ch === '[') { depth++; continue }
    if (ch === ']') {
      depth--
      if (depth === 0) return i
    }
  }
  throw new Error(`Unterminated bracket: ${rest.slice(start)}`)
}

export function renderNestedBlock(block: IRBlock, renderBlock: RenderBlock, booleanContext: boolean): string {
  const text = renderBlock(block)
  if (booleanContext) return `<${text} ?>`
  return `[block: ${text}]`
}

export function parseNestedBlock(token: string): IRBlock | null {
  if (token.startsWith('<') && token.endsWith('?>')) {
    const inner = token.slice(1, -2).trim()
    return parseBlockLineFrom(inner)
  }
  if (token.startsWith('[block: ') && token.endsWith(']')) {
    const inner = token.slice(8, -1).trim()
    return parseBlockLineFrom(inner)
  }
  return null
}

let parseBlockLineImpl: ((line: string) => IRBlock) | null = null
export function setParseBlockLineImpl(fn: (line: string) => IRBlock): void {
  parseBlockLineImpl = fn
}
function parseBlockLineFrom(line: string): IRBlock {
  if (!parseBlockLineImpl) throw new Error('parseBlockLine not initialized')
  return parseBlockLineImpl(line)
}
