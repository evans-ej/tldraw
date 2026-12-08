// Each app window passes its own board id in the URL (`?board=<id>`), so every window
// saves to its own IndexedDB database. With one shared key, File > New Window opened the
// same board as the first window, and edits in one window showed up in the other.
// Without an id (plain browser dev, or the board from before windows had ids) we keep
// the original key so existing boards still open.
const LEGACY_PERSISTENCE_KEY = 'whiteboard'

export function getPersistenceKey(search = window.location.search) {
	const board = new URLSearchParams(search).get('board')
	if (!board || board === 'legacy' || !/^[\w-]{1,64}$/.test(board)) return LEGACY_PERSISTENCE_KEY
	return `${LEGACY_PERSISTENCE_KEY}-${board}`
}
