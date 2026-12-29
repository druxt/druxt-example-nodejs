'use strict'

const { buildStub, renderStubs, stubs } = require('../src/commands/stubs')
const { clients } = require('./setup')

describe('stubs command', () => {
  test('generates a named wrapper stub with a slot per schema field', async () => {
    const data = await stubs(clients, 'node--recipe', { mode: 'default' })

    expect(data.files).toHaveLength(1)
    const file = data.files[0]
    expect(file.filename).toBe('druxt/entity/node/recipe/Default.vue')
    expect(file.contents).toContain('<slot name="field_media_image" />')
    expect(file.contents).toContain('<slot name="field_ingredients" />')
    expect(file.contents).toContain(
      "import { DruxtEntityMixin } from 'druxt-entity'",
    )
    expect(file.contents).toContain("name: 'DruxtEntityNodeRecipeDefault'")
  })

  test('renders file blocks for stdout', async () => {
    const data = await stubs(clients, 'node--recipe', { mode: 'default' })
    const out = renderStubs(data)
    expect(out).toContain('# druxt/entity/node/recipe/Default.vue')
    expect(out).toContain('<template>')
  })

  test('throws with available modes when the mode has no view schema', async () => {
    await expect(
      stubs(clients, 'node--recipe', { mode: 'nope' }),
    ).rejects.toThrow(
      "No 'nope' view schema for node--recipe. Available modes:",
    )
  })

  test('offers only the modes that have a view display', async () => {
    const schema = {
      getSchemaById: async () => false,
      getDisplayIds: async () =>
        new Set(['user--user--default--view', 'user--user--register--form']),
    }
    await expect(
      stubs({ schema }, 'user--user', { mode: 'register' }),
    ).rejects.toThrow(/Available modes: default\.$/)
  })

  test('names the permission when Drupal lists no displays', async () => {
    await expect(stubs(clients, 'node--recipe2')).rejects.toThrow(
      "'access druxt resources' permission",
    )
  })

  test('a label cannot end the comment it is written in', () => {
    const contents = buildStub({
      id: 'node--recipe--default--view',
      config: { entityType: 'node', bundle: 'recipe', mode: 'default' },
      fields: [
        { id: 'field_a', label: { text: 'Prep --> cook <b>' }, type: 'x--!>' },
      ],
    })
    expect(contents).toContain('<!-- Prep - cook b (x-!) -->')
    expect(contents).toContain('<slot name="field_a" />')
    expect(contents.match(/-->/g)).toHaveLength(1)
  })
})
