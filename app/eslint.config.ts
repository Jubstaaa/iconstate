import { react } from '@jubstaa/config/eslint/react'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
    globalIgnores(['src-tauri/**']),
    ...react({
        generated: ['src/components/ui/**'],
        tailwindEntry: 'src/styles.css',
        tsconfigRootDir: import.meta.dirname,
    }),
])
