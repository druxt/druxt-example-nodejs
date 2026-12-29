// druxt-inspect against the Umami mock, as `npm run dev` runs it: a real
// HTTP server answers, where the Jest suite replays recorded files.
import assert from 'node:assert/strict'
import { ChildProcess, execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { PassThrough } from 'node:stream'
import { promisify } from 'node:util'

import { inspect as start, namesDrupal } from '../scripts/dev.mjs'
import { STEPS, read, tour } from '../scripts/tour.mjs'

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

test('with no arguments and nobody to type, it shows the steps and runs the first', async () => {
  const out = await inspect()
  for (const { command } of STEPS) {
    assert.ok(out.includes(`npm run dev -- ${command}\n`), command)
  }
  assert.match(out, /^3 of node--recipe/m)
})

test('every step of the tour works', async () => {
  for (const { command, code } of STEPS) {
    assert.ok(existsSync(resolve(dirname(DEV), '..', code)), code)
    assert.ok(await inspect(...command.split(' ')), command)
  }
})

test('the tour reads a step, a command and a whole command line', () => {
  assert.deepEqual(read('', 0), { step: 0 })
  assert.deepEqual(read(' 3 ', 0), { step: 2 })
  assert.deepEqual(read('q', 0), { quit: true })
  assert.deepEqual(read('', STEPS.length), { args: ['--help'] })
  assert.deepEqual(read('help', 0), { args: ['--help'] })
  assert.deepEqual(read('9', 0), { args: ['9'] })
  assert.deepEqual(read('npm run dev -- sample  node--page', 0), {
    args: ['sample', 'node--page'],
  })
  assert.deepEqual(read(`stubs --output "my components" 'a b' c\\ d ""`, 0), {
    args: ['stubs', '--output', 'my components', 'a b', 'c d', ''],
  })
  assert.deepEqual(read(String.raw`stubs "my \"cool\" parts" "C:\out"`, 0), {
    args: ['stubs', 'my "cool" parts', String.raw`C:\out`],
  })
  assert.deepEqual(read(`sample "node--page`, 0), {
    args: ['sample', '"node--page'],
  })
})

test('the tour goes step by step, and keeps its place after a mistake', async () => {
  const input = Object.assign(new PassThrough(), { isTTY: true })
  const output = new PassThrough()
  const ran = []
  input.end('\nnope\n\nviews\n')
  const code = await tour(
    async (args) => {
      ran.push(args.join(' '))
      return args[0] === 'nope' ? 1 : 0
    },
    { input, output },
  )
  assert.equal(code, 0)
  assert.deepEqual(ran, [STEPS[0].command, 'nope', STEPS[1].command, 'views'])
  const out = String(output.read())
  assert.ok(out.includes(STEPS[0].after))
  assert.match(out, /for step 3/)
})

test('types lists the resource types', async () => {
  const out = await inspect('types')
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
  assert.match(out, /^# druxt\/entity\/node\/recipe\/Card\.vue$/m)
  assert.match(out, /<slot name="field_difficulty" \/>/)
})

test('stubs saves a wrapper at the path that is its component name', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'druxt-inspect-'))
  t.after(() => rm(dir, { recursive: true }))
  await inspect('stubs', 'node--recipe', '--mode', 'card', '--output', dir)
  assert.match(
    await readFile(join(dir, 'druxt/entity/node/recipe/Card.vue'), 'utf8'),
    /name: 'DruxtEntityNodeRecipeCard'/,
  )
})

test('a command that fails exits with its code', async () => {
  await assert.rejects(inspect('schema'), (error) => error.code === 1)
})

test('Ctrl+C stops the running step and drops the lines after it', async () => {
  const terminal = () => Object.assign(new PassThrough(), { isTTY: true })
  const input = terminal()
  const ran = []
  input.write('\r')
  const code = await tour(
    (args, signal) => {
      ran.push(args[0])
      return new Promise((done) => {
        signal.addEventListener('abort', () => done(1))
        input.write('views\r')
        input.write('\u0003')
      })
    },
    { input, output: terminal() },
  )
  assert.equal(code, 0)
  assert.deepEqual(ran, ['sample'])
})

test('a stopped command has exited before the site it reads closes', async (t) => {
  const spawned = t.mock.method(ChildProcess.prototype, 'spawn')
  const stop = new AbortController()
  const code = start(['types'], env, { stdio: 'ignore', signal: stop.signal })
  stop.abort()
  assert.equal(await code, 1)
  assert.equal(spawned.mock.calls[0].this.signalCode, 'SIGTERM')
})
