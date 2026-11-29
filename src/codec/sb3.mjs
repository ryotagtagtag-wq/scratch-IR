// SB3 import/export with deterministic output
import JSZip from '@turbowarp/jszip'

export class SB3Bundle {
  constructor(project, assets) {
    this.project = project
    this.assets = assets
  }
}

export async function importSB3(buffer) {
  const zip = await JSZip.loadAsync(buffer)
  const projectJson = zip.file('project.json')
  if (!projectJson) {
    throw new Error('project.json not found in .sb3 file')
  }
  const jsonStr = await projectJson.async('string')
  const project = JSON.parse(jsonStr)

  const assets = new Map()
  for (const [filename, file] of Object.entries(zip.files)) {
    if (filename === 'project.json' || file.dir) continue
    const data = await file.async('arraybuffer')
    assets.set(filename, Buffer.from(data))
  }
  return { project, assets }
}

export async function exportSB3(project, assets) {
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
  })
}

export function extractAssets(buffer) {
  return importSB3(buffer).then(({ assets }) => assets)
}

function deterministicStringify(obj) {
  const seen = new WeakSet()
  return JSON.stringify(obj, (key, value) => {
    if (value && typeof value === 'object') {
      if (seen.has(value)) return '[Circular]'
      seen.add(value)
      if (Array.isArray(value)) return value
      const sorted = {}
      for (const k of Object.keys(value).sort()) {
        sorted[k] = value[k]
      }
      return sorted
    }
    return value
  })
}
