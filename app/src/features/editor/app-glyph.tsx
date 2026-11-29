import type { CSSProperties } from 'react'

import { useState } from 'react'

import type { AppIcon } from '../../lib/core.types'

import { nameOf } from '../../lib/icon-state'
import { useIcon } from './icons.context'

interface AppGlyphProps {
    app: AppIcon
    className?: string
    style?: CSSProperties
}

export default function AppGlyph({
    app,
    className = '',
    style,
}: AppGlyphProps) {
    const src = useIcon(app.bundleIdentifier ?? app.displayIdentifier)
    const [broken, setBroken] = useState(false)

    if (!src || broken) {
        return (
            <span
                className={`grid place-items-center rounded-[23%] bg-white/15 text-[9px] font-semibold text-white/70 ${className}`}
                style={style}>
                {nameOf(app).slice(0, 2)}
            </span>
        )
    }

    return (
        <img
            alt=""
            className={`object-cover no-drag ${className}`}
            draggable={false}
            onError={() => {
                setBroken(true)
            }}
            src={src}
            style={style}
        />
    )
}
