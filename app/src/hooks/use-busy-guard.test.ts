// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useBusyGuard } from './use-busy-guard'

describe('the busy guard', () => {
    it('refuses a second job while the first still runs', async () => {
        const { result } = renderHook(() => useBusyGuard())
        const pending: { finish?: () => void } = {}
        const first = vi.fn(
            () =>
                new Promise<undefined>(resolve => {
                    pending.finish = () => {
                        resolve(undefined)
                    }
                })
        )
        const second = vi.fn(() => Promise.resolve())

        act(() => {
            result.current.guard(first)
            result.current.guard(second)
        })

        expect(first).toHaveBeenCalledOnce()
        expect(second).not.toHaveBeenCalled()
        expect(result.current.busy).toBe(true)

        act(() => {
            pending.finish?.()
        })
        await waitFor(() => {
            expect(result.current.busy).toBe(false)
        })

        act(() => {
            result.current.guard(second)
        })
        expect(second).toHaveBeenCalledOnce()
    })
})
