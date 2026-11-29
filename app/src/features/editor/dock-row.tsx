import type { Limits, Slot } from './editor.types'
import type { Hint } from './home-editor.types'

import { dockId } from './drop-target'
import EmptyCell from './empty-cell'
import { useScreen } from './screen.context'
import SlotTile from './slot-tile'

interface DockRowProps {
    hint?: Hint | null
    limits: Limits
    onContextMenu?: ((event: React.MouseEvent, id: string) => void) | undefined
    onSelect: (id: string, additive: boolean) => void
    page: number
    selection: Set<string>
    slots: Slot[]
}

export default function DockRow({
    hint,
    limits,
    onContextMenu,
    onSelect,
    page,
    selection,
    slots,
}: DockRowProps) {
    const screen = useScreen()
    const blanks = Math.max(0, limits.dock - slots.length)

    return (
        <div
            className="shrink-0"
            style={{
                height: screen.dockHeight,
                paddingBlock: screen.dockInsetY,
                paddingInline: screen.dockInsetX,
            }}>
            <div
                className="flex h-full items-center justify-center bg-white/[0.22] backdrop-blur-xl"
                style={{ borderRadius: screen.dockRadius }}>
                <div
                    className="grid"
                    style={{
                        columnGap: `${screen.gap}px`,
                        gridTemplateColumns: `repeat(${limits.dock}, ${screen.icon}px)`,
                    }}>
                    {slots.map(slot => (
                        <SlotTile
                            dimmed={
                                selection.size > 0 && !selection.has(slot.id)
                            }
                            dragId={dockId(page, slot.id)}
                            hint={
                                hint?.id === dockId(page, slot.id)
                                    ? hint.side
                                    : undefined
                            }
                            key={slot.id}
                            labelled={false}
                            limits={limits}
                            onContextMenu={onContextMenu}
                            onSelect={onSelect}
                            selected={selection.has(slot.id)}
                            slot={slot}
                        />
                    ))}
                    {Array.from({ length: blanks }, (_, offset) => (
                        <EmptyCell
                            id={`dock:${slots.length + offset}`}
                            key={`dock-blank-${offset}`}
                        />
                    ))}
                </div>
            </div>
        </div>
    )
}
