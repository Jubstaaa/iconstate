// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import CrashBoundary from './crash-boundary'

let broken = true

function Fragile() {
    if (broken) {
        throw new Error('boom')
    }

    return <p>all good</p>
}

afterEach(() => {
    cleanup()
    broken = true
    vi.restoreAllMocks()
})

describe('the crash boundary', () => {
    it('shows the error instead of a blank window', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)

        render(
            <CrashBoundary>
                <Fragile />
            </CrashBoundary>
        )

        expect(screen.getByText('Something in the editor crashed')).toBeTruthy()
        expect(screen.getAllByText(/boom/).length).toBeGreaterThan(0)
    })

    it('renders the app again after Try again once the cause is gone', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        render(
            <CrashBoundary>
                <Fragile />
            </CrashBoundary>
        )

        broken = false
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

        expect(screen.getByText('all good')).toBeTruthy()
    })

    it('passes children through untouched when nothing fails', () => {
        broken = false
        render(
            <CrashBoundary>
                <Fragile />
            </CrashBoundary>
        )

        expect(screen.getByText('all good')).toBeTruthy()
    })
})
