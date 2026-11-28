// SB3 project.json -> flat IR
import type { SB3Project, SB3Block, SB3Target } from '../types/sb3-types.js'
import type { IRProject, IRTarget, IRBlock, IRInput, IRInputValue } from '../types/ir-types.js'

export function normalize(project: SB3Project): IRProject {
  const targets = project.targets.map(normalizeTarget)
  return {
    targets,
    monitors: project.monitors.map((m) => ({ ...m })),
    extensions: project.extensions.map((e) => ({ ...e })),
    meta: { ...project.meta }
  }
}

function normalizeTarget(target: SB3Target): IRTarget {
  const blocks: Record<string, IRBlock> = {}
  const scriptRoots: string[] = []
  const topLevel: string[] = []

  for (const [id, block] of Object.entries(target.blocks)) {
    const ib = normalizeBlock(block)
    ib.id = id
    blocks[id] = ib
    if (block.topLevel) topLevel.push(id)
  }

  // Deterministic root order: top-to-bottom, left-to-right
  topLevel.sort((a, b) => {
    const ba = blocks[a]!
    const bb = blocks[b]!
    const ya = ba.y ?? 0
    const yb = bb.y ?? 0
    if (ya !== yb) return ya - yb
    const xa = ba.x ?? 0
    const xb = bb.x ?? 0
    return xa - xb
  })
  scriptRoots.push(...topLevel)

  return {
    name: target.name,
    variables: { ...target.variables },
    lists: { ...target.lists },
    broadcasts: { ...target.broadcasts },
    blocks,
    scriptRoots,
    comments: Object.values(target.comments).map((c) => ({ ...c })),
    costumes: target.costumes.map((c) => ({ ...c })),
    sounds: target.sounds.map((s) => ({ ...s })),
    currentCostume: target.currentCostume,
    volume: target.volume,
    layerOrder: target.layerOrder,
    tempo: target.tempo,
    videoTransparency: target.videoTransparency,
    videoState: target.videoState,
    textToSpeechLanguage: target.textToSpeechLanguage,
    x: target.x, y: target.y, size: target.size, direction: target.direction,
    draggable: target.draggable, rotationStyle: target.rotationStyle, visible: target.visible
  }
}

function normalizeBlock(block: SB3Block): IRBlock {
  const inputs: Record<string, IRInput> = {}
  for (const [key, value] of Object.entries(block.inputs)) {
    inputs[key] = [value[0], normalizeInputValue(value[1])]
  }
  const fields: Record<string, [string, string]> = {}
  for (const [key, value] of Object.entries(block.fields)) {
    fields[key] = [value[0], value[1]]
  }
  return {
    id: '', // filled by caller? blocks keyed by SB3 id; keep SB3 id
    opcode: block.opcode,
    inputs,
    fields,
    next: block.next,
    parent: block.parent,
    topLevel: block.topLevel,
    shadow: block.shadow,
    x: block.x,
    y: block.y
  }
}

function normalizeInputValue(value: unknown): IRInputValue {
  if (value === null || value === undefined) return null
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value
  if (Array.isArray(value)) return value.map(normalizeInputValue)
  if (typeof value === 'object' && 'opcode' in value) {
    // Nested block object (legacy format): keep as a stable JSON string reference
    return JSON.stringify(value)
  }
  return JSON.stringify(value)
}
