import { describe, expect, test } from 'bun:test'

import { parsePenFile } from '@open-pencil/pen'
import { FIXTURES } from '@open-pencil/test-support/paths'
async function loadFixture(name: string): Promise<string> {
  return Bun.file(`${FIXTURES}/${name}`).text()
}

describe('parsePenFile', () => {
  test('imports variables and theme modes', async () => {
    const graph = parsePenFile(await loadFixture('pencil_simple.pen'))
    const collections = [...graph.variableCollections.values()]

    expect(collections.length).toBe(1)
    expect(collections[0].modes.map((mode) => mode.name)).toEqual(['Light', 'Dark'])
    expect(graph.variables.size).toBeGreaterThan(0)
  })

  test('maps reusable frames to components', async () => {
    const graph = parsePenFile(await loadFixture('pencil_button.pen'))
    const components = [...graph.getAllNodes()].filter((node) => node.type === 'COMPONENT')

    expect(components.length).toBeGreaterThan(0)
    expect(components[0]?.name).toContain('Button')
  })

  test('imports pen.dev 2.26 component sets and resolves their default and selected variants', () => {
    const graph = parsePenFile(
      JSON.stringify({
        version: '2.26',
        children: [
          {
            type: 'page',
            id: 'page',
            children: [
              {
                type: 'variants',
                id: 'button',
                name: 'Button',
                reusable: { Tone: ['Primary', 'Secondary'], Size: ['Small', 'Large'] },
                children: [
                  {
                    type: 'frame',
                    id: 'secondary',
                    reusable: { Tone: 'Secondary' },
                    width: 130,
                    height: 30
                  },
                  {
                    type: 'frame',
                    id: 'primary',
                    reusable: { Tone: 'Primary', Size: 'Small' },
                    width: 100,
                    height: 30
                  }
                ]
              },
              { type: 'ref', id: 'default', ref: 'button' },
              { type: 'ref', id: 'chosen', ref: 'button', variant: { Tone: 'Secondary' } },
              {
                type: 'ref',
                id: 'wildcard',
                ref: 'button',
                variant: { Tone: 'Secondary', Size: 'Large' }
              },
              { type: 'ref', id: 'direct', ref: 'secondary' }
            ]
          }
        ]
      })
    )

    expect(graph.getNode('button')).toMatchObject({
      type: 'COMPONENT_SET',
      childIds: ['secondary', 'primary'],
      layoutMode: 'HORIZONTAL',
      primaryAxisSizing: 'HUG',
      counterAxisSizing: 'HUG',
      componentPropertyDefinitions: [
        {
          name: 'Tone',
          type: 'VARIANT',
          defaultValue: 'Primary',
          variantOptions: ['Primary', 'Secondary']
        },
        { name: 'Size', type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small', 'Large'] }
      ]
    })
    expect(graph.getNode('secondary')).toMatchObject({
      type: 'COMPONENT',
      componentPropertyValues: { Tone: 'Secondary' }
    })
    for (const id of ['chosen', 'wildcard', 'direct']) {
      expect(graph.getNode(id)).toMatchObject({
        type: 'INSTANCE',
        componentId: 'secondary',
        width: 130
      })
    }
    expect(graph.getNode('default')).toMatchObject({
      type: 'INSTANCE',
      componentId: 'primary',
      width: 100
    })
  })

  test('maps path geometry to vector nodes', async () => {
    const graph = parsePenFile(await loadFixture('pencil_button.pen'))
    const vectors = [...graph.getAllNodes()].filter((node) => node.type === 'VECTOR')

    expect(vectors.length).toBeGreaterThan(0)
    expect(vectors.some((node) => (node.vectorNetwork?.vertices.length ?? 0) > 0)).toBe(true)
  })
})
