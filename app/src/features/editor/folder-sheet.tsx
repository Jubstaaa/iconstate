import { useDroppable } from '@dnd-kit/core'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import { chunk } from '@/lib/icon-state'

import type { FolderSheetProps } from './folder-sheet.types'

import { panelTarget } from './drop-target'
import FolderPage from './folder-page'
import PageDots from './page-dots'
import { useScreen } from './screen.context'
import { useFolderPager } from './use-folder-pager'

interface FolderNameInputProps {
    name: string
    onChange: (name: string) => void
    onClose: () => void
    onCommit: () => void
}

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
    const { go, page, setPage, stripRef } = useFolderPager()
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

    return (
        <motion.div
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/40 backdrop-blur-2xl"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            onClick={event => {
                if (event.target === event.currentTarget) {
                    onClose()
                }
            }}
            onContextMenu={event => {
                onContextMenu(event)
            }}>
            <FolderNameInput
                name={name}
                onChange={setName}
                onClose={onClose}
                onCommit={() => {
                    if (name.trim() && name !== folder.name) {
                        onRename(name.trim())
                    }
                }}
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
                    ref={node => {
                        stripRef.current = node
                        setPanelRef(node)
                    }}
                    className="flex aspect-square snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain rounded-[13%] bg-white/[0.13] ring-1 ring-white/15 backdrop-blur-2xl [&::-webkit-scrollbar]:hidden"
                    onScroll={event => {
                        const node = event.currentTarget

                        setPage(Math.round(node.scrollLeft / node.clientWidth))
                    }}>
                    {pages.map((apps, index) => (
                        <FolderPage
                            key={index}
                            apps={apps}
                            folderId={folder.id}
                            hint={hint}
                            index={index}
                            limits={limits}
                            selection={selection}
                            onContextMenu={onContextMenu}
                            onSelect={onSelect}
                        />
                    ))}
                </div>
            </motion.div>

            {pages.length > 1 ? (
                <PageDots active={page} count={pages.length} onGo={go} />
            ) : null}

            <Button
                className="shrink-0 rounded-full border-0 bg-white/15 px-4 text-[12px] text-white/90 hover:bg-white/25"
                type="button"
                onClick={onDissolve}>
                Empty onto the page
            </Button>
        </motion.div>
    )
}

function FolderNameInput({
    name,
    onChange,
    onClose,
    onCommit,
}: FolderNameInputProps) {
    return (
        <input
            className="w-3/4 shrink-0 rounded-lg bg-transparent text-center text-[17px] font-semibold text-white outline-none focus:bg-white/10"
            value={name}
            onBlur={onCommit}
            onChange={event => {
                onChange(event.target.value)
            }}
            onKeyDown={event => {
                if (event.key === 'Enter') {
                    event.currentTarget.blur()
                }

                if (event.key === 'Escape') {
                    onClose()
                }
            }}
        />
    )
}
