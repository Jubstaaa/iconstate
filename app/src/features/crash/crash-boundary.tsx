import type { ReactNode } from 'react'

import { useState } from 'react'
import { ErrorBoundary } from 'react-error-boundary'

interface CrashBoundaryProps {
    children: ReactNode
}

interface CrashScreenProps {
    error: unknown
    onRetry: () => void
    where: string
}

const messageOf = (error: unknown): string =>
    error instanceof Error ? error.message : String(error)

const stackOf = (error: unknown): string =>
    error instanceof Error ? (error.stack ?? error.message) : String(error)

export default function CrashBoundary({ children }: CrashBoundaryProps) {
    const [where, setWhere] = useState('')

    return (
        <ErrorBoundary
            fallbackRender={({ error, resetErrorBoundary }) => (
                <CrashScreen
                    error={error}
                    onRetry={resetErrorBoundary}
                    where={where}
                />
            )}
            onError={(error, info) => {
                setWhere(info.componentStack ?? '')
                console.error('render failed', error, info.componentStack)
            }}
            onReset={() => {
                setWhere('')
            }}>
            {children}
        </ErrorBoundary>
    )
}

function CrashScreen({ error, onRetry, where }: CrashScreenProps) {
    return (
        <div className="grid h-full place-items-center p-6">
            <div className="max-w-full space-y-3 overflow-auto">
                <p className="text-[13px] font-semibold text-alarm">
                    Something in the editor crashed
                </p>
                <p className="text-[12px] text-chalk">{messageOf(error)}</p>
                <pre className="text-[11px] whitespace-pre-wrap text-chalk">
                    {stackOf(error)}
                </pre>
                <pre className="text-[10px] whitespace-pre-wrap text-dim">
                    {where.split('\n').slice(0, 12).join('\n')}
                </pre>
                <button
                    className="rounded-lg bg-panel px-3 py-1.5 text-[12px] ring-1 ring-hairline"
                    onClick={onRetry}
                    type="button">
                    Try again
                </button>
            </div>
        </div>
    )
}
