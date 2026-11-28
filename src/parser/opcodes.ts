// Opcode definitions for the .dsb text format.
// Rendering: opcode segs -> human-readable text.
// Parsing:   human-readable line -> opcode + inputs/fields (regex match on segs).
import {
  renderScalar,
  parseScalar,
  renderNestedBlock,
  parseNestedBlock,
  setParseBlockLineImpl
} from './format.js'
import type { IRBlock, IRField, IRInput } from '../types/ir-types.js'

export interface BlockSeg {
  t: 'text' | 'field' | 'input'
  v?: string
  k?: string
  bool?: boolean
}

export interface BlockDef {
  kind: 'hat' | 'stack' | 'c'
  segs: BlockSeg[]
  regex: RegExp
  paramKeys: { k: string; type: 'field' | 'input'; bool?: boolean }[]
  render: (b: IRBlock) => string
  parse: (captures: string[]) => { fields?: Record<string, IRField>; inputs?: Record<string, IRInput> }
  bodyInput?: string
  elseBodyInput?: string
  opcode: string
}

const OPCODES: Record<string, BlockDef> = {}

function fieldOf(b: IRBlock, key: string): IRField | undefined {
  return b.fields[key]
}
function inputOf(b: IRBlock, key: string): IRInput | undefined {
  return b.inputs[key]
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildMatch(segs: BlockSeg[]): { regex: RegExp; paramKeys: BlockDef['paramKeys'] } {
  let pattern = ''
  const paramKeys: BlockDef['paramKeys'] = []
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]!
    const sep = i === 0 ? '' : '\\s+'
    if (s.t === 'text') {
      pattern += sep + escapeRegExp(s.v!)
    } else if (s.t === 'field') {
      pattern += sep + '(\\[.+ v\\])'
      paramKeys.push({ k: s.k!, type: 'field' })
    } else if (s.t === 'input') {
      pattern += sep + (s.bool ? '(<.+?>)' : '(.+?)')
      paramKeys.push({ k: s.k!, type: 'input', bool: s.bool })
    }
  }
  return { regex: new RegExp('^' + pattern + '$'), paramKeys }
}

function segRender(b: IRBlock, segs: BlockSeg[], renderBlock: (b: IRBlock, blocks?: Record<string, IRBlock>) => string): string {
  return segs.map((s) => {
    const seg = s!
    if (seg.t === 'text') return seg.v!
    if (seg.t === 'field') {
      const f = fieldOf(b, seg.k!)
      return f ? `[${f[1]} v]` : '[ v]'
    }
    const inp = inputOf(b, seg.k!)
    if (!inp) return ''
    const v = inp[1]
    if (seg.bool && typeof v === 'string' && blocksMap && blocksMap[v]) {
      return renderNestedBlock(blocksMap[v]!, renderBlock, true)
    }
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      return renderNestedBlock(v as IRBlock, renderBlock, !!seg.bool)
    }
    return renderScalar(v as string | number | boolean)
  }).join(' ')
}

let blocksMap: Record<string, IRBlock> | null = null

export function renderBlock(b: IRBlock, blocks?: Record<string, IRBlock>): string {
  if (blocks) blocksMap = blocks
  const d = OPCODES[b.opcode]
  if (!d) return fallbackRender(b)
  return d.render(b)
}

export function fallbackRender(b: IRBlock): string {
  return `opcode ${b.opcode} fields ${JSON.stringify(b.fields)} inputs ${JSON.stringify(b.inputs)}`
}

export function fallbackParse(rest: string): { fields?: Record<string, IRField>; inputs?: Record<string, IRInput> } {
  const fM = /^fields (.*) inputs (.*)$/.exec(rest.trim())
  if (!fM) return {}
  let fields: Record<string, IRField> = {}
  let inputs: Record<string, IRInput> = {}
  try { fields = JSON.parse(fM[1]!) } catch {}
  try { inputs = JSON.parse(fM[2]!) } catch {}
  return { fields, inputs }
}

export function parseBlockLine(line: string): IRBlock {
  let matched: BlockDef | null = null
  let captures: string[] | null = null
  for (const d of Object.values(OPCODES)) {
    const m = d.regex.exec(line)
    if (m) { matched = d; captures = m.slice(1); break }
  }
  if (!matched) {
    const parsed = fallbackParse(line)
    return { id: '', opcode: 'unknown', inputs: parsed.inputs || {}, fields: parsed.fields || {}, next: null, parent: null, topLevel: false, shadow: false }
  }
  const parsed = matched.parse(captures!)
  return { id: '', opcode: matched.opcode, inputs: parsed.inputs || {}, fields: parsed.fields || {}, next: null, parent: null, topLevel: false, shadow: false }
}

setParseBlockLineImpl(parseBlockLine)

function register(segs: BlockSeg[], opcode: string, opts: { kind?: 'hat' | 'stack' | 'c'; bodyInput?: string; elseBodyInput?: string } = {}): void {
  const { regex, paramKeys } = buildMatch(segs)
  const def: BlockDef = {
    kind: opts.kind ?? 'stack',
    segs,
    regex,
    paramKeys,
    opcode,
    render: (b) => segRender(b, segs, renderBlock),
    parse: (captures) => parseCaptures(paramKeys, captures),
    bodyInput: opts.bodyInput,
    elseBodyInput: opts.elseBodyInput
  }
  OPCODES[opcode] = def
}

function parseCaptures(paramKeys: BlockDef['paramKeys'], captures: string[]): { fields?: Record<string, IRField>; inputs?: Record<string, IRInput> } {
  const fields: Record<string, IRField> = {}
  const inputs: Record<string, IRInput> = {}
  for (let i = 0; i < paramKeys.length; i++) {
    const { k, type, bool } = paramKeys[i]!
    const cap = captures[i]!
    if (type === 'field') {
      const m = /^\[(.+) v\]$/.exec(cap)
      fields[k] = [k, m ? m[1]! : cap]
    } else if (bool) {
      const blk = parseNestedBlock(cap)
      inputs[k] = blk ? [1, blk] : [1, cap]
    } else {
      inputs[k] = [1, parseScalar(cap)]
    }
  }
  return { fields, inputs }
}

// Hats
register([{ t: 'text', v: 'when green flag clicked' }], 'event_whenflagclicked', { kind: 'hat' })
register([{ t: 'text', v: 'when this sprite clicked' }], 'event_whenthisspriteclicked', { kind: 'hat' })
register([{ t: 'text', v: 'when I receive' }, { t: 'field', k: 'BROADCAST_OPTION' }], 'event_whenbroadcastreceived')
register([{ t: 'text', v: 'when' }, { t: 'field', k: 'KEY_OPTION' }, { t: 'text', v: 'key pressed' }], 'event_whenkeypressed')
register([{ t: 'text', v: 'when I start as a clone' }], 'control_start_as_clone', { kind: 'hat' })
register([{ t: 'text', v: 'define' }, { t: 'input', k: 'custom_block' }], 'procedures_definition', { kind: 'hat' })

// Motion
register([{ t: 'text', v: 'move' }, { t: 'input', k: 'STEPS' }, { t: 'text', v: 'steps' }], 'motion_movesteps')
register([{ t: 'text', v: 'turn' }, { t: 'input', k: 'DEGREES' }, { t: 'text', v: 'degrees right' }], 'motion_turnright')
register([{ t: 'text', v: 'turn' }, { t: 'input', k: 'DEGREES' }, { t: 'text', v: 'degrees left' }], 'motion_turnleft')
register([{ t: 'text', v: 'point in direction' }, { t: 'input', k: 'DIRECTION' }], 'motion_pointindirection')
register([{ t: 'text', v: 'go to' }, { t: 'text', v: 'x:' }, { t: 'input', k: 'x' }, { t: 'text', v: 'y:' }, { t: 'input', k: 'y' }], 'motion_gotoxy')
register([{ t: 'text', v: 'glide' }, { t: 'input', k: 'SECS' }, { t: 'text', v: 'secs to' }, { t: 'text', v: 'x:' }, { t: 'input', k: 'x' }, { t: 'text', v: 'y:' }, { t: 'input', k: 'y' }], 'motion_glidesecstoxy')

// Looks
register([{ t: 'text', v: 'say' }, { t: 'input', k: 'MESSAGE' }, { t: 'text', v: 'for' }, { t: 'input', k: 'SECS' }, { t: 'text', v: 'seconds' }], 'looks_sayforsecs')
register([{ t: 'text', v: 'say' }, { t: 'input', k: 'MESSAGE' }], 'looks_say')
register([{ t: 'text', v: 'think' }, { t: 'input', k: 'MESSAGE' }, { t: 'text', v: 'for' }, { t: 'input', k: 'SECS' }, { t: 'text', v: 'seconds' }], 'looks_thinkforsecs')
register([{ t: 'text', v: 'show' }], 'looks_show')
register([{ t: 'text', v: 'hide' }], 'looks_hide')

// Sound
register([{ t: 'text', v: 'play sound' }, { t: 'field', k: 'SOUND_MENU' }, { t: 'text', v: 'until done' }], 'sound_playuntildone')
register([{ t: 'text', v: 'play sound' }, { t: 'field', k: 'SOUND_MENU' }], 'sound_play')
register([{ t: 'text', v: 'stop all sounds' }], 'sound_stopallsounds')

// Events
register([{ t: 'text', v: 'broadcast' }, { t: 'field', k: 'BROADCAST_OPTION' }], 'event_broadcast')
register([{ t: 'text', v: 'broadcast' }, { t: 'field', k: 'BROADCAST_OPTION' }, { t: 'text', v: 'and wait' }], 'event_broadcastandwait')

// Control
register([{ t: 'text', v: 'wait' }, { t: 'input', k: 'SECS' }, { t: 'text', v: 'seconds' }], 'control_wait')
register([{ t: 'text', v: 'stop' }, { t: 'field', k: 'STOP_OPTION' }], 'control_stop')
register([{ t: 'text', v: 'create clone of' }, { t: 'field', k: 'CLONE_OPTION' }], 'control_create_clone_of')
register([{ t: 'text', v: 'delete this clone' }], 'control_delete_clone_of')
register([{ t: 'text', v: 'forever' }], 'control_forever', { kind: 'c', bodyInput: 'SUBSTACK' })
register([{ t: 'text', v: 'repeat' }, { t: 'input', k: 'TIMES' }], 'control_repeat', { kind: 'c', bodyInput: 'SUBSTACK' })
register([{ t: 'text', v: 'if' }, { t: 'input', k: 'CONDITION', bool: true }], 'control_if', { kind: 'c', bodyInput: 'SUBSTACK' })
register([{ t: 'text', v: 'if' }, { t: 'input', k: 'CONDITION', bool: true }], 'control_if_else', { kind: 'c', bodyInput: 'SUBSTACK', elseBodyInput: 'SUBSTACK2' })
register([{ t: 'text', v: 'repeat' }, { t: 'text', v: 'until' }, { t: 'input', k: 'CONDITION', bool: true }], 'control_repeat_until', { kind: 'c', bodyInput: 'SUBSTACK' })

// Operators
register([{ t: 'text', v: '<> + <>' }], 'operator_add')
register([{ t: 'text', v: '< < >' }], 'operator_lt')
register([{ t: 'text', v: '<> = <>' }], 'operator_equals')
register([{ t: 'text', v: '<> > <>' }], 'operator_gt')
register([{ t: 'text', v: '<> and <>' }], 'operator_and')
register([{ t: 'text', v: '<> or <>' }], 'operator_or')
register([{ t: 'text', v: 'not <>' }], 'operator_not')

// Variables
register([{ t: 'text', v: 'set' }, { t: 'field', k: 'VARIABLE' }, { t: 'text', v: 'to' }, { t: 'input', k: 'VALUE' }], 'data_setvariableto')
register([{ t: 'text', v: 'change' }, { t: 'field', k: 'VARIABLE' }, { t: 'text', v: 'by' }, { t: 'input', k: 'VALUE' }], 'data_changevariableby')

// Sensing
register([{ t: 'text', v: 'touching' }, { t: 'field', k: 'TOUCHINGOBJECT' }], 'sensing_touchingobject')

// Custom blocks (マイブロック)
register([{ t: 'text', v: 'call' }, { t: 'input', k: 'custom_block' }], 'procedures_call')

export { OPCODES, blocksMap }
