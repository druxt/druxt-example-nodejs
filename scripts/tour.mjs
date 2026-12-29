/**
 * What `npm run dev` shows when it is given no command: five steps to try, in
 * order, with room to type any other command.
 */
import { createInterface } from 'node:readline'

/** The steps: the command, what it is for, and what to notice in its output. */
export const STEPS = [
  {
    title: 'List some recipes',
    command: 'sample node--recipe --limit 3',
    after: 'DruxtClient asked Drupal for three recipes, over JSON:API.',
    code: 'src/commands/sample.js',
  },
  {
    title: 'Write a Vue component for the recipe card',
    command: 'stubs node--recipe --mode card',
    after:
      "It has a slot for each field on Drupal's recipe card. Add --output components/ to save it.",
    code: 'src/commands/stubs.js',
  },
  {
    title: 'See the settings it was written from',
    command: 'schema node--recipe --mode card',
    after:
      "DruxtSchema read these from Drupal's Manage display page for the recipe card.",
    code: 'src/commands/schema.js',
  },
  {
    title: "List the site's Views",
    command: 'views',
    after:
      'Each View has its displays under it. A site can ask for any of them.',
    code: 'src/commands/views.js',
  },
  {
    title: 'List everything Drupal shares',
    command: 'types',
    after:
      'Try one of these names in a command, such as: sample node--article --limit 5',
    code: 'src/commands/types.js',
  },
]

const styled = (on) => ({
  bold: (text) => (on ? `\u001b[1m${text}\u001b[0m` : text),
  dim: (text) => (on ? `\u001b[2m${text}\u001b[0m` : text),
})

/**
 * The first thing on the screen.
 *
 * @param {object} [options] - How to write it.
 * @param {string} [options.prefix] - What goes before each command.
 * @param {boolean} [options.color] - Whether the terminal has styles.
 * @returns {string} The introduction and the steps.
 */
export const welcome = ({ prefix = '', color = false } = {}) => {
  const { bold, dim } = styled(color)
  return [
    '',
    bold('Druxt in plain Node.js'),
    '',
    "This reads a Drupal site with Druxt's clients, without Vue, Nuxt or a browser.",
    "The site is a recording of Umami, Drupal's demo site, so there is no setup.",
    '',
    ...STEPS.flatMap(({ title, command }, index) => [
      `  ${bold(index + 1)}  ${title}`,
      `     ${dim(prefix + command)}`,
    ]),
    '',
  ].join('\n')
}

/**
 * Splits a line into arguments, keeping quoted text and escaped characters
 * whole. In double quotes, a backslash only escapes a quote or a backslash.
 *
 * @param {string} line - The line.
 * @returns {string[]} The arguments.
 */
const split = (line) =>
  (line.match(/(?:\\.|"(?:\\.|[^"\\])*"|'[^']*'|[^\s])+/g) || []).map((word) =>
    word.replace(
      /\\(.)|"((?:\\.|[^"\\])*)"|'([^']*)'/g,
      (_, escaped, double, single) =>
        escaped ?? double?.replace(/\\(["\\])/g, '$1') ?? single,
    ),
  )

/**
 * Reads what was typed.
 *
 * @param {string} text - The line.
 * @param {number} next - The step Enter runs, from 0.
 * @returns {{ quit?: boolean, step?: number, args?: string[] }} What to do.
 */
export const read = (text, next) => {
  const line = text
    .trim()
    // As the README writes it, for anyone who pastes a whole command.
    .replace(/^(?:npm run dev(?: --)?|druxt-inspect)(?=\s|$)/, '')
    .trim()
  if (/^(?:q|quit|exit)$/i.test(line)) return { quit: true }
  if (!line) {
    return next < STEPS.length ? { step: next } : { args: ['--help'] }
  }
  if (/^\d+$/.test(line) && STEPS[line - 1]) return { step: line - 1 }
  return { args: line === 'help' ? ['--help'] : split(line) }
}

/**
 * Shows the steps, then runs what is asked for until told to stop. Where
 * nobody can type, it shows the steps as commands to copy and runs the first.
 *
 * @param {(args: string[], signal?: AbortSignal) => Promise<number>} run - Runs
 *   druxt-inspect, until the signal stops it.
 * @param {object} [streams] - The terminal.
 * @param {NodeJS.ReadStream} [streams.input] - Where the answers come from.
 * @param {NodeJS.WriteStream} [streams.output] - Where the tour is written.
 * @returns {Promise<number>} The exit code.
 */
export const tour = async (
  run,
  { input = process.stdin, output = process.stdout } = {},
) => {
  const color = Boolean(output.isTTY) && !process.env.NO_COLOR
  const { bold, dim } = styled(color)
  const say = (text) => output.write(`${text}\n`)

  if (!input.isTTY) {
    say(welcome({ prefix: 'npm run dev -- ', color }))
    say(dim(`$ ${STEPS[0].command}`))
    return run(STEPS[0].command.split(' '))
  }

  const lines = createInterface({ input, output, prompt: '> ' })
  // One typed while a command runs waits its turn. The end of the input closes
  // the terminal, and a null then ends the tour.
  const typed = []
  let wake = () => {}
  const add = (line) => {
    typed.push(line)
    wake()
  }
  lines.on('line', add)
  lines.once('close', () => add(null))
  // Ctrl+C stops the command that is running, and drops the ones waiting.
  const stop = new AbortController()
  lines.once('SIGINT', () => {
    stop.abort()
    typed.length = 0
    lines.close()
  })
  const ask = async () => {
    if (!typed.length) {
      lines.prompt()
      await new Promise((done) => (wake = done))
    }
    return typed.shift()
  }

  say(welcome({ color }))
  let next = 0
  for (;;) {
    say(
      next < STEPS.length
        ? `Press ${bold('Enter')} for step ${next + 1}, or type a number or a command. ${dim('help lists them, q stops.')}`
        : `That was the last step. Type a number or a command. ${dim('help lists them, q stops.')}`,
    )
    const answer = await ask()
    if (answer === null) break
    const { quit, step, args } = read(answer, next)
    if (quit) break
    const chosen = STEPS[step]
    if (chosen) say(`\n${bold(chosen.title)}\n${dim(`$ ${chosen.command}`)}\n`)
    const code = await run(
      chosen ? chosen.command.split(' ') : args,
      stop.signal,
    )
    if (stop.signal.aborted) break
    if (chosen && code === 0) {
      say(`\n${chosen.after}\n${dim(`Code: ${chosen.code}`)}`)
      next = step + 1
    }
    say('')
  }
  lines.close()
  say(`\nTo come back: ${bold('npm run dev')}`)
  return 0
}
