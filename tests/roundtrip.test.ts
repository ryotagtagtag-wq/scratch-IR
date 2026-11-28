import { describe, it, expect } from 'vitest'
import { importSB3, exportSB3 } from '../src/codec/sb3.js'
import { normalize } from '../src/codec/normalize.js'
import { buildProjectJSON } from '../src/codec/build-project-json.js'
import { toDSL, fromDSL } from '../src/parser/index.js'
import JSZip from '@turbowarp/jszip'

function sb3Target(blocks: Record<string, any>, name = 'Sprite1'): any {
  return {
    name, variables: {}, lists: {}, broadcasts: {}, blocks,
    comments: {},
    costumes: [{ name: 'costume1', bitmapResolution: 1, dataFormat: 'svg', assetId: 'cid1', md5ext: 'cid1.svg', rotationCenterX: 0, rotationCenterY: 0 }],
    sounds: [], currentCostume: 0, volume: 100, layerOrder: 0, tempo: 60,
    videoTransparency: 50, videoState: 'on', textToSpeechLanguage: null,
    x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around', visible: true
  }
}

function block(opcode: string, next: string | null = null, parent: string | null = null, inputs: any = {}, fields: any = {}, topLevel = false): any {
  return { opcode, next, parent, inputs, fields, shadow: false, topLevel, x: 0, y: 0 }
}

function makeSb3Buffer(project: any): Promise<Buffer> {
  const zip = new JSZip()
  zip.file('project.json', JSON.stringify(project))
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }) as Promise<Buffer>
}

async function roundTripDSL(blocks: Record<string, any>): Promise<string> {
  const project = { targets: [sb3Target(blocks)], monitors: [], extensions: [], meta: { semver: '3.0.0', vm: '0.2.0', agent: 'Scratch 3.0' } }
  const buf = await makeSb3Buffer(project)
  const { project: p1 } = await importSB3(buf)
  const ir = normalize(p1)
  const dsb1 = toDSL(ir)
  const ir2 = fromDSL(dsb1)
  const dsb2 = toDSL(ir2)
  const sb3 = buildProjectJSON(ir2)
  const buf2 = await exportSB3(sb3, new Map())
  const { project: p2 } = await importSB3(buf2)
  const ir3 = normalize(p2)
  const dsb3 = toDSL(ir3)
  return { dsb1, dsb2, dsb3 } as any
}

describe('round-trip', () => {
  it('simple motion script round-trips', async () => {
    const blocks: Record<string, any> = {
      b1: block('event_whenflagclicked', 'b2', null, {}, {}, true),
      b2: block('motion_movesteps', null, 'b1', { STEPS: [1, 10] })
    }
    const { dsb1, dsb3 } = await roundTripDSL(blocks)
    expect(dsb3).toBe(dsb1)
  })

  it('forever with nested move round-trips', async () => {
    const blocks: Record<string, any> = {
      b1: block('event_whenflagclicked', 'b2', null, {}, {}, true),
      b2: block('control_forever', null, 'b1', { SUBSTACK: [2, 'b3'] }),
      b3: block('motion_movesteps', null, 'b2', { STEPS: [1, 10] })
    }
    const { dsb1, dsb3 } = await roundTripDSL(blocks)
    expect(dsb3).toBe(dsb1)
  })

  it('if with touching condition round-trips', async () => {
    const blocks: Record<string, any> = {
      b1: block('event_whenflagclicked', 'b2', null, {}, {}, true),
      b2: block('control_if', null, 'b1', { CONDITION: [2, 'b3'], SUBSTACK: [2, 'b4'] }),
      b3: block('sensing_touchingobject', null, 'b2', {}, { TOUCHINGOBJECT: ['TOUCHINGOBJECT', 'edge'] }),
      b4: block('motion_turnright', null, 'b2', { DEGREES: [1, 15] })
    }
    const { dsb1, dsb3 } = await roundTripDSL(blocks)
    expect(dsb3).toBe(dsb1)
  })

  it('if_else round-trips', async () => {
    const blocks: Record<string, any> = {
      b1: block('event_whenflagclicked', 'b2', null, {}, {}, true),
      b2: block('control_if_else', null, 'b1', { CONDITION: [2, 'b3'], SUBSTACK: [2, 'b4'], SUBSTACK2: [2, 'b5'] }),
      b3: block('sensing_touchingobject', null, 'b2', {}, { TOUCHINGOBJECT: ['TOUCHINGOBJECT', 'edge'] }),
      b4: block('motion_turnright', null, 'b2', { DEGREES: [1, 15] }),
      b5: block('motion_turnleft', null, 'b2', { DEGREES: [1, 15] })
    }
    const { dsb1, dsb3 } = await roundTripDSL(blocks)
    expect(dsb3).toBe(dsb1)
  })

  it('toDSL/fromDSL text round-trips deterministically', async () => {
    const blocks: Record<string, any> = {
      b1: block('event_whenflagclicked', 'b2', null, {}, {}, true),
      b2: block('control_repeat', null, 'b1', { TIMES: [1, 10], SUBSTACK: [2, 'b3'] }),
      b3: block('looks_say', null, 'b2', { MESSAGE: [1, 'hello'] })
    }
    const project = { targets: [sb3Target(blocks)], monitors: [], extensions: [], meta: { semver: '3.0.0', vm: '0.2.0', agent: 'Scratch 3.0' } }
    const buf = await makeSb3Buffer(project)
    const { project: p1 } = await importSB3(buf)
    const ir = normalize(p1)
    const dsb1 = toDSL(ir)
    const ir2 = fromDSL(dsb1)
    const dsb2 = toDSL(ir2)
    expect(dsb2).toBe(dsb1)
  })
})
