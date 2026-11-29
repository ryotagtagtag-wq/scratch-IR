// Scratch project.json types + Zod validation schemas
import { z } from 'zod'

// フィールド値: [キー, 値] またはそれ以上の要素、null も許容
const SB3FieldSchema = z.array(z.any())

// 入力値: 文字列/数値/真偽値/null/ブロックオブジェクト/配列
const SB3InputValueSchema = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.object({}),
    z.array(z.object({})),
    z.array(z.any())
  ])
)

const SB3InputSchema = z.array(z.any())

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
      variables: z.record(z.array(z.any())),
      lists: z.record(z.array(z.any())),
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
          bitmapResolution: z.number().optional(),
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
      tempo: z.number().optional(),
      videoTransparency: z.number().optional(),
      videoState: z.string().optional(),
      textToSpeechLanguage: z.union([z.string(), z.null()]).optional(),
      x: z.number().optional(),
      y: z.number().optional(),
      size: z.number().optional(),
      direction: z.number().optional(),
      draggable: z.boolean().optional(),
      rotationStyle: z.string().optional(),
      visible: z.boolean().optional()
    })
  ),
  monitors: z.array(
    z.object({
      id: z.string(),
      mode: z.string(),
      opcode: z.string(),
      params: z.record(z.unknown()),
      spriteName: z.union([z.string(), z.null()]),
      value: z.any(),
      width: z.number(),
      height: z.number(),
      x: z.number(),
      y: z.number(),
      visible: z.boolean(),
      sliderMin: z.number().optional(),
      sliderMax: z.number().optional(),
      isDiscrete: z.boolean().optional()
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
