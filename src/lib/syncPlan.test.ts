import { describe, expect, it } from 'vitest'
import { decideSync } from './syncPlan'

const base = { unchanged: false, remoteEmpty: false, localHasData: true, localRev: 3, dirty: false }

describe('decideSync', () => {
  it('does nothing when nobody changed anything', () => expect(decideSync({ ...base, unchanged: true })).toBe('noop'))
  it('uploads unsaved local edits when the account is unchanged', () => expect(decideSync({ ...base, unchanged: true, dirty: true })).toBe('push'))
  it('guest -> new account: this device\'s data becomes the account\'s', () => expect(decideSync({ ...base, remoteEmpty: true, localRev: 0 })).toBe('push'))
  it('new empty account and empty device: nothing to do', () => expect(decideSync({ ...base, remoteEmpty: true, localHasData: false, localRev: 0 })).toBe('noop'))
  it('first sign-in with data on both sides: ask the user', () => expect(decideSync({ ...base, localRev: 0 })).toBe('choose'))
  it('new device with no data: take the account\'s data', () => expect(decideSync({ ...base, localRev: 0, localHasData: false })).toBe('adopt'))
  it('changed elsewhere only: take it', () => expect(decideSync(base)).toBe('adopt'))
  it('changed here AND elsewhere: ask the user', () => expect(decideSync({ ...base, dirty: true })).toBe('conflict'))
})
