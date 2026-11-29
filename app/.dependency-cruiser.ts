import type { IConfiguration } from 'dependency-cruiser'

const config: IConfiguration = {
    extends: '@jubstaa/config/dependency-cruiser',
    forbidden: [
        {
            from: {
                path: '^src/',
                pathNot: [
                    '[.](?:test|spec)[.]tsx?$',
                    '^src/vite-env[.]d[.]ts$',
                ],
            },
            name: 'not-to-dev-dep',
            severity: 'error',
            to: {
                dependencyTypes: ['npm-dev'],
                dependencyTypesNot: ['type-only'],
                pathNot: ['node_modules/@types/'],
            },
        },
    ],
}

export default config
