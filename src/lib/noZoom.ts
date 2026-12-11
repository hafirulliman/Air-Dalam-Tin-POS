/**
 * Blocks pinch-zoom on touch screens.
 *
 * Android browsers obey the viewport setting (user-scalable=no) and the CSS
 * touch-action rule. iPhone/iPad Safari ignores both for pinching, so its
 * own gesture events are cancelled here. One-finger scrolling and normal
 * taps are not affected.
 */
export function preventPinchZoom() {
  const cancel = (e: Event) => e.preventDefault()
  const opts: AddEventListenerOptions = { passive: false }

  // Safari (iOS/iPadOS) pinch gestures
  document.addEventListener('gesturestart', cancel, opts)
  document.addEventListener('gesturechange', cancel, opts)
  document.addEventListener('gestureend', cancel, opts)

  // Two or more fingers moving = pinch in other browsers
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) e.preventDefault()
    },
    opts,
  )
}
