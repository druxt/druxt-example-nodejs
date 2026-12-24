/**
 * Jest config for the druxt-inspect CLI.
 *
 * The suite replays recorded JSON:API responses (test/adapter.js), so it
 * needs no backend. test/smoke.spec.mjs is not part of it: `npm test` runs
 * that with Node's own test runner, against the mock over HTTP.
 */
module.exports = {
  rootDir: '.',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/test/**/*.test.js'],
  collectCoverageFrom: ['src/**/*.js'],
}
