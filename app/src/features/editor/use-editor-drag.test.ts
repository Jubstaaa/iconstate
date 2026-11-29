import { describe, expect, it } from 'vitest'

import { load } from '../../../test/fixtures'
import { toLayout } from './editor.reducer'
import { zoneFor } from './use-editor-drag'

const layout = toLayout(load('sorted-two-pages.json'))

describe('which zone an id lives in', () => {
    it('finds the dock', () => {
        const id = layout.dock[0]?.id ?? ''
        expect(zoneFor(layout, id)).toEqual({ kind: 'dock' })
    })

    it('finds the page a loose slot sits on', () => {
        const id = layout.pages[0]?.[0]?.id ?? ''
        expect(zoneFor(layout, id)).toEqual({ kind: 'page', page: 0 })
    })

    it('finds the folder an app is inside', () => {
        const holder = layout.pages
            .flat()
            .find(slot => slot.kind === 'folder' && slot.apps.length > 0)
        const inner = holder?.kind === 'folder' ? holder.apps[0]?.id : undefined

        expect(zoneFor(layout, inner ?? '')).toEqual({
            id: holder?.id,
            kind: 'folder',
        })
    })

    it('falls back to the first page for an id it does not know', () => {
        expect(zoneFor(layout, 'nothing')).toEqual({ kind: 'page', page: 0 })
    })
})
