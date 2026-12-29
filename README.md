# Druxt example: Node.js

`druxt-inspect` is a command-line tool that reads a Drupal site with [Druxt](https://druxtjs.org) in plain Node.js, without Vue, Nuxt or a browser.

```console
$ npm run dev -- sample node--recipe --limit 3
UUID                                  LANG   LABEL
------------------------------------  ----   -----
791b424f-1d55-4275-bea2-cd888e51a1ac  en     Borscht with pork ribs
49817fcb-6fc8-4c1f-8b6a-98f4533a3864  en     Fiery chili sauce
612d1e81-3223-4b44-9a50-9b5d842d1509  en     Crema catalana

3 of node--recipe (page 1)
```

## Try it

`npm run dev` is a guided tour. Press Enter to go from one command to the next, or type any command of your own.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz_small.svg)](https://stackblitz.com/github/druxt/druxt-example-nodejs/tree/1.0.x?file=README.md)

Or on your own machine, with Node.js 18 or later:

```bash
npm install
npm run dev
```

It reads [recorded responses](https://www.npmjs.com/package/decoupled-drupal-mock) from Umami, Drupal's demo site, so you don't need a Drupal site.

## Commands

Put a command after `npm run dev --`:

| Command                                               | What it does                                         |
| ----------------------------------------------------- | ---------------------------------------------------- |
| `types`                                               | Lists the content types and other JSON:API resources |
| `sample node--recipe --limit 5`                       | Lists some content                                   |
| `schema node--recipe --mode card`                     | Prints a display mode's fields                       |
| `stubs node--recipe --mode card --output components/` | Writes a Druxt Entity component for a display mode   |
| `views`                                               | Lists the site's Views                               |

Add `--json` for raw output, or `--help` for every option.

## What it shows

- `DruxtClient` and `DruxtSchema` in a script. `src/index.js` creates both.
- Generating Vue components from Drupal's display settings.
- Tests that run without a backend, on recorded responses in `test/fixtures`.

## Use your own Drupal

```bash
DRUXT_BASE_URL=https://drupal.example.com npm run dev -- types
```

The site needs the [Druxt module](https://www.drupal.org/project/druxt).

## Tests

```bash
npm test
```

`node test/record.js` records fresh responses from the site `DRUXT_BASE_URL` names. They are saved as they are, so use a demo site with nothing private in it.

## Licence

[MIT](LICENSE)
