// Runs before every test file.
import '@testing-library/jest-dom/vitest' // adds expect(...).toBeInTheDocument() and friends
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom has no layout engine, so these browser APIs are missing. The app only uses
// them for scrolling and measuring, which tests don't need.
Element.prototype.scrollIntoView ??= function scrollIntoView() {}
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

afterEach(() => {
  cleanup() // unmount what the test rendered
  localStorage.clear()
})
