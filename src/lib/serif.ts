import { preload } from 'react-dom'
import file from '@/assets/fonts/instrument-serif-up.woff2'
import typewriter from '@/assets/fonts/courier-prime-400.woff2'

/** The detail pages' serif, asked for as soon as their code is here: before there is a title to set in it. */
export const preloadSerif = () => preload(file, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })

/** The provenance tag's typewriter, the same way: the tag is at the top of the page. */
export const preloadTypewriter = () => preload(typewriter, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })
