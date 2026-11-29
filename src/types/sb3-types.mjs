// Scratch project.json types + Zod validation schemas
import { z } from 'zod'

const SB3FieldSchema = z.tuple([z.string(), z.string()])

const SB3InputValueSchema = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.object({}),
    z.array(z.object({})),
    z.array(z.unknown())
  ])
)

const SB3InputSchema = z.tuple([z.number(), SB3InputValueSchema])

const SB3BlockSchema = z.object({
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
  data
) {
  const result = SB3ProjectSchema.safeParse(data)
  if (result.success) {
    return { success: true, data: result.data }
  }
  return { success: false, errors: result.error }
}
