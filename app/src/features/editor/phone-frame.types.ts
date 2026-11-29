import type { ReactNode } from 'react'

export interface PhoneFrameProps {
    aspect: number
    children: ReactNode
    label: string
    onMeasure?: ((size: { height: number; width: number }) => void) | undefined
}
