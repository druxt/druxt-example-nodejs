#!/usr/bin/env node

'use strict'

/**
 * Records JSON:API fixture responses for the druxt-inspect test suite.
 *
 * Run manually against a Drupal with the Umami demo content and the Druxt
 * module (default: http://127.0.0.1:8888):
 *
 *   DRUXT_BASE_URL=http://127.0.0.1:8888 node test/record.js
 *
 * It executes every command through a recording adapter, then replaces
 * test/fixtures/ with the response bodies and the manifest that
 * test/adapter.js replays from. Every response comes from this run: nothing
 * already recorded is reused, and a run that fails leaves the old set alone.
 * Re-run when the fixture data really needs to change - not as part of the
 * test suite.
 *
 * Apart from the site's address, responses are saved as Drupal sends them, so
 * record from a demo site, not from one whose content or configuration is not
 * public. The Umami mock will do: `npx decoupled-drupal-mock-umami`.
 */

const fs = require('fs')
const path = require('path')
const axios = require('axios')

const { createClients } = require('../src/index')

const baseUrl = (process.env.DRUXT_BASE_URL || 'http://127.0.0.1:8888').replace(
  /\/+$/,
  '',
)

// The site the tests ask for, saved in place of the one recorded from.
const REPLAY_URL = 'http://backend.example'
const { FIXTURES_DIR, fixtureName, normalize } = require('./adapter')

// What this run has fetched, by request. The commands repeat some requests.
const recorded = new Map()

const recordingAdapter = async (config) => {
  const url = normalize(config.url, config.baseURL)
  const method = (config.method || 'get').toLowerCase()
  const key = `${method} ${url}`

  if (!recorded.has(key)) {
    const response = await axios({
      ...config,
      url: baseUrl + url,
      baseURL: undefined,
      adapter: undefined,
    })
    recorded.set(key, {
      file: fixtureName(method, url),
      body: JSON.stringify(response.data, null, 2).replaceAll(
        baseUrl,
        REPLAY_URL,
      ),
    })
    console.log(`fetched ${key}`)
  }

  const data = JSON.parse(recorded.get(key).body)
  return { status: 200, statusText: 'OK', headers: {}, data, config }
}

/**
 * Replaces the recorded fixtures with this run's.
 */
const save = () => {
  fs.mkdirSync(FIXTURES_DIR, { recursive: true })
  for (const file of fs.readdirSync(FIXTURES_DIR)) {
    if (file.endsWith('.json')) fs.unlinkSync(path.join(FIXTURES_DIR, file))
  }

  const manifest = {}
  for (const [key, { file, body }] of recorded) {
    fs.writeFileSync(path.join(FIXTURES_DIR, file), body)
    manifest[key] = file
  }
  fs.writeFileSync(
    path.join(FIXTURES_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
  )
}

/**
 * Creates clients that share nothing with the ones before them.
 *
 * Druxt keeps a site's index with the axios instance, and the first client
 * to read it decides the language prefix in every address after that. Each
 * test file starts with an instance of its own, so each command here does
 * too. Otherwise it would record addresses that the tests never ask for.
 *
 * @returns {object} What `createClients` returns.
 */
const clients = () =>
  createClients(baseUrl, {
    axios: axios.create({ adapter: recordingAdapter }),
  })

async function main() {
  const { types } = require('../src/commands/types')
  const { schema } = require('../src/commands/schema')
  const { stubs } = require('../src/commands/stubs')
  const { sample } = require('../src/commands/sample')
  const { views } = require('../src/commands/views')

  await types(clients())
  // The schema and stubs commands read every schema, whichever they print.
  await schema(clients(), 'node--recipe')
  await stubs(clients(), 'node--recipe')
  await sample(clients(), 'node--recipe', { limit: 3 })
  await views(clients())

  save()
  console.log(`\n${recorded.size} fixtures in ${FIXTURES_DIR}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
