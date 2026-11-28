import { describe, it, expect } from 'vitest'
import { importSB3, exportSB3 } from '../src/codec/sb3.js'
import { normalize } from '../src/codec/normalize.js'
import { toDSL, fromDSL } from '../src/parser/index.js'
import { buildProjectJSON } from '../src/codec/build-project-json.js'
import { validateSB3Project } from '../src/types/sb3-types.js'
import JSZip from '@turbowarp/jszip'
import * as fs from 'node:fs'

describe('real sb3 pipeline', () => {
  it('import -> dsb -> export -> sb3 produces a valid .sb3', async () => {
    const buf = fs.readFileSync('/Users/ryotagtagtag/projects/sc/旗クリッカー！！.sb3')
    const { project: p1 } = await importSB3(buf)
    const ir1 = normalize(p1)
    const dsb = toDSL(ir1)
    expect(dsb.length).toBeGreaterThan(0)

    const ir2 = fromDSL(dsb)
    const sb3 = buildProjectJSON(ir2)
    const result = validateSB3Project(sb3)
    expect(result.success).toBe(true)
    if (!result.success) throw result.errors

    const buf2 = await exportSB3(sb3, new Map())
    const { project: p2 } = await importSB3(buf2)
    const result2 = validateSB3Project(p2)
    expect(result2.success).toBe(true)
    if (!result2.success) throw result2.errors

    // Re-imported project must retain at least one script per sprite that had scripts
    for (let i = 0; i < p1.targets.length; i++) {
      const n1 = Object.keys(p1.targets[i].blocks).length
      const n2 = Object.keys(p2.targets[i]?.blocks ?? {}).length
      if (n1 > 0) expect(n2).toBeGreaterThan(0)
    }
  })

  it('dsb text is stable under parse + render for supported opcodes', async () => {
    const blocks: Record<string, any> = {
      b1: { opcode: 'event_whenflagclicked', next: 'b2', parent: null, inputs: {}, fields: {}, shadow: false, topLevel: true, x: 0, y: 0 },
      b2: { opcode: 'control_if_else', next: null, parent: 'b1', inputs: { CONDITION: [2, 'b3'], SUBSTACK: [2, 'b4'], SUBSTACK2: [2, 'b5'] }, fields: {}, shadow: false, topLevel: false, x: 0, y: 0 },
      b3: { opcode: 'sensing_touchingobject', next: null, parent: 'b2', inputs: {}, fields: { TOUCHINGOBJECT: ['TOUCHINGOBJECT', 'edge'] }, shadow: false, topLevel: false, x: 0, y: 0 },
      b4: { opcode: 'motion_turnright', next: null, parent: 'b2', inputs: { DEGREES: [1, 15] }, fields: {}, shadow: false, topLevel: false, x: 0, y: 0 },
      b5: { opcode: 'motion_turnleft', next: null, parent: 'b2', inputs: { DEGREES: [1, 15] }, fields: {}, shadow: false, topLevel: false, x: 0, y: 0 }
    }
    const project = { targets: [{ name: 'Sprite1', variables: {}, lists: {}, broadcasts: {}, blocks, comments: {}, costumes: [], sounds: [], currentCostume: 0, volume: 100, layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'on', textToSpeechLanguage: null, x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around', visible: true }], monitors: [], extensions: [], meta: { semver: '3.0.0', vm: '0.2.0', agent: 'Scratch 3.0' } }
    const zip = new JSZip()
    zip.file('project.json', JSON.stringify(project))
    const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
    const { project: p1 } = await importSB3(buf)
    const ir = normalize(p1)
    const dsb1 = toDSL(ir)
    const ir2 = fromDSL(dsb1)
    const dsb2 = toDSL(ir2)
    expect(dsb2).toBe(dsb1)
  })
})
