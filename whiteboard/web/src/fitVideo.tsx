import { useEffect } from 'react'
import {
	Box,
	defaultHandleExternalFileContent,
	Editor,
	react,
	TLVideoShape,
	useEditor,
	useToasts,
	useTranslation,
} from 'tldraw'

// Screen pixels kept clear between the video and the bars above and below it.
const GAP = 6

/** The part of the window not covered by the top bar or the bottom toolbar, in screen
 * coordinates. Only bars that never change size count (the menu, the page buttons and the main
 * toolbar), so every slide gets exactly the same area. The style strip is styled to stay inside
 * the top bar's height (see index.css). */
export function getFreeScreenArea(editor: Editor) {
	const container = editor.getContainer().getBoundingClientRect()
	const doc = editor.getContainer().ownerDocument
	const rects = (selector: string) =>
		Array.from(doc.querySelectorAll(selector))
			.map((el) => el.getBoundingClientRect())
			.filter((r) => r.width > 0 && r.height > 0)

	const top =
		Math.max(container.top, ...rects('.tlui-menu-zone, .page-nav').map((r) => r.bottom)) + GAP
	const bottom =
		Math.min(container.bottom, ...rects('.tlui-main-toolbar__inner').map((r) => r.top)) - GAP

	return new Box(container.left, top, container.width, Math.max(0, bottom - top))
}

/** The video a slide is built around: the selected one, else the first on the page. */
export function getSlideVideo(editor: Editor) {
	const selected = editor.getSelectedShapes().find((s) => s.type === 'video')
	return (selected as TLVideoShape | undefined) ?? getFirstVideo(editor)
}

function getFirstVideo(editor: Editor) {
	return editor.getCurrentPageShapesSorted().find((s): s is TLVideoShape => s.type === 'video')
}

/** Points the camera so the video exactly fills the free area. Forced, because video slides
 * keep the camera locked. */
function frameVideo(editor: Editor, video: TLVideoShape) {
	const area = getFreeScreenArea(editor)
	const bounds = editor.getShapePageBounds(video)
	if (!bounds || area.w < 1 || area.h < 1 || bounds.w < 1 || bounds.h < 1) return
	const container = editor.getContainer().getBoundingClientRect()
	const z = Math.min(area.w / bounds.w, area.h / bounds.h)
	const centerX = area.midX - container.left
	const centerY = area.midY - container.top
	editor.setCamera(
		{ x: centerX / z - bounds.midX, y: centerY / z - bounds.midY, z },
		{ force: true, immediate: true }
	)
}

/** Lays the slide out in the standard way: the video at the page origin, sized to the free
 * area at 100% zoom, and the camera framing it. Every slide set up like this looks identical,
 * so recordings with a fixed crop line up from slide to slide. */
export function layOutSlide(editor: Editor, video: TLVideoShape) {
	const area = getFreeScreenArea(editor)
	if (area.w < 1 || area.h < 1) return
	editor.updateShape<TLVideoShape>({
		id: video.id,
		type: 'video',
		x: 0,
		y: 0,
		rotation: 0,
		props: { w: area.w, h: area.h },
	})
	const updated = editor.getShape<TLVideoShape>(video.id)
	if (updated) frameVideo(editor, updated)
}

/**
 * Makes video slides behave like fixed slides:
 * - a pasted or dropped video is laid out in the standard place and size (tldraw's default
 *   handler runs first, then the new video is moved);
 * - on a page with a video, the camera frames that video and is locked, so a stray trackpad
 *   pan or pinch can't shift it mid-recording; pages without a video work as a normal board.
 * Render it inside <Tldraw>: as a child it registers after tldraw's own file handler.
 */
export function VideoSlides({ maxAssetSize }: { maxAssetSize: number }) {
	const editor = useEditor()
	const toasts = useToasts()
	const msg = useTranslation()

	useEffect(() => {
		editor.registerExternalContentHandler('files', async (info) => {
			const before = new Set(editor.getCurrentPageShapeIds())
			await defaultHandleExternalFileContent(editor, info, { maxAssetSize, toasts, msg })
			const added = editor
				.getCurrentPageShapes()
				.filter((s): s is TLVideoShape => s.type === 'video' && !before.has(s.id))
			// Several videos at once would all land on top of each other, so only lay out one.
			if (added.length === 1) {
				layOutSlide(editor, added[0])
				editor.setCameraOptions({ isLocked: true })
			}
		})
	}, [editor, maxAssetSize, toasts, msg])

	useEffect(() => {
		let frame = 0
		let lastKey = ''
		const reframe = () => {
			cancelAnimationFrame(frame)
			// Wait a frame so the new page's shapes and the bars are on screen before measuring.
			frame = requestAnimationFrame(() => {
				const video = getFirstVideo(editor)
				editor.setCameraOptions({ isLocked: !!video })
				if (video) frameVideo(editor, video)
			})
		}
		// Reframe when the page changes or its video comes or goes, not on every pen stroke.
		const stop = react('frame slide video', () => {
			const key = `${editor.getCurrentPageId()}:${getFirstVideo(editor)?.id ?? ''}`
			if (key === lastKey) return
			lastKey = key
			reframe()
		})
		window.addEventListener('resize', reframe)
		return () => {
			stop()
			window.removeEventListener('resize', reframe)
			cancelAnimationFrame(frame)
		}
	}, [editor])

	return null
}
