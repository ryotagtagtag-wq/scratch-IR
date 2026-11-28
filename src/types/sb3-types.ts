// Scratch project.json types + Zod validation schemas
import { z } from 'zod'

export type SB3InputValue = string | number | boolean | SB3Block | SB3Block[] | null

export interface SB3Block {
  opcode: string
  next: string | null
  parent: string | null
  inputs: Record<string, SB3Input>
  fields: Record<string, SB3Field>
  shadow: boolean
  topLevel: boolean
  x?: number
  y?: number
}

export type SB3Input = [number, SB3InputValue]
export type SB3Field = [string, string]

export interface SB3Comment {
  blockId: string | null
  x: number
  y: number
  width: number
  height: number
  minimized: boolean
  text: string
}

export interface SB3Costume {
  name: string
  bitmapResolution: number
  dataFormat: string
  assetId: string
  md5ext: string
  rotationCenterX: number
  rotationCenterY: number
}

export interface SB3Sound {
  name: string
  dataFormat: string
  assetId: string
  md5ext: string
  rate: number
  sampleCount: number
}

export interface SB3Monitor {
  id: string
  mode: string
  opcode: string
  params: Record<string, unknown>
  spriteName: string | null
  value: string | number
  width: number
  height: number
  x: number
  y: number
  visible: boolean
  sliderMin: number
  sliderMax: number
  isDiscrete: boolean
}

export interface SB3Extension {
  name: string
  version: string
}

export interface SB3Meta {
  semver: string
  vm: string
  agent: string
}

export interface SB3Target {
  name: string
  variables: Record<string, [string, string]>
  lists: Record<string, [string, string[]]>
  broadcasts: Record<string, string>
  blocks: Record<string, SB3Block>
  comments: Record<string, SB3Comment>
  costumes: SB3Costume[]
  sounds: SB3Sound[]
  currentCostume: number
  volume: number
  layerOrder: number
  tempo: number
  videoTransparency: number
  videoState: string
  textToSpeechLanguage: string | null
  x: number
  y: number
  size: number
  direction: number
  draggable: boolean
  rotationStyle: string
  visible: boolean
}

export interface SB3Project {
  targets: SB3Target[]
  monitors: SB3Monitor[]
  extensions: SB3Extension[]
  meta: SB3Meta
}

// ---------- Zod schemas ----------

const SB3FieldSchema = z.tuple([z.string(), z.string()])

const SB3InputValueSchema = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    SB3BlockSchema,
    z.array(SB3BlockSchema),
    z.array(z.unknown())
  ])
) as unknown as z.ZodType<SB3InputValue>

const SB3InputSchema = z.tuple([z.number(), SB3InputValueSchema])

const SB3BlockSchema: z.ZodType<SB3Block> = z.object({
  opcode: z.string(),
  next: z.union([z.string(), z.null()]),
  parent: z.union([z.string(), z.null()]),
  inputs: z.record(SB3InputSchema),
  fields: z.record(SB3FieldSchema),
  shadow: z.boolean(),
  topLevel: z.boolean(),
  x: z.number().optional(),
  y: z.number().optional()
})

export const SB3ProjectSchema = z.object({
  targets: z.array(
    z.object({
      name: z.string(),
      variables: z.record(z.tuple([z.string(), z.string()])),
      lists: z.record(z.tuple([z.string(), z.array(z.string())])),
      broadcasts: z.record(z.string()),
      blocks: z.record(SB3BlockSchema),
      comments: z.record(
        z.object({
          blockId: z.union([z.string(), z.null()]),
          x: z.number(),
          y: z.number(),
          width: z.number(),
          height: z.number(),
          minimized: z.boolean(),
          text: z.string()
        })
      ),
      costumes: z.array(
        z.object({
          name: z.string(),
          bitmapResolution: z.number(),
          dataFormat: z.string(),
          assetId: z.string(),
          md5ext: z.string(),
          rotationCenterX: z.number(),
          rotationCenterY: z.number()
        })
      ),
      sounds: z.array(
        z.object({
          name: z.string(),
          dataFormat: z.string(),
          assetId: z.string(),
          md5ext: z.string(),
          rate: z.number(),
          sampleCount: z.number()
        })
      ),
      currentCostume: z.number(),
      volume: z.number(),
      layerOrder: z.number(),
      tempo: z.number(),
      videoTransparency: z.number(),
      videoState: z.string(),
      textToSpeechLanguage: z.union([z.string(), z.null()]),
      x: z.number(),
      y: z.number(),
      size: z.number(),
      direction: z.number(),
      draggable: z.boolean(),
      rotationStyle: z.string(),
      visible: z.boolean()
    })
  ),
  monitors: z.array(
    z.object({
      id: z.string(),
      mode: z.string(),
      opcode: z.string(),
      params: z.record(z.unknown()),
      spriteName: z.union([z.string(), z.null()]),
      value: z.union([z.string(), z.number()]),
      width: z.number(),
      height: z.number(),
      x: z.number(),
      y: z.number(),
      visible: z.boolean(),
      sliderMin: z.number(),
      sliderMax: z.number(),
      isDiscrete: z.boolean()
    })
  ),
  extensions: z.array(z.object({ name: z.string(), version: z.string() })),
  meta: z.object({ semver: z.string(), vm: z.string(), agent: z.string() })
})

export function validateSB3Project(
  data: unknown
): { success: true; data: SB3Project } | { success: false; errors: z.ZodError } {
  const result = SB3ProjectSchema.safeParse(data)
  if (result.success) {
    return { success: true, data: result.data }
  }
  return { success: false, errors: result.error }
}
