import { describe, expect, it } from 'vitest'

import type { Limits } from './core.types'
import type { Metrics } from './limits'

import { loadFixture } from '../../test/fixtures'
import { DEFAULT_LIMITS, deviceAspect, limitsFrom } from './limits'

interface Vector {
    limits: Pick<Limits, 'dock' | 'folderPage' | 'page' | 'pages'>
    metrics: Metrics | null
    name: string
}

const vectors = loadFixture('grid-limits.vectors.json') as Vector[]

describe('the grid the phone reports', () => {
    it.each(vectors)(
        'agrees with the Rust validator: $name',
        ({ limits, metrics }) => {
            expect(limitsFrom(metrics)).toMatchObject(limits)
        }
    )

    it('falls back to a six by four iPhone before the phone has answered', () => {
        expect(limitsFrom(null)).toBe(DEFAULT_LIMITS)
        expect(deviceAspect(null)).toBeCloseTo(440 / 956)
    })

    it('takes the counts the phone reports, rounded', () => {
        const limits = limitsFrom({
            homeScreenIconColumns: 5,
            homeScreenIconDockMaxCount: 4.0,
            homeScreenIconFolderColumns: 4,
            homeScreenIconFolderRows: 4,
            homeScreenIconMaxPages: 20,
            homeScreenIconRows: 7,
        })

        expect(limits).toMatchObject({
            columns: 5,
            dock: 4,
            folderPage: 16,
            page: 35,
            pages: 20,
            rows: 7,
        })
    })

    it('ignores a count that is missing, zero or negative', () => {
        const limits = limitsFrom({
            homeScreenIconColumns: -3,
            homeScreenIconRows: 0,
        })

        expect(limits.rows).toBe(DEFAULT_LIMITS.rows)
        expect(limits.columns).toBe(DEFAULT_LIMITS.columns)
        expect(limits.dock).toBe(DEFAULT_LIMITS.dock)
    })

    it('sizes icons from the measured widths and leaves the rest to the gaps', () => {
        const limits = limitsFrom({
            homeScreenIconColumns: 4,
            homeScreenIconWidth: 60,
            homeScreenWidth: 400,
        })

        expect(limits.iconShare).toBeCloseTo(60 / 400)
        const row =
            2 * limits.edgeShare + 4 * limits.iconShare + 3 * limits.gapShare
        expect(row).toBeCloseTo(1)
    })

    it('never lets the gap collapse when the icons would overfill the row', () => {
        expect(
            limitsFrom({ homeScreenIconWidth: 60, homeScreenWidth: 100 })
                .gapShare
        ).toBe(0.02)
    })
})
