#!/usr/bin/env node
import { Command } from 'commander'
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { importSB3, exportSB3 } from '../codec/sb3.js'
import { normalize } from '../codec/normalize.js'
import { buildProjectJSON } from '../codec/build-project-json.js'
import { toDSL, fromDSL } from '../parser/index.js'
import { validateSB3Project } from '../types/sb3-types.js'

const program = new Command()
program.name('scratch-ir').version('0.1.0').description('Scratch .sb3 <-> .dsb IR compiler')

function assetsDirFor(dsbPath: string): string {
  return dsbPath.replace(/\.dsb$/i, '_assets')
}

async function saveAssets(dir: string, assets: Map<string, Buffer>): Promise<void> {
  await mkdir(dir, { recursive: true })
  for (const [filename, data] of assets) {
    await writeFile(join(dir, filename), data)
  }
}

async function loadAssets(dir: string): Promise<Map<string, Buffer>> {
  const assets = new Map<string, Buffer>()
  try {
    await stat(dir)
  } catch {
    return assets
  }
  const files = await readdir(dir)
  for (const file of files) {
    const full = join(dir, file)
    const st = await stat(full)
    if (st.isFile()) {
      assets.set(file, await readFile(full))
    }
  }
  return assets
}

program
  .command('import')
  .argument('<input>', 'input .sb3 file')
  .option('-o, --output <output>', 'output .dsb file')
  .action(async (input, opts) => {
    const buf = await readFile(input)
    const { project, assets } = await importSB3(buf)
    const ir = normalize(project)
    const dsb = toDSL(ir)
    const out = opts.output || input.replace(/\.sb3$/i, '.dsb')
    await writeFile(out, dsb, 'utf-8')
    await saveAssets(assetsDirFor(out), assets)
    console.log(`imported ${input} -> ${out} (${assets.size} assets)`)
  })

program
  .command('export')
  .argument('<input>', 'input .dsb file')
  .option('-o, --output <output>', 'output .sb3 file')
  .action(async (input, opts) => {
    const dsb = await readFile(input, 'utf-8')
    const ir = fromDSL(dsb)
    const sb3 = buildProjectJSON(ir)
    const assets = await loadAssets(assetsDirFor(input))
    const buf = await exportSB3(sb3, assets)
    const out = opts.output || input.replace(/\.dsb$/i, '.sb3')
    await writeFile(out, buf)
    console.log(`exported ${input} -> ${out} (${assets.size} assets)`)
  })

program
  .command('validate')
  .argument('<file>', '.dsb or .sb3 file')
  .action(async (file) => {
    if (file.endsWith('.sb3')) {
      const buf = await readFile(file)
      const { project } = await importSB3(buf)
      const result = validateSB3Project(project)
      if (result.success) {
        console.log(`valid .sb3: ${file} (${project.targets.length} targets)`)
      } else {
        console.error(`invalid .sb3: ${file}`)
        console.error(result.errors.message)
        process.exit(1)
      }
    } else {
      const dsb = await readFile(file, 'utf-8')
      try {
        fromDSL(dsb)
        console.log(`valid .dsb: ${file}`)
      } catch (err) {
        console.error(`invalid .dsb: ${file}`)
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    }
  })

program.parseAsync(process.argv).catch((err) => {
  console.error(err instanceof Error ? err.message : String(err))
  process.exit(1)
})
