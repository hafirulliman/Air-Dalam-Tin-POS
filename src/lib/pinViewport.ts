/**
 * Keeps the app frame lined up with the screen on iPhone.
 *
 * After the keyboard closes (for example after signing in), or after the
 * screen rotates, iPhone Safari can leave the whole page pushed up a little:
 * the top is cut off and a black strip shows at the bottom. While the app
 * frame is showing, the page itself is locked and put back at the top.
 * Returns a function that undoes it.
 */
export function pinViewport(): () => void {
  const root = document.documentElement
  root.classList.add('app-locked')

  let frame = 0
  const reset = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      const el = document.activeElement as HTMLElement | null
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      if (!typing && (window.scrollY !== 0 || window.scrollX !== 0)) window.scrollTo(0, 0)
    })
  }
  reset()

  // focusout: the keyboard is closing. The keyboard and rotation also resize the visual viewport.
  const later = () => setTimeout(reset, 100)
  document.addEventListener('focusout', later)
  window.addEventListener('orientationchange', later)
  window.addEventListener('scroll', reset, { passive: true })
  window.visualViewport?.addEventListener('resize', reset)

  return () => {
    root.classList.remove('app-locked')
    cancelAnimationFrame(frame)
    document.removeEventListener('focusout', later)
    window.removeEventListener('orientationchange', later)
    window.removeEventListener('scroll', reset)
    window.visualViewport?.removeEventListener('resize', reset)
  }
}
