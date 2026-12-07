import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog'

import type { DiffReviewProps } from './diff-review.types'

export default function DiffReview({
    busy,
    change,
    onApply,
    onCancel,
}: DiffReviewProps) {
    return (
        <Dialog
            onOpenChange={open => {
                if (!open && !busy) onCancel()
            }}
            open>
            <DialogContent
                className="flex max-h-[calc(100%-4rem)] w-full flex-col gap-3 rounded-2xl bg-panel p-5 text-chalk ring-1 ring-hairline sm:max-w-2xl"
                onInteractOutside={event => {
                    event.preventDefault()
                }}
                showCloseButton={false}>
                <header className="flex items-baseline justify-between gap-4">
                    <DialogTitle className="text-sm font-semibold">
                        {change.empty
                            ? 'Nothing to write — the device already matches'
                            : `${change.touched} icons will move`}
                    </DialogTitle>
                    <span className="text-xs text-dim">
                        {change.addedFolders.length} folders added ·{' '}
                        {change.removedFolders.length} removed
                    </span>
                </header>

                {change.empty ? null : (
                    <ul className="grid max-h-72 grid-cols-1 gap-x-6 overflow-y-auto text-xs sm:grid-cols-2">
                        {change.addedFolders.map(name => (
                            <li
                                className="flex justify-between gap-3 py-0.5 text-glow"
                                key={`+${name}`}>
                                <span>new folder</span>
                                <strong className="font-medium">{name}</strong>
                            </li>
                        ))}
                        {change.removedFolders.map(name => (
                            <li
                                className="flex justify-between gap-3 py-0.5 text-alarm"
                                key={`-${name}`}>
                                <span>folder gone</span>
                                <strong className="font-medium">{name}</strong>
                            </li>
                        ))}
                        {change.moves.map(move => (
                            <li
                                className="flex justify-between gap-3 py-0.5"
                                key={move.key}>
                                <strong className="truncate font-medium">
                                    {move.displayName}
                                </strong>
                                <span className="shrink-0 text-dim">
                                    {move.before} → {move.after}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}

                <DialogDescription className="text-xs text-dim">
                    A backup is written before anything reaches the device.
                </DialogDescription>

                <div className="flex justify-end gap-2">
                    <Button
                        disabled={busy}
                        onClick={onCancel}
                        type="button"
                        variant="outline">
                        Keep editing
                    </Button>
                    <Button
                        className="font-semibold"
                        disabled={busy || change.empty}
                        onClick={onApply}
                        type="button">
                        Write to iPhone
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
