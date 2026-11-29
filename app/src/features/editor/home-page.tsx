import { useDroppable } from '@dnd-kit/core'

import type { Limits, Slot } from './editor.types'
import type { Hint } from './home-editor.types'

import EmptyCell from './empty-cell'
import { useScreen } from './screen.context'
import SlotTile from './slot-tile'

interface HomePageProps {
    hint?: Hint | null
    limits: Limits
    onContextMenu?: ((event: React.MouseEvent, id: string) => void) | undefined
    onOpen: (id: string) => void
    onSelect: (id: string, additive: boolean) => void
    page: number
    selection: Set<string>
    slots: Slot[]
}

export default function HomePage({
    hint,
    limits,
    onContextMenu,
    onOpen,
    onSelect,
    page,
    selection,
    slots,
}: HomePageProps) {
    const screen = useScreen()

    const blanks = Math.max(0, limits.page - slots.length)
    const { setNodeRef } = useDroppable({ id: `page:${page}` })

    return (
        <div
            className="grid h-full content-start justify-center"
            ref={setNodeRef}
            style={{
                columnGap: `${screen.gap}px`,
                gridAutoRows: `${screen.rowStep}px`,
                gridTemplateColumns: `repeat(${limits.columns}, ${screen.icon}px)`,
                paddingInline: `${screen.edge}px`,
            }}>
            {slots.map(slot => (
                <SlotTile
                    dimmed={selection.size > 0 && !selection.has(slot.id)}
                    hint={hint?.id === slot.id ? hint.side : undefined}
                    key={slot.id}
                    limits={limits}
                    onContextMenu={onContextMenu}
                    onOpen={onOpen}
                    onSelect={onSelect}
                    selected={selection.has(slot.id)}
                    slot={slot}
                />
            ))}
            {Array.from({ length: blanks }, (_, offset) => (
                <EmptyCell
                    id={`cell:${page}:${slots.length + offset}`}
                    key={`blank-${offset}`}
                />
            ))}
        </div>
    )
}
