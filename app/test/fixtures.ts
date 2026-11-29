import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import type { AppIcon, IconState, Limits } from '../src/lib/core.types'

import { DEFAULT_LIMITS } from '../src/lib/limits'

const FIXTURES = fileURLToPath(
    new URL('../../reference/fixtures/', import.meta.url)
)

export const loadFixture = (name: string): unknown =>
    JSON.parse(readFileSync(`${FIXTURES}${name}`, 'utf8'))

export const load = (name: string): IconState => loadFixture(name) as IconState

export const LIMITS: Limits = DEFAULT_LIMITS

export const app = (identifier: string, name: string): AppIcon => ({
    bundleIdentifier: identifier,
    displayIdentifier: identifier,
    displayName: name,
})
