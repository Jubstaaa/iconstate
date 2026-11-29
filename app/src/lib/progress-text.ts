import type { ProgressEvent } from './core.types'

export const describeProgress = (event: ProgressEvent): string => {
    const field = (name: string) => String(event[name])

    switch (event.event) {
        case 'backed-up':
            return 'Backed up your current layout'
        case 'connected':
            return `Connected to ${field('name')}`
        case 'connecting':
            return 'Looking for your iPhone'
        case 'error':
            return field('message')
        case 'icon':
            return `Fetching app icons — ${field('done')} of ${field('total')}`
        case 'icon-state-read':
            return 'Reading the home screen'
        case 'icons-ready':
            return 'App icons ready'
        case 'icons-wanted':
            return `Fetching ${field('count')} app icons`
        case 'looked-up':
            return `Asking the App Store — ${field('done')} of ${field('total')}`
        case 'looked-up-done':
            return `The App Store sorted ${field('resolved')} apps`
        case 'looking-up':
            return `Asking the App Store about ${field('count')} apps`
        case 'reading-file':
            return 'Reading the saved layout'
        case 'rolling-back':
            return 'The iPhone dropped an app — putting the old layout back'
        case 'saved':
            return 'Saved'
        case 'unassigned':
            return `${field('count')} apps had no rule and went to Unsorted`
        case 'writing':
            return 'Writing to your iPhone'
        case 'written':
            return 'Written to your iPhone'
        default:
            return ''
    }
}
