// Folder paths used by the server, relative to the backend/ folder.
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const BACKEND_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
export const UPLOADS_DIR = join(BACKEND_DIR, 'uploads') // logos and cover photos (gitignored)
