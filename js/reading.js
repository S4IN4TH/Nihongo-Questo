import {bound} from './bound.js'
import {clean} from './core.js'

// A suffix or a final small tsu is only meaningful in a word.
// Unknown bound forms stay silent instead of guessing an isolated reading.
export function readingCue(char,form){
 if(!form)return null
 if(form.includes('-')||/[っッ]$/u.test(form))return bound[char]?.[form]||null
 return ['',clean(form.replace(/[.・]/gu,''))]
}
export const readingNote=cue=>cue?.[0]?'\n'+cue[0]+' · '+cue[1]:''
