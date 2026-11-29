// .dsb text <-> IR AST parser (indent-based, `end`-terminated C blocks)
// IR is a flat block graph: block references in inputs are id strings.
import { OPCODES, parseBlockLine, renderBlock as renderOpBlock } from './opcodes.mjs'

const INDENT = 2
let nextId = 0

function blockKind(opcode) {
  const d = OPCODES[opcode]
  return d ? d.kind : 'stack'
}

function indentLevel(line) {
  let n = 0
  while (n < line.length && (line[n] === ' ' || line[n] === '\t')) n++
  return Math.floor(n / INDENT)
}

function assignBlock(b, parentId, topLevel) {
  b.id = String(nextId++)
  b.parent = parentId
  b.topLevel = topLevel
}

function addNode(parent, node) {
  if (!parent) { throw new Error('root must be a hat') }
  if (parent.kind === 'c') {
    if (parent.currentBody === 'body1') parent.body1.push(node)
    else parent.body2.push(node)
  } else {
    parent.children.push(node)
  }
}

export function fromDSL(text) {
  nextId = 0
  const sections = []
  const stack = [] // all open blocks, by indent

  function ensureSection() {
    if (sections.length === 0) sections.push({ name: 'Sprite1', roots: [] })
  }

  function closeBlocksAt(level) {
    while (stack.length && stack[stack.length - 1].level >= level) stack.pop()
  }

  const idMap = new Map()
  const allBlocks = []
  function register(b) { idMap.set(b.id, b); allBlocks.push(b) }

  function assignChain(nodes, parentId, prevId, sIdx) {
    let prev = prevId
    for (const node of nodes) {
      assignBlock(node.block, parentId, false)
      register(node.block)
      blockSection.set(node.block.id, sIdx)
      if (prev !== null) { idMap.get(prev).next = node.block.id }
      prev = node.block.id
      if (node.kind === 'c') {
        assignChain(node.body1, node.block.id, null, sIdx)
        if (node.body2.length) assignChain(node.body2, node.block.id, null, sIdx)
        const d = OPCODES[node.block.opcode]
        if (d.bodyInput && node.body1.length) {
          node.block.inputs[d.bodyInput] = [1, node.body1[0].block.id]
        }
        if (d.elseBodyInput && node.body2.length) {
          node.block.inputs[d.elseBodyInput] = [1, node.body2[0].block.id]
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
      sections.push({ name: spriteM[1], roots: [] })
      continue
    }

    if (trimmed === 'end') {
      while (stack.length) {
        const top = stack.pop()
        if (top.kind === 'c') break
      }
      continue
    }

    const level = indentLevel(raw)

    if (trimmed === 'else') {
      while (stack.length && stack[stack.length - 1].level > level) stack.pop()
      const top = stack[stack.length - 1]
      if (top.kind === 'c' && OPCODES[top.block.opcode].elseBodyInput) {
        top.currentBody = 'body2'
      } else if (top.kind === 'c' && top.block.opcode === 'control_if') {
        top.block.opcode = 'control_if_else'
        top.currentBody = 'body2'
      }
      continue
    }

    closeBlocksAt(level)
    const parent = stack.length ? stack[stack.length - 1] : null

    const parsed = parseBlockLine(trimmed)
    const kind = blockKind(parsed.opcode)
    const node = { block: parsed, level, kind, children: [], body1: [], body2: [], currentBody: 'body1' }
    if (!parent) {
      if (kind !== 'hat') throw new Error(`top-level block must be a hat, got ${parsed.opcode}`)
      ensureSection()
      sections[sections.length - 1].roots.push(node)
    } else {
      addNode(parent, node)
    }
    stack.push(node)
  }

  const blockSection = new Map()

  const sectionRoots = []
  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const section = sections[sIdx]
    const scriptRoots = []
    for (const root of section.roots) {
      assignBlock(root.block, null, true)
      register(root.block)
      blockSection.set(root.block.id, sIdx)
      scriptRoots.push(root.block.id)
      assignChain(root.children, root.block.id, root.block.id, sIdx)
    }
    sectionRoots.push({ name: section.name, roots: scriptRoots })
  }

  let i = 0
  while (i < allBlocks.length) {
    const b = allBlocks[i]
    i++
    for (const input of Object.values(b.inputs)) {
      const v = input[1]
      if (typeof v === 'object' && v !== null && !Array.isArray(v) && 'opcode' in v && v.id === '') {
        assignBlock(v, b.id, false)
        register(v)
        blockSection.set(v.id, blockSection.get(b.id) ?? 0)
        input[1] = v.id
      }
    }
  }

  const targets = []
  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const sectionBlocks = {}
    for (const [id, block] of idMap) {
      if (blockSection.get(id) === sIdx) sectionBlocks[id] = block
    }
    const roots = sectionRoots[sIdx].roots
    targets.push(makeTarget(sections[sIdx].name, sectionBlocks, roots))
  }

  return { targets, monitors: [], extensions: [], meta: { semver: '3.0.0', vm: '0.2.0', agent: 'scratch-ir' } }
}

function makeTarget(name, blocks, scriptRoots) {
  return {
    name, variables: {}, lists: {}, broadcasts: {}, blocks, scriptRoots, comments: [],
    costumes: [], sounds: [], currentCostume: 0, volume: 100, layerOrder: 0, tempo: 60,
    videoTransparency: 50, videoState: 'on', textToSpeechLanguage: null,
    x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around', visible: true
  }
}

export function toDSL(project) {
  const lines = []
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

function renderBlockAt(b, depth, lines, blocks) {
  const indent = '  '.repeat(depth)
  const d = OPCODES[b.opcode]
  lines.push(`${indent}${d ? renderOpBlock(b, blocks) : `opcode ${b.opcode}`}`)
  if (d && d.kind === 'c') {
    const bodyId = d.bodyInput ? (b.inputs[d.bodyInput] ? b.inputs[d.bodyInput][1] : null) : null
    if (bodyId && blocks[bodyId]) renderChain(blocks[bodyId], depth + 1, lines, blocks)
    if (d.elseBodyInput) {
      const body2Id = (b.inputs[d.elseBodyInput] ? b.inputs[d.elseBodyInput][1] : null)
      if (body2Id && blocks[body2Id]) {
        lines.push(`${indent}else`)
        renderChain(blocks[body2Id], depth + 1, lines, blocks)
      }
    }
    lines.push(`${indent}end`)
  }
}

function renderChain(block, depth, lines, blocks) {
  let cur = block
  while (cur) {
    renderBlockAt(cur, depth, lines, blocks)
    const next = cur.next
    cur = next && blocks[next] ? blocks[next] : null
  }
}

function renderScriptRoot(root, depth, lines, blocks) {
  renderBlockAt(root, depth, lines, blocks)
  const next = root.next
  if (next && blocks[next]) renderChain(blocks[next], depth + 1, lines, blocks)
}
