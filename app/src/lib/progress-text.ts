import type { ProgressEvent } from './core.types'

type Field = (name: string) => string

const NARRATION = new Map<string, (field: Field) => string>([
    [
        'adjusted',
        () =>
            'The iPhone kept all requested apps but returned a different layout',
    ],
    ['backed-up', () => 'Backed up your current layout'],
    ['connected', field => `Connected to ${field('name')}`],
    ['connecting', () => 'Looking for your iPhone'],
    ['error', field => field('message')],
    [
        'icon',
        field => `Fetching app icons — ${field('done')} of ${field('total')}`,
    ],
    ['icon-state-read', () => 'Reading the home screen'],
    ['icons-ready', () => 'App icons ready'],
    ['icons-wanted', field => `Fetching ${field('count')} app icons`],
    [
        'looked-up',
        field => `Asking the App Store — ${field('done')} of ${field('total')}`,
    ],
    [
        'looked-up-done',
        field => `The App Store sorted ${field('resolved')} apps`,
    ],
    [
        'looking-up',
        field => `Asking the App Store about ${field('count')} apps`,
    ],
    ['reading-file', () => 'Reading the saved layout'],
    [
        'rolling-back',
        () => 'The iPhone dropped an app — putting the old layout back',
    ],
    ['saved', () => 'Saved'],
    [
        'unassigned',
        field => `${field('count')} apps had no rule and went to Unsorted`,
    ],
    ['writing', () => 'Writing to your iPhone'],
    ['written', () => 'Written to your iPhone'],
])

export const describeProgress = (event: ProgressEvent): string => {
    const field: Field = name => String(event[name])

    return NARRATION.get(event.event)?.(field) ?? ''
}
