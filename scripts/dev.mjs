/**
 * `npm run dev`: druxt-inspect against a Drupal, with nothing to set up.
 *
 * When DRUXT_BASE_URL or --baseUrl names a Drupal, the command reads it.
 * With neither, this starts decoupled-drupal-mock's Umami preset on a free
 * port of this machine, runs the command against it and stops it after.
 * Arguments go to druxt-inspect: `npm run dev -- schema node--recipe`.
 * With none, the recording has a tour: see tour.mjs. A Drupal of your own has
 * different content, so it gets the list of resource types.
 */
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { tour } from './tour.mjs'

const { parseArgs } = createRequire(import.meta.url)('../src/args.js')

const BIN = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../bin/druxt-inspect.js',
)

/**
 * Whether the arguments or the environment name a Drupal.
 *
 * @param {string[]} argv - druxt-inspect's arguments.
 * @param {Record<string, string | undefined>} env - The environment.
 * @returns {boolean} True when one is named.
 */
export const namesDrupal = (argv, env) => {
  if (String(env.DRUXT_BASE_URL || '').trim()) return true
  try {
    return Boolean(parseArgs(argv).options.baseUrl)
  } catch {
    // druxt-inspect reports what is wrong with the arguments.
    return false
  }
}

/**
 * Starts the Umami mock.
 *
 * @returns {Promise<{ url: string, close: () => Promise<void> }>} Its
 *   address, and how to stop it.
 */
const mock = async () => {
  const { createDrupal } = await import('decoupled-drupal-mock')
  const { listen } = await import('decoupled-drupal-mock/serve')
  const { default: umami } = await import('decoupled-drupal-mock-umami')
  return listen(createDrupal(umami()), 0, '127.0.0.1', { rebase: true })
}

/**
 * Runs druxt-inspect and waits for it.
 *
 * @param {string[]} argv - Its arguments.
 * @param {Record<string, string | undefined>} env - Its environment.
 * @param {object} [options] - How to run it.
 * @param {import('node:child_process').StdioOptions} [options.stdio] - Its
 *   terminal.
 * @param {AbortSignal} [options.signal] - What stops it.
 * @returns {Promise<number>} Its exit code.
 */
export const inspect = (argv, env, { stdio = 'inherit', signal } = {}) =>
  new Promise((done) => {
    const child = spawn(process.execPath, [BIN, ...argv], {
      env,
      stdio,
      signal,
    })
    // A command that is stopped gives an error first, and exits after it.
    child.on('error', ({ name }) => name === 'AbortError' || done(1))
    child.on('exit', (code) => done(code === null ? 1 : code))
  })

const main = async () => {
  const argv = process.argv.slice(2)
  if (namesDrupal(argv, process.env)) {
    return inspect(argv.length ? argv : ['types'], process.env)
  }

  const drupal = await mock()
  try {
    const env = { ...process.env, DRUXT_BASE_URL: drupal.url }
    if (argv.length) return await inspect(argv, env)
    // The tour reads the keyboard, so the command it runs doesn't.
    return await tour((args, signal) =>
      inspect(args, env, { stdio: ['ignore', 'inherit', 'inherit'], signal }),
    )
  } finally {
    await drupal.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main()
}
