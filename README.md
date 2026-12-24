# Druxt example: Node.js

`druxt-inspect` is a command-line tool that reads a Drupal JSON:API backend with [Druxt](https://druxtjs.org)'s clients, `DruxtClient` and `DruxtSchema`, in plain Node.js. There is no Vue, no Nuxt and no browser.

[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-nodejs/tree/1.0.x)

## What it shows

- `DruxtClient` from `druxt` and `DruxtSchema` from `druxt-schema`, used from a script. `src/index.js` creates both.
- Druxt's schemas put to use: `stubs` writes a Druxt Entity wrapper component from a display mode's fields.
- Tests that need no backend. The Jest suite gives the clients an axios instance that replays recorded responses.

## Run it

```bash
npm install
npm run dev
```

`npm run dev` runs `druxt-inspect`, and its arguments follow `--`. With none, it lists the resource types. It needs Node.js 18 or later.

```bash
npm run dev -- schema node--recipe --mode card
npm run dev -- sample node--recipe --limit 5
npm run dev -- views
npm run dev -- stubs node--recipe --mode card --output components/
```

With no Drupal named, `npm run dev` starts [decoupled-drupal-mock](https://www.npmjs.com/package/decoupled-drupal-mock) with its Umami preset, a recording of Drupal's demo site, reads that and stops it.

## Read a real Drupal

Set `DRUXT_BASE_URL`, or pass `--baseUrl`, with the address of a Drupal site that has the [Druxt module](https://www.drupal.org/project/druxt):

```bash
DRUXT_BASE_URL=https://cms.example.com npm run dev -- types
node bin/druxt-inspect.js types --baseUrl https://cms.example.com
```

## Commands

```text
Usage: druxt-inspect [options] <command> [args]

Commands:
  types                            List the JSON:API resource types
  schema <resourceType>            Print the view and form schemas
  stubs <resourceType>             Generate Druxt Entity wrapper stub(s)
  sample <resourceType>            Fetch a sample of entities
  views                            List the backend's Views

Options:
  -b, --baseUrl <url>              Drupal backend base URL
                                   (or set DRUXT_BASE_URL)
  -m, --mode <mode>                Display mode (schema, stubs)
  -o, --output <dir>               Write stub files to a directory (stubs)
  -l, --limit <n>                  Number of entities (sample)
      --json                       Output raw JSON instead of a table
  -V, --version                    Output the version number
  -h, --help                       Show this help
```

## Tests

```bash
npm test
```

This runs two suites. Jest replays the responses recorded in `test/fixtures`, with no server. `test/smoke.spec.mjs` then runs each command through `npm run dev`'s script, against the mock over HTTP.

`node test/record.js` replaces the fixtures with fresh responses from the Drupal that `DRUXT_BASE_URL` names. It saves content and configuration as they are, so use a demo site, not one with anything private in it. The recordings here come from the Umami mock.

## Licence

[MIT](LICENSE)
