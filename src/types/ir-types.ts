// Intermediate representation (IR) used by the .dsb text format — flat SB3-like block graph
export type IRInputValue = string | number | boolean | null | IRInputValue[] | IRBlock

export interface IRBlock {
  id: string
  opcode: string
  inputs: Record<string, IRInput>
  fields: Record<string, IRField>
  next: string | null
  parent: string | null
  topLevel: boolean
  shadow: boolean
  x?: number
  y?: number
}

export type IRInput = [number, IRInputValue]
export type IRField = [string, string]

export interface IRTarget {
  name: string
  variables: Record<string, [string, string]>
  lists: Record<string, [string, string[]]>
  broadcasts: Record<string, string>
  blocks: Record<string, IRBlock>
  scriptRoots: string[]
  comments: IRComment[]
  costumes: IRCostume[]
  sounds: IRSound[]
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

export interface IRComment {
  blockId: string | null
  x: number
  y: number
  width: number
  height: number
  minimized: boolean
  text: string
}

export interface IRCostume {
  name: string
  bitmapResolution: number
  dataFormat: string
  assetId: string
  md5ext: string
  rotationCenterX: number
  rotationCenterY: number
}

export interface IRSound {
  name: string
  dataFormat: string
  assetId: string
  md5ext: string
  rate: number
  sampleCount: number
}

export interface IRMonitor {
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

export interface IRExtension {
  name: string
  version: string
}

export interface IRMeta {
  semver: string
  vm: string
  agent: string
}

export interface IRProject {
  targets: IRTarget[]
  monitors: IRMonitor[]
  extensions: IRExtension[]
  meta: IRMeta
}
