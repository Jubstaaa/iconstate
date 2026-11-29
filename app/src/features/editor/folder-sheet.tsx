import { useDroppable } from '@dnd-kit/core'
import { motion } from 'motion/react'
import { useCallback, useMemo, useRef, useState } from 'react'

import type { FolderSheetProps } from './folder-sheet.types'

import { chunk } from '../../lib/icon-state'
import { panelTarget } from './drop-target'
import EmptyCell from './empty-cell'
import PageDots from './page-dots'
import { useScreen } from './screen.context'
import SlotTile from './slot-tile'

export default function FolderSheet({
    folder,
    hint,
    limits,
    onClose,
    onContextMenu,
    onDissolve,
    onRename,
    onSelect,
    selection,
}: FolderSheetProps) {
    const [name, setName] = useState(folder.name)
    const [shown, setShown] = useState({ id: folder.id, name: folder.name })
    const [page, setPage] = useState(0)
    const strip = useRef<HTMLDivElement>(null)
    const screen = useScreen()

    const { setNodeRef: setPanelRef } = useDroppable({
        id: panelTarget(folder),
    })

    if (folder.id !== shown.id || folder.name !== shown.name) {
        setShown({ id: folder.id, name: folder.name })
        setName(folder.name)
    }

    const pages = useMemo(
        () => chunk(folder.apps, limits.folderPage),
        [folder.apps, limits.folderPage]
    )

    const go = useCallback((next: number) => {
        const node = strip.current
        if (!node?.clientWidth) return
        node.style.scrollSnapType = 'none'
        node.scrollTo({ behavior: 'smooth', left: next * node.clientWidth })
        window.setTimeout(() => {
            node.style.scrollSnapType = ''
        }, 500)
        setPage(next)
    }, [])

    return (
        <motion.div
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/40 backdrop-blur-2xl"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            onClick={event => {
                if (event.target === event.currentTarget) onClose()
            }}
            onContextMenu={event => {
                onContextMenu(event)
            }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}>
            <input
                className="w-3/4 shrink-0 rounded-lg bg-transparent text-center text-[17px] font-semibold text-white outline-none focus:bg-white/10"
                onBlur={() => {
                    if (name.trim() && name !== folder.name)
                        onRename(name.trim())
                }}
                onChange={event => {
                    setName(event.target.value)
                }}
                onKeyDown={event => {
                    if (event.key === 'Enter') event.currentTarget.blur()
                    if (event.key === 'Escape') onClose()
                }}
                value={name}
            />

            <motion.div
                animate={{ opacity: 1, scale: 1 }}
                className="w-full shrink-0"
                exit={{ opacity: 0, scale: 0.72 }}
                initial={{ opacity: 0, scale: 0.72 }}
                style={{ paddingInline: screen.edge }}
                transition={{
                    damping: 36,
                    mass: 0.7,
                    stiffness: 460,
                    type: 'spring',
                }}>
                <div
                    className="flex aspect-square snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain rounded-[13%] bg-white/[0.13] ring-1 ring-white/15 backdrop-blur-2xl [&::-webkit-scrollbar]:hidden"
                    onScroll={event => {
                        const node = event.currentTarget
                        setPage(Math.round(node.scrollLeft / node.clientWidth))
                    }}
                    ref={node => {
                        strip.current = node
                        setPanelRef(node)
                    }}>
                    {pages.map((apps, index) => (
                        <div
                            className="grid w-full shrink-0 snap-start place-items-center p-[6%]"
                            key={index}
                            style={{
                                gridTemplateColumns: `repeat(${limits.folderColumns}, minmax(0, 1fr))`,
                                gridTemplateRows: `repeat(${limits.folderRows}, minmax(0, 1fr))`,
                            }}>
                            {apps.map(child => (
                                <SlotTile
                                    dimmed={
                                        selection.size > 0 &&
                                        !selection.has(child.id)
                                    }
                                    hint={
                                        hint?.id === child.id
                                            ? hint.side
                                            : undefined
                                    }
                                    key={child.id}
                                    limits={limits}
                                    onContextMenu={onContextMenu}
                                    onSelect={onSelect}
                                    selected={selection.has(child.id)}
                                    slot={child}
                                />
                            ))}
                            {Array.from(
                                {
                                    length: Math.max(
                                        0,
                                        limits.folderPage - apps.length
                                    ),
                                },
                                (_, offset) => (
                                    <EmptyCell
                                        id={`infolder:${folder.id}:${index * limits.folderPage + apps.length + offset}`}
                                        key={`folder-blank-${offset}`}
                                    />
                                )
                            )}
                        </div>
                    ))}
                </div>
            </motion.div>

            {pages.length > 1 ? (
                <PageDots active={page} count={pages.length} onGo={go} />
            ) : null}

            <button
                className="shrink-0 rounded-full bg-white/15 px-4 py-1.5 text-[12px] text-white/90 transition hover:bg-white/25"
                onClick={onDissolve}>
                Empty onto the page
            </button>
        </motion.div>
    )
}
