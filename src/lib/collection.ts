export type Edition = {
  id: number
  assigned: boolean
  owner: string
  published: boolean
  price: number
  k?: number
  line?: string
  title?: string
  source?: string
  topic?: string
  traits?: Record<string, number>
  format?: string
  rank?: number
  score?: number
  parts?: number[]
}
export type Inventory = {
  cards: Edition[]
  remaining: number[]
  sale: boolean
  creator: string | null
}
export const number = (n: number) => '#' + String(n).padStart(4, '0')
export * from './catalogue.js'
