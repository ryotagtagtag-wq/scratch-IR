// flat IR -> SB3 project.json
import type { IRProject, IRTarget, IRBlock } from '../types/ir-types.js'
import type { SB3Project, SB3Target, SB3Block, SB3Input, SB3InputValue } from '../types/sb3-types.js'

export function buildProjectJSON(project: IRProject): SB3Project {
  return {
    targets: project.targets.map(buildTarget),
    monitors: project.monitors.map((m) => ({ ...m })),
    extensions: project.extensions.map((e) => ({ ...e })),
    meta: { ...project.meta }
  }
}

function buildTarget(target: IRTarget): SB3Target {
  const blocks: Record<string, SB3Block> = {}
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

function buildBlock(b: IRBlock): SB3Block {
  const inputs: Record<string, SB3Input> = {}
  for (const [key, value] of Object.entries(b.inputs)) {
    inputs[key] = [value[0], toSB3InputValue(value[1])]
  }
  const fields: Record<string, [string, string]> = {}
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

function toSB3InputValue(v: unknown): SB3InputValue {
  if (v === null || v === undefined) return null
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v
  if (Array.isArray(v)) return v.map(toSB3InputValue) as unknown as SB3InputValue
  if (typeof v === 'object' && 'opcode' in v) {
    return buildBlock(v as IRBlock) as unknown as SB3InputValue
  }
  return String(v)
}
