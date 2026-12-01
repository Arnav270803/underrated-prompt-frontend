import { preload } from 'react-dom'
import file from '@/assets/fonts/instrument-serif-up.woff2'

/** The detail pages' serif, asked for as soon as their code is here: before there is a title to set in it. */
export const preloadSerif = () => preload(file, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })
