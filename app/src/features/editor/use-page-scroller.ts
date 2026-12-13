import { useEffect, useRef } from 'react'

import { fitWindow } from './window-fit'

const EDGES = 8
const GAP = 20

export function usePageScroller(pageCount: number) {
    const scroller = useRef<HTMLDivElement>(null)
    const drawn = useRef(0)

    useEffect(() => {
        const node = scroller.current

        if (!node) {
            return
        }

        const grew = pageCount > drawn.current

        drawn.current = pageCount

        const frame = node.firstElementChild?.getBoundingClientRect().width ?? 0

        if (!frame) {
            return
        }

        const width = pageCount * frame + (pageCount - 1) * GAP + EDGES
        const overflow = Math.round(width - node.clientWidth)

        const settle = async () => {
            if (grew && overflow > 2) {
                await fitWindow(overflow)
            }

            if (!grew && overflow < -2) {
                await fitWindow(overflow)
            }

            if (grew) {
                node.scrollTo({ behavior: 'smooth', left: node.scrollWidth })
            }
        }

        void settle()
    }, [pageCount])

    return scroller
}
