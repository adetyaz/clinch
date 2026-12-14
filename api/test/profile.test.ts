import { describe, expect, it } from 'vitest'
import { cleanName, NAME_MAX, nameFromSkr } from '../src/services/profile'

describe('profile names', () => {
  it('trims and collapses spaces, empty is no name', () => {
    expect(cleanName('  Sam   Ade ')).toBe('Sam Ade')
    expect(cleanName('   ')).toBeNull()
    expect(cleanName(null)).toBeNull()
    expect(cleanName('x'.repeat(50))).toHaveLength(NAME_MAX)
  })
  it('turns a Seeker ID into a name', () => {
    expect(nameFromSkr('sam.skr')).toBe('sam')
    expect(nameFromSkr('beeman')).toBe('beeman')
  })
})
