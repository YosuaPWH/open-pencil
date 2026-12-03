import type { SceneNode } from '@open-pencil/scene-graph'
import { createComponentPropertyId } from '@open-pencil/scene-graph/components'
import { buildVariantName } from '@open-pencil/scene-graph/variant-name'

import type { PenNode, PenOverride } from './schema'

function variantAxes(set: PenNode): Record<string, string[]> {
  if (typeof set.reusable !== 'object') return {}
  return Object.fromEntries(
    Object.entries(set.reusable).flatMap(([name, values]) =>
      Array.isArray(values) ? [[name, values]] : []
    )
  )
}

function variantValues(variant: PenNode): Record<string, string> {
  if (typeof variant.reusable !== 'object') return {}
  return Object.fromEntries(
    Object.entries(variant.reusable).flatMap(([name, value]) =>
      typeof value === 'string' ? [[name, value]] : []
    )
  )
}

/** The first reusable layers encountered under a set, in document order. */
function* members(nodes: readonly PenNode[]): Iterable<PenNode> {
  for (const node of nodes) {
    if (node.type === 'variants') continue
    if (node.reusable) yield node
    else if (node.children) yield* members(node.children)
  }
}

/** A ref selects the first matching variant. An omitted selection uses the first axis value. */
export function referencedComponent(
  ref: PenOverride,
  components: ReadonlyMap<string, PenNode>
): PenNode | undefined {
  const target = ref.ref ? components.get(ref.ref) : undefined
  if (target?.type !== 'variants') return target
  const defaults = Object.fromEntries(
    Object.entries(variantAxes(target)).map(([name, values]) => [name, values[0]])
  )
  const selection = { ...defaults, ...ref.variant }
  for (const variant of members(target.children ?? [])) {
    const values = variantValues(variant)
    if (Object.entries(values).every(([name, value]) => selection[name] === value)) return variant
  }
  return undefined
}

export function applyVariantMetadata(node: SceneNode, pen: PenNode): void {
  if (node.type === 'COMPONENT_SET') {
    node.componentPropertyDefinitions = Object.entries(variantAxes(pen)).map(([name, values]) => ({
      id: createComponentPropertyId(),
      type: 'VARIANT',
      name,
      defaultValue: values[0] ?? '',
      variantOptions: [...values]
    }))
  } else if (node.type === 'COMPONENT' && typeof pen.reusable === 'object') {
    const values = variantValues(pen)
    node.componentPropertyValues = values
    if (pen.name === undefined) node.name = buildVariantName(values) || node.name
  }
}
