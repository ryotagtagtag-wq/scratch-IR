// .dsb text <-> IR AST parser (indent-based, `end`-terminated C blocks)
// IR is a flat block graph: block references in inputs are id strings.
import { IRProject, IRTarget, IRBlock } from '../types/ir-types.js'
import { OPCODES, parseBlockLine, renderBlock as renderOpBlock } from './opcodes.js'

interface ParseNode {
  block: IRBlock
  level: number
  kind: 'hat' | 'stack' | 'c'
  children: ParseNode[]      // hat body
  body1: ParseNode[]         // c-block body 1
  body2: ParseNode[]         // c-block body 2
  currentBody: 'body1' | 'body2'
}

const INDENT = 2
let nextId = 0

function blockKind(opcode: string): 'hat' | 'stack' | 'c' {
  const d = OPCODES[opcode]
  return d ? d.kind : 'stack'
}

function indentLevel(line: string): number {
  let n = 0
  while (n < line.length && (line[n] === ' ' || line[n] === '\t')) n++
  return Math.floor(n / INDENT)
}

function assignBlock(b: IRBlock, parentId: string | null, topLevel: boolean): void {
  b.id = String(nextId++)
  b.parent = parentId
  b.topLevel = topLevel
}

function addNode(parent: ParseNode | null, node: ParseNode): void {
  if (!parent) { throw new Error('root must be a hat') }
  if (parent.kind === 'c') {
    if (parent.currentBody === 'body1') parent.body1.push(node)
    else parent.body2.push(node)
  } else {
    parent.children.push(node)
  }
}

export function fromDSL(text: string): IRProject {
  nextId = 0
  const sections: { name: string; roots: ParseNode[] }[] = []
  const stack: ParseNode[] = [] // all open blocks, by indent

  function ensureSection(): void {
    if (sections.length === 0) sections.push({ name: 'Sprite1', roots: [] })
  }

  function closeBlocksAt(level: number): void {
    while (stack.length && stack[stack.length - 1]!.level >= level) stack.pop()
  }

  const idMap = new Map<string, IRBlock>()
  const allBlocks: IRBlock[] = []
  function register(b: IRBlock): void { idMap.set(b.id, b); allBlocks.push(b) }

  function assignChain(nodes: ParseNode[], parentId: string | null, prevId: string | null, sIdx: number): void {
    let prev = prevId
    for (const node of nodes) {
      assignBlock(node.block, parentId, false)
      register(node.block)
      blockSection.set(node.block.id, sIdx)
      if (prev !== null) { idMap.get(prev)!.next = node.block.id }
      prev = node.block.id
      if (node.kind === 'c') {
        assignChain(node.body1, node.block.id, null, sIdx)
        if (node.body2.length) assignChain(node.body2, node.block.id, null, sIdx)
        const d = OPCODES[node.block.opcode]!
        if (d.bodyInput && node.body1.length) {
          node.block.inputs[d.bodyInput] = [1, node.body1[0]!.block.id]
        }
        if (d.elseBodyInput && node.body2.length) {
          node.block.inputs[d.elseBodyInput] = [1, node.body2[0]!.block.id]
        }
      } else {
        assignChain(node.children, node.block.id, prev, sIdx)
      }
    }
  }

  const lines = text.split('\n')
  for (const raw of lines) {
    const trimmed = raw.trim()
    if (trimmed === '' || trimmed.startsWith('#')) continue

    const spriteM = /^sprite\s+"([^"]*)"\s*$/i.exec(trimmed)
    if (spriteM) {
      stack.length = 0
      sections.push({ name: spriteM[1]!, roots: [] })
      continue
    }

    if (trimmed === 'end') {
      // Pop down to and including the innermost open C-block.
      while (stack.length) {
        const top = stack.pop()!
        if (top.kind === 'c') break
      }
      continue
    }

    const level = indentLevel(raw)

    if (trimmed === 'else') {
      // Pop only deeper blocks; keep the enclosing C-block at the same level.
      while (stack.length && stack[stack.length - 1]!.level > level) stack.pop()
      const top = stack[stack.length - 1]!
      if (top.kind === 'c' && OPCODES[top.block.opcode]!.elseBodyInput) {
        top.currentBody = 'body2'
      } else if (top.kind === 'c' && top.block.opcode === 'control_if') {
        top.block.opcode = 'control_if_else'
        top.currentBody = 'body2'
      }
      continue
    }

    closeBlocksAt(level)
    const parent = stack.length ? stack[stack.length - 1]! : null

    const parsed = parseBlockLine(trimmed)
    const kind = blockKind(parsed.opcode)
    const node: ParseNode = { block: parsed, level, kind, children: [], body1: [], body2: [], currentBody: 'body1' }
    if (!parent) {
      if (kind !== 'hat') throw new Error(`top-level block must be a hat, got ${parsed.opcode}`)
      ensureSection()
      sections[sections.length - 1]!.roots.push(node)
    } else {
      addNode(parent, node)
    }
    stack.push(node)
  }

  const blockSection = new Map<string, number>()

  // Phase 1: assign ids and register every block (roots + chains + bodies).
  const sectionRoots: Array<{ name: string; roots: string[] }> = []
  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const section = sections[sIdx]!
    const scriptRoots: string[] = []
    for (const root of section.roots) {
      assignBlock(root.block, null, true)
      register(root.block)
      blockSection.set(root.block.id, sIdx)
      scriptRoots.push(root.block.id)
      assignChain(root.children, root.block.id, root.block.id, sIdx)
    }
    sectionRoots.push({ name: section.name, roots: scriptRoots })
  }

  // Phase 2: lift nested condition/reporter blocks into the flat id space.
  let i = 0
  while (i < allBlocks.length) {
    const b = allBlocks[i]!
    i++
    for (const input of Object.values(b.inputs)) {
      const v = input[1]
      if (typeof v === 'object' && v !== null && !Array.isArray(v) && 'opcode' in v && (v as IRBlock).id === '') {
        assignBlock(v as IRBlock, b.id, false)
        register(v as IRBlock)
        blockSection.set((v as IRBlock).id, blockSection.get(b.id) ?? 0)
        input[1] = (v as IRBlock).id
      }
    }
  }

  // Phase 3: build targets from the now-complete id map, partitioned by section.
  const targets: IRTarget[] = []
  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const sectionBlocks: Record<string, IRBlock> = {}
    for (const [id, block] of idMap) {
      if (blockSection.get(id) === sIdx) sectionBlocks[id] = block
    }
    const roots = sectionRoots[sIdx]!.roots
    targets.push(makeTarget(sections[sIdx]!.name, sectionBlocks, roots))
  }

  return { targets, monitors: [], extensions: [], meta: { semver: '3.0.0', vm: '0.2.0', agent: 'scratch-ir' } }
}

function makeTarget(name: string, blocks: Record<string, IRBlock>, scriptRoots: string[]): IRTarget {
  return {
    name, variables: {}, lists: {}, broadcasts: {}, blocks, scriptRoots, comments: [],
    costumes: [], sounds: [], currentCostume: 0, volume: 100, layerOrder: 0, tempo: 60,
    videoTransparency: 50, videoState: 'on', textToSpeechLanguage: null,
    x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around', visible: true
  }
}

export function toDSL(project: IRProject): string {
  const lines: string[] = []
  const multi = project.targets.length > 1
  for (const target of project.targets) {
    if (multi) lines.push(`sprite "${target.name}"`)
    for (const rootId of target.scriptRoots) {
      const root = target.blocks[rootId]
      if (root) renderScriptRoot(root, 0, lines, target.blocks)
    }
  }
  return lines.join('\n')
}

function renderBlockAt(b: IRBlock, depth: number, lines: string[], blocks: Record<string, IRBlock>): void {
  const indent = '  '.repeat(depth)
  const d = OPCODES[b.opcode]
  lines.push(`${indent}${d ? renderOpBlock(b, blocks) : `opcode ${b.opcode}`}`)
  if (d && d.kind === 'c') {
    const bodyId = d.bodyInput ? (b.inputs[d.bodyInput]?.[1] as string | null) : null
    if (bodyId && blocks[bodyId]) renderChain(blocks[bodyId], depth + 1, lines, blocks)
    if (d.elseBodyInput) {
      const body2Id = (b.inputs[d.elseBodyInput]?.[1] as string | null)
      if (body2Id && blocks[body2Id]) {
        lines.push(`${indent}else`)
        renderChain(blocks[body2Id], depth + 1, lines, blocks)
      }
    }
    lines.push(`${indent}end`)
  }
}

function renderChain(block: IRBlock, depth: number, lines: string[], blocks: Record<string, IRBlock>): void {
  let cur: IRBlock | null = block
  while (cur) {
    renderBlockAt(cur, depth, lines, blocks)
    const next: string | null = cur.next
    cur = next && blocks[next] ? blocks[next] : null
  }
}

function renderScriptRoot(root: IRBlock, depth: number, lines: string[], blocks: Record<string, IRBlock>): void {
  renderBlockAt(root, depth, lines, blocks)
  const next = root.next
  if (next && blocks[next]) renderChain(blocks[next], depth + 1, lines, blocks)
}
