export type SyncAction = 'noop' | 'push' | 'adopt' | 'choose' | 'conflict'

/** What to do after asking the server what it has. Kept as a plain function so every case can be tested. */
export function decideSync(i: { unchanged: boolean; remoteEmpty: boolean; localHasData: boolean; localRev: number; dirty: boolean }): SyncAction {
  if (i.unchanged) return i.dirty ? 'push' : 'noop'                        // nobody else saved
  if (i.remoteEmpty) return i.localHasData ? 'push' : 'noop'               // first sign-in: this device's data becomes the account's
  if (i.localRev === 0 && i.localHasData) return 'choose'                  // data on both sides, never synced: ask
  if (i.dirty) return 'conflict'                                           // changed here AND elsewhere: ask
  return 'adopt'                                                           // only changed elsewhere: just take it
}
