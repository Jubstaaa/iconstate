import { useDraggable, useDroppable } from '@dnd-kit/core'
import { motion } from 'motion/react'

import { nameOf } from '@/lib/icon-state'

import type { Limits, Slot } from './editor.types'

import AppGlyph from './app-glyph'
import { isFolderSlot } from './editor.types'
import { useScreen } from './screen.context'

interface SlotTileProps {
    dimmed: boolean
    dragId?: string
    hint?: 'after' | 'before' | 'onto' | undefined
    labelled?: boolean
    limits: Limits
    onContextMenu?: ((event: React.MouseEvent, id: string) => void) | undefined
    onOpen?: ((id: string) => void) | undefined
    onSelect: (id: string, additive: boolean) => void
    selected: boolean
    slot: Slot
}

export default function SlotTile({
    dimmed,
    dragId,
    hint,
    labelled = true,
    limits,
    onContextMenu,
    onOpen,
    onSelect,
    selected,
    slot,
}: SlotTileProps) {
    const screen = useScreen()
    const handle = dragId ?? slot.id
    const { attributes, isDragging, listeners, setNodeRef } = useDraggable({
        id: handle,
    })
    const { setNodeRef: setDropRef } = useDroppable({ id: `onto:${handle}` })

    const ring = selected
        ? 'ring-2 ring-glow'
        : hint === 'onto'
          ? 'ring-2 ring-white'
          : 'ring-1 ring-white/10'

    return (
        <motion.div
            ref={node => {
                setNodeRef(node)
                setDropRef(node)
            }}
            layout="position"
            transition={{
                damping: 42,
                mass: 0.6,
                stiffness: 520,
                type: 'spring',
            }}
            {...attributes}
            {...listeners}
            className={`relative flex flex-col items-center transition-opacity no-drag outline-none ${
                isDragging ? 'opacity-0' : dimmed ? 'opacity-35' : 'opacity-100'
            }`}
            style={{ gap: screen.labelGap }}
            onClick={event => {
                const additive = event.metaKey || event.shiftKey

                if (!additive && isFolderSlot(slot) && onOpen) {
                    onOpen(slot.id)
                } else {
                    onSelect(slot.id, additive)
                }
            }}
            onContextMenu={event => onContextMenu?.(event, slot.id)}>
            {hint === 'before' || hint === 'after' ? (
                <span
                    className={`absolute inset-y-0 w-[3px] rounded-full bg-white ${
                        hint === 'before' ? '-left-[7%]' : '-right-[7%]'
                    }`}
                />
            ) : null}
            {isFolderSlot(slot) ? (
                <div
                    className={`grid shrink-0 gap-[5%] overflow-hidden rounded-[23%] bg-white/[0.28] p-[8%] backdrop-blur-md ${ring}`}
                    style={{
                        gridTemplateColumns: `repeat(${limits.folderColumns}, minmax(0, 1fr))`,
                        gridTemplateRows: `repeat(${limits.folderRows}, minmax(0, 1fr))`,
                        height: screen.icon,
                        width: screen.icon,
                    }}>
                    {slot.apps.slice(0, limits.folderPage).map(child => (
                        <AppGlyph
                            key={child.id}
                            app={child.app}
                            className="aspect-square w-full self-start rounded-[24%]"
                        />
                    ))}
                </div>
            ) : (
                <AppGlyph
                    app={slot.app}
                    className={`shrink-0 rounded-[23%] ${ring}`}
                    style={{ height: screen.icon, width: screen.icon }}
                />
            )}
            {labelled ? (
                <span
                    className="truncate text-center text-[11px] leading-none font-normal text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.5)]"
                    style={{ maxWidth: screen.icon * 1.35 }}>
                    {isFolderSlot(slot) ? slot.name : nameOf(slot.app)}
                </span>
            ) : null}
        </motion.div>
    )
}
