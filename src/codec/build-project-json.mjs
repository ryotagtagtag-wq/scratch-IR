// flat IR -> SB3 project.json
import { SB3ProjectSchema } from '../types/sb3-types.mjs'

export function buildProjectJSON(project) {
  return {
    targets: project.targets.map(buildTarget),
    monitors: project.monitors.map((m) => ({ ...m })),
    extensions: project.extensions.map((e) => ({ ...e })),
    meta: { ...project.meta }
  }
}

function buildTarget(target) {
  const blocks = {}
  for (const [id, b] of Object.entries(target.blocks)) {
    blocks[id] = buildBlock(b)
  }
  return {
    name: target.name,
    variables: { ...target.variables },
    lists: { ...target.lists },
    broadcasts: { ...target.broadcasts },
    blocks,
    comments: {},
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

function buildBlock(b) {
  const inputs = {}
  for (const [key, value] of Object.entries(b.inputs)) {
    inputs[key] = [value[0], toSB3InputValue(value[1])]
  }
  const fields = {}
  for (const [key, value] of Object.entries(b.fields)) {
    fields[key] = [value[0], value[1]]
  }
  return {
    opcode: b.opcode,
    next: b.next,
    parent: b.parent,
    inputs,
    fields,
    shadow: b.shadow,
    topLevel: b.topLevel,
    x: b.x,
    y: b.y
  }
}

function toSB3InputValue(v) {
  if (v === null || v === undefined) return null
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v
  if (Array.isArray(v)) return v.map(toSB3InputValue)
  if (typeof v === 'object' && 'opcode' in v) {
    return buildBlock(v)
  }
  return String(v)
}
