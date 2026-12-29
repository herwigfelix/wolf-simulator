// Chromium can recenter the macOS cursor even from a headless window.
// Exercise the game's drag/keyboard fallback, never acquire OS pointer lock.
export async function disablePointerLock(page) {
  await page.addInitScript(() => {
    Object.defineProperty(Element.prototype, 'requestPointerLock', {
      value: undefined,
      configurable: false,
      writable: false,
    })
  })
}
