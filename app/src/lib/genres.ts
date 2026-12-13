const GENRE_ENTRIES: readonly (readonly [string, string])[] = [
    ['Developer Tools', 'Dev'],
    ['Games', 'Games'],
    ['Food & Drink', 'Food'],
    ['Finance', 'Banking'],
    ['Medical', 'Health'],
    ['Health & Fitness', 'Health'],
    ['Navigation', 'Travel'],
    ['Travel', 'Travel'],
    ['Music', 'Music'],
    ['Social Networking', 'Social'],
    ['Shopping', 'Shopping'],
    ['Education', 'Learning'],
    ['Books', 'Learning'],
    ['Magazines & Newspapers', 'Learning'],
    ['News', 'Learning'],
    ['Reference', 'Learning'],
    ['Sports', 'Health'],
    ['Weather', 'Utilities'],
    ['Graphics & Design', 'Photo & Video'],
    ['Photo & Video', 'Photo & Video'],
    ['Entertainment', 'TV & Film'],
    ['Business', 'Work'],
    ['Productivity', 'Notes & Docs'],
    ['Lifestyle', 'Shopping'],
    ['Utilities', 'Utilities'],
]

export const folderForGenres = (genres: string[]): null | string => {
    const listed = new Set(genres)

    for (const [genre, folder] of GENRE_ENTRIES) {
        if (listed.has(genre)) {
            return folder
        }
    }

    return null
}

export const assignmentsFromGenres = (
    catalog: Record<string, string[]>
): Record<string, string> => {
    const out: Record<string, string> = {}

    for (const [key, genres] of Object.entries(catalog)) {
        const folder = folderForGenres(genres)

        if (folder) {
            out[key] = folder
        }
    }

    return out
}
