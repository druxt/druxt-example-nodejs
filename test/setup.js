'use strict'

const { createClients } = require('../src/index')
const { createFixtureAxios } = require('./adapter')

const { axios, misses } = createFixtureAxios()

const clients = createClients('http://backend.example', { axios })

// Druxt catches some failed requests and falls back, so a test can pass
// without the response it needed. This fails the file instead.
afterAll(() => {
  expect(misses).toEqual([])
})

module.exports = { clients }
