/**
 * `npm run dev`: druxt-inspect against a Drupal, with nothing to set up.
 *
 * When DRUXT_BASE_URL or --baseUrl names a Drupal, the command reads it.
 * With neither, this starts decoupled-drupal-mock's Umami preset on a free
 * port of this machine, runs the command against it and stops it after.
 * Arguments go to druxt-inspect: `npm run dev -- schema node--recipe`.
 * With none, it lists the resource types.
 */
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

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
 * @returns {Promise<number>} Its exit code.
 */
const inspect = (argv, env) =>
  new Promise((done) => {
    const child = spawn(process.execPath, [BIN, ...argv], {
      env,
      stdio: 'inherit',
    })
    child.on('error', () => done(1))
    child.on('exit', (code) => done(code === null ? 1 : code))
  })

const main = async () => {
  const argv = process.argv.slice(2)
  const args = argv.length ? argv : ['types']
  if (namesDrupal(args, process.env)) return inspect(args, process.env)

  const drupal = await mock()
  try {
    return await inspect(args, { ...process.env, DRUXT_BASE_URL: drupal.url })
  } finally {
    await drupal.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main()
}
