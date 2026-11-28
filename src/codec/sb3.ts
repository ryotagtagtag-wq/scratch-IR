// SB3 import/export with deterministic output
import JSZip from '@turbowarp/jszip'
import type { SB3Project } from '../types/sb3-types.js'

export interface SB3Bundle {
  project: SB3Project
  assets: Map<string, Buffer>
}

export async function importSB3(buffer: Buffer): Promise<SB3Bundle> {
  const zip = await JSZip.loadAsync(buffer)
  const projectJson = zip.file('project.json')
  if (!projectJson) {
    throw new Error('project.json not found in .sb3 file')
  }
  const jsonStr = await projectJson.async('string')
  const project = JSON.parse(jsonStr) as SB3Project

  const assets = new Map<string, Buffer>()
  for (const [filename, file] of Object.entries(zip.files)) {
    if (filename === 'project.json' || file.dir) continue
    const data = await file.async('arraybuffer')
    assets.set(filename, Buffer.from(data))
  }
  return { project, assets }
}

export async function exportSB3(project: SB3Project, assets: Map<string, Buffer>): Promise<Buffer> {
  const zip = new JSZip()
  zip.file('project.json', deterministicStringify(project))
  const sortedAssets = Array.from(assets.entries()).sort(([a], [b]) => a.localeCompare(b))
  for (const [filename, data] of sortedAssets) {
    zip.file(filename, data)
  }
  return zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  }) as Promise<Buffer>
}

export function extractAssets(buffer: Buffer): Promise<Map<string, Buffer>> {
  return importSB3(buffer).then(({ assets }) => assets)
}

function deterministicStringify(obj: unknown): string {
  const seen = new WeakSet<object>()
  return JSON.stringify(obj, (key, value) => {
    if (value && typeof value === 'object') {
      if (seen.has(value)) return '[Circular]'
      seen.add(value)
      if (Array.isArray(value)) return value
      const sorted: Record<string, unknown> = {}
      for (const k of Object.keys(value).sort()) {
        sorted[k] = (value as Record<string, unknown>)[k]
      }
      return sorted
    }
    return value
  })
}
