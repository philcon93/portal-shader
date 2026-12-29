import type { Variant } from '../settings'
import { fragmentShader as blueFragment, vertexShader } from './blue'
import { fragmentShader as greenFragment } from './green'
import { fragmentShader as redFragment } from './red'

export { vertexShader }

export const fragmentShaders: Record<Variant, string> = {
  red: redFragment,
  blue: blueFragment,
  green: greenFragment,
}
