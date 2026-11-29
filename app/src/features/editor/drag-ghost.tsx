import { DragOverlay } from '@dnd-kit/core'

import type { Limits, Slot } from './editor.types'

import SlotTile from './slot-tile'

interface DragGhostProps {
    limits: Limits
    slot: null | Slot
}

export default function DragGhost({ limits, slot }: DragGhostProps) {
    return (
        <DragOverlay
            dropAnimation={{
                duration: 200,
                easing: 'cubic-bezier(0.32,0.72,0,1)',
            }}>
            {slot ? (
                <div className="w-[74px] rotate-[2deg] drop-shadow-[0_18px_28px_rgba(0,0,0,0.7)]">
                    <SlotTile
                        dimmed={false}
                        limits={limits}
                        onSelect={() => {}}
                        selected={false}
                        slot={slot}
                    />
                </div>
            ) : null}
        </DragOverlay>
    )
}
