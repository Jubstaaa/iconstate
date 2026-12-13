import { useCallback, useRef, useState } from 'react'

export function useFolderPager() {
    const [page, setPage] = useState(0)
    const stripRef = useRef<HTMLDivElement>(null)

    const go = useCallback((next: number) => {
        const node = stripRef.current

        if (!node?.clientWidth) {
            return
        }

        node.style.scrollSnapType = 'none'
        node.scrollTo({ behavior: 'smooth', left: next * node.clientWidth })
        window.setTimeout(() => {
            node.style.scrollSnapType = ''
        }, 500)
        setPage(next)
    }, [])

    return { go, page, setPage, stripRef }
}
