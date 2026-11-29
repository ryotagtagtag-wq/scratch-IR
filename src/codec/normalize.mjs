// SB3 project.json -> flat IR
import { SB3ProjectSchema } from '../types/sb3-types.mjs'

export function normalize(project) {
  const targets = project.targets.map(normalizeTarget)
  return {
    targets,
    monitors: project.monitors.map((m) => ({ ...m })),
    extensions: project.extensions.map((e) => ({ ...e })),
    meta: { ...project.meta }
  }
}

function normalizeTarget(target) {
  const blocks = {}
  const scriptRoots = []
  const topLevel = []

  for (const [id, block] of Object.entries(target.blocks)) {
    const ib = normalizeBlock(block)
    ib.id = id
    blocks[id] = ib
    if (block.topLevel) topLevel.push(id)
  }

  topLevel.sort((a, b) => {
    const ba = blocks[a]
    const bb = blocks[b]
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

function normalizeBlock(block) {
  const inputs = {}
  for (const [key, value] of Object.entries(block.inputs)) {
    inputs[key] = [value[0], normalizeInputValue(value[1])]
  }
  const fields = {}
  for (const [key, value] of Object.entries(block.fields)) {
    fields[key] = [value[0], value[1]]
  }
  return {
    id: '',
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

function normalizeInputValue(value) {
  if (value === null || value === undefined) return null
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value
  if (Array.isArray(value)) return value.map(normalizeInputValue)
  if (typeof value === 'object' && 'opcode' in value) {
    return JSON.stringify(value)
  }
  return JSON.stringify(value)
}
