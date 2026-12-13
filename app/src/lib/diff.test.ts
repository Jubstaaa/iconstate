import { app, LIMITS, load } from '@test/fixtures'
import { describe, expect, it } from 'vitest'

import type { FolderIcon, IconState } from './core.types'

import { diffStates } from './diff'
import { appsOf } from './icon-state'
import { buildPlan } from './plan'

const folder = (
    name: string,
    ...pages: FolderIcon['iconLists']
): FolderIcon => ({
    displayName: name,
    iconLists: pages,
    listType: 'folder',
})

const FIXTURES = [
    'unsorted-eight-pages.json',
    'sorted-one-page-a.json',
    'sorted-one-page-b.json',
    'sorted-two-pages.json',
]

describe('diffing', () => {
    it('names an app the device sent without a display name by its identifier', () => {
        const nameless = {
            bundleIdentifier: 'com.example.nameless',
            displayIdentifier: 'com.example.nameless',
        }
        const change = diffStates([[]], [
            [],
            [nameless, app('com.example.named', 'Named')],
        ] as IconState)

        expect(change.addedApps.map(added => added.displayName)).toEqual([
            'com.example.nameless',
            'Named',
        ])
    })

    it.each(FIXTURES)('reports no change between %s and itself', name => {
        const state = load(name)

        expect(diffStates(state, state).empty).toBe(true)
    })

    it('reports flattening nine pages as moves, not as apps coming and going', () => {
        const current = load('unsorted-eight-pages.json')
        const change = diffStates(
            current,
            buildPlan(appsOf(current), LIMITS).state
        )

        expect(change.empty).toBe(false)
        expect(change.moves.length).toBeGreaterThan(0)
        expect(change.addedApps).toEqual([])
        expect(change.removedApps).toEqual([])
    })

    it('names both ends of a single move', () => {
        const x = app('com.x', 'X')
        const before: IconState = [[], [folder('A', [x])]]
        const after: IconState = [[], [folder('B', [x])]]

        const change = diffStates(before, after)

        expect(change.moves).toEqual([
            { after: 'B', before: 'A', displayName: 'X', key: 'com.x' },
        ])
        expect(change.addedFolders).toEqual(['B'])
        expect(change.removedFolders).toEqual(['A'])
    })

    it('reports an app that left the device as removed', () => {
        const before = load('sorted-two-pages.json')
        const after = load('sorted-two-pages.json')

        after[1]?.pop()

        const change = diffStates(before, after)

        expect(change.removedApps.length).toBeGreaterThan(0)
        expect(change.addedApps).toEqual([])
    })

    it('counts every move and every arrival as touched', () => {
        const before = load('sorted-two-pages.json')
        const after = load('sorted-two-pages.json')

        after[1]?.pop()

        const change = diffStates(before, after)

        expect(change.touched).toBe(
            change.moves.length + change.removedApps.length
        )
    })
})
