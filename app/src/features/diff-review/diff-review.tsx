import type { DiffReviewProps } from './diff-review.types'

export default function DiffReview({
    busy,
    change,
    onApply,
    onCancel,
}: DiffReviewProps) {
    return (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/70 p-8 backdrop-blur-sm">
            <section
                aria-labelledby="diff-review-title"
                aria-modal="true"
                className="flex max-h-full w-full max-w-2xl flex-col gap-3 rounded-2xl bg-panel p-5 ring-1 ring-hairline"
                role="dialog">
                <header className="flex items-baseline justify-between gap-4">
                    <h2
                        className="text-sm font-semibold"
                        id="diff-review-title">
                        {change.empty
                            ? 'Nothing to write — the device already matches'
                            : `${change.touched} icons will move`}
                    </h2>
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

                <p className="text-xs text-dim">
                    A backup is written before anything reaches the device.
                </p>

                <div className="flex justify-end gap-2">
                    <button
                        className="rounded-lg bg-ink px-3 py-1.5 text-xs ring-1 ring-hairline disabled:opacity-40"
                        disabled={busy}
                        onClick={onCancel}>
                        Keep editing
                    </button>
                    <button
                        className="rounded-lg bg-glow px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40"
                        disabled={busy || change.empty}
                        onClick={onApply}>
                        Write to iPhone
                    </button>
                </div>
            </section>
        </div>
    )
}
