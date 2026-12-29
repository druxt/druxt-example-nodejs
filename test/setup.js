'use strict'

const { createClients } = require('../src/index')
const { REPLAY_URL, createFixtureAxios } = require('./adapter')

const { axios, misses } = createFixtureAxios()

const clients = createClients(REPLAY_URL, { axios })

// Druxt catches some failed requests and falls back, so a test can pass
// without the response it needed. This fails the file instead.
afterAll(() => {
  expect(misses).toEqual([])
})

module.exports = { clients }
