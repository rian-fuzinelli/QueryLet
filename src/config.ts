import packageJson from '../package.json'

export const REPOSITORY_OWNER = 'rian-fuzinelli'
export const REPOSITORY_NAME = 'querylet'
export const REPOSITORY_URL = `https://github.com/${REPOSITORY_OWNER}/${REPOSITORY_NAME}`
export const ISSUES_URL = `${REPOSITORY_URL}/issues`
export const LICENSE_URL = `${REPOSITORY_URL}/blob/main/LICENSE`
export const VERSION = packageJson.version

/** Relative links so the site works from any base path (e.g. GitHub Pages). */
export const APP_PATH = './app/'
export const HOME_PATH = '../'
