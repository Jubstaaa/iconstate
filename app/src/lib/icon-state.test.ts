import { describe, expect, it } from 'vitest'

import { app, load } from '../../test/fixtures'
import { appsOf, chunk, foldersOf, keyOf, nameOf } from './icon-state'

describe('reading an icon state', () => {
    it('keys apps by bundle identifier, falling back to the display one', () => {
        expect(
            keyOf({ displayIdentifier: 'com.only', displayName: 'Only' })
        ).toBe('com.only')
        expect(keyOf(app('com.bundle', 'B'))).toBe('com.bundle')
    })

    it('names an app by its display name, else by its key', () => {
        expect(nameOf(app('com.a', 'Alpha'))).toBe('Alpha')
        expect(nameOf({ displayIdentifier: 'com.b' })).toBe('com.b')
    })

    it('opens folders up when listing apps', () => {
        const state = load('sorted-one-page-a.json')

        expect(appsOf(state).length).toBeGreaterThan(foldersOf(state).length)
        expect(appsOf(state).some(item => 'iconLists' in item)).toBe(false)
    })

    it('splits into pages and keeps one empty page for no items', () => {
        expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
        expect(chunk([], 4)).toEqual([[]])
    })
})
