'use strict'

/**
 * The `schema` command: print the Druxt schemas for a resource type and
 * display mode.
 *
 * A schema's id is `<entityType>--<bundle>--<mode>--<schemaType>`, where
 * schemaType is `view` or `form`. `getSchemaById()` builds one schema, and
 * `getDisplayIds()` lists the ids of every enabled display.
 */

// Drupal gives an empty list, not an error, when it withholds the displays.
const noSchemas = (resourceType) =>
  `No schemas at all for ${resourceType}. If you expected some, check in Drupal that the role you read as has the 'access druxt resources' permission.`

/**
 * Runs the `schema` command.
 *
 * @param {{ schema: object }} clients - The Druxt clients.
 * @param {string} resourceType - The JSON:API resource type (`node--recipe`).
 * @param {object} [options] - Command options.
 * @param {string} [options.mode=default] - The display mode.
 *
 * @returns {object} `{ resourceType, mode, view, form, available }` where
 *   `view`/`form` are the matching schemas (or null) and `available` lists
 *   every schema id for the resource type (useful when the mode doesn't
 *   exist).
 */
const schema = async (
  { schema: schemaClient },
  resourceType,
  { mode = 'default' } = {},
) => {
  if (!/^[a-z0-9_]+--[a-z0-9_]+$/i.test(resourceType || '')) {
    throw new Error(
      `Invalid resource type '${resourceType}'. Expected the format 'entityType--bundle', e.g. 'node--recipe'.`,
    )
  }

  const id = `${resourceType}--${mode}`
  const view = await schemaClient.getSchemaById(`${id}--view`)
  const form = await schemaClient.getSchemaById(`${id}--form`)
  const displayIds = await schemaClient.getDisplayIds()

  return {
    resourceType,
    mode,
    // getSchemaById() gives false for a display that isn't there.
    view: view || null,
    form: form || null,
    available: [...displayIds]
      .filter((displayId) => displayId.startsWith(`${resourceType}--`))
      .sort(),
  }
}

/**
 * Renders the `schema` command result: each found schema as JSON, or hints
 * at the available modes when nothing matched.
 *
 * @param {object} data - The command result.
 *
 * @returns {string} The human-readable output.
 */
const renderSchema = (data) => {
  const parts = []
  for (const schemaType of ['view', 'form']) {
    const value = data[schemaType]
    if (value) {
      parts.push(
        `# ${data.resourceType} -- ${data.mode} (${schemaType})\n${JSON.stringify(value, null, 2)}`,
      )
    }
  }

  if (!parts.length) {
    const modes = data.available
      .map((id) => id.split('--')[2])
      .filter((m, i, a) => a.indexOf(m) === i)
    return (
      `No ${data.mode} schema for ${data.resourceType}.` +
      (modes.length
        ? `\nAvailable modes: ${modes.join(', ')}`
        : `\n${noSchemas(data.resourceType)}`)
    )
  }

  return parts.join('\n\n')
}

module.exports = { noSchemas, renderSchema, schema }
