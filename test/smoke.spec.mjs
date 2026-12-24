// druxt-inspect against the Umami mock, as `npm run dev` runs it: a real
// HTTP server answers, where the Jest suite replays recorded files.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { namesDrupal } from '../scripts/dev.mjs'

const DEV = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../scripts/dev.mjs',
)
const run = promisify(execFile)

// No Drupal named, whatever the shell running the tests has set.
const env = { ...process.env, DRUXT_BASE_URL: '' }
const inspect = async (...args) =>
  (await run(process.execPath, [DEV, ...args], { env })).stdout

test('a Drupal is named by the variable or by the option', () => {
  assert.equal(namesDrupal(['types'], {}), false)
  assert.equal(namesDrupal(['types'], { DRUXT_BASE_URL: ' ' }), false)
  assert.equal(
    namesDrupal(['types'], { DRUXT_BASE_URL: 'https://cms.example.com' }),
    true,
  )
  assert.equal(
    namesDrupal(['types', '--baseUrl', 'https://cms.example.com'], {}),
    true,
  )
  assert.equal(namesDrupal(['-b=https://cms.example.com'], {}), true)
  // After --, it is an argument and not the option.
  assert.equal(namesDrupal(['types', '--', '--baseUrl'], {}), false)
  assert.equal(namesDrupal(['--nope'], {}), false)
})

test('with no arguments, it lists the resource types', async () => {
  const out = await inspect()
  assert.match(out, /^node--recipe\s+\/en\/jsonapi\/node\/recipe$/m)
  assert.match(out, /^node--article\s/m)
})

test('schema prints a display mode of a resource type', async () => {
  const { view } = JSON.parse(await inspect('schema', 'node--recipe', '--json'))
  assert.equal(view.id, 'node--recipe--default--view')
  assert.ok(view.fields.some((field) => field.id === 'field_ingredients'))
})

test('sample reads entities', async () => {
  const out = await inspect('sample', 'node--recipe', '--limit', '2')
  assert.match(out, /^2 of node--recipe/m)
  assert.match(out, /^[0-9a-f-]{36}\s+en\s+\S/m)
})

test('views lists the views and their displays', async () => {
  const out = await inspect('views')
  assert.match(out, /^recipes\s+Recipes$/m)
})

test('stubs writes a Druxt Entity wrapper for a display mode', async () => {
  const out = await inspect('stubs', 'node--recipe', '--mode', 'card')
  assert.match(out, /DruxtEntityNodeRecipeCard\.vue/)
  assert.match(out, /<slot name="field_difficulty" \/>/)
})

test('a command that fails exits with its code', async () => {
  await assert.rejects(inspect('schema'), (error) => error.code === 1)
})
