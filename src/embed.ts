// <shipmd-release> web component. Renders shipmd Markdown as the styled release card
// inside a shadow root, so page styles can't break it and its styles can't leak out.
//
//   <script type="module" src="https://cdn.jsdelivr.net/npm/shipmd-cli@0/dist/src/embed.js"></script>
//   <shipmd-release src="/releases/v1.4.0.md"></shipmd-release>      (fetch a file)
//   <shipmd-release>### Features ...</shipmd-release>               (inline Markdown)
//   theme="dark" | "auto" (follows the OS) — default light
//
// Theme it from the page with the --shipmd-* custom properties (they cross the shadow boundary).
import { renderHtml, RELEASE_CSS } from './core/html.ts'
import { dedent } from './embed/markdown.ts'

function themeAttr(v: string | null): 'light' | 'dark' | 'auto' {
  return v === 'dark' || v === 'auto' ? v : 'light'
}

class ShipmdRelease extends HTMLElement {
  static observedAttributes = ['src', 'theme']
  #run = 0

  connectedCallback(): void {
    void this.render()
  }

  attributeChangedCallback(): void {
    if (this.isConnected) void this.render()
  }

  async render(): Promise<void> {
    const run = ++this.#run
    const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' })
    const style = `<style>:host{display:block}${RELEASE_CSS}.err{font:13px system-ui,sans-serif;color:#e5484d}</style>`
    const src = this.getAttribute('src')
    try {
      let md = dedent(this.textContent ?? '')
      if (src) {
        const res = await fetch(src)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        md = await res.text()
      }
      if (run === this.#run) root.innerHTML = style + renderHtml(md, { theme: themeAttr(this.getAttribute('theme')) })
    } catch (e) {
      if (run !== this.#run) return
      root.innerHTML = `${style}<p class="err"></p>`
      root.querySelector('.err')!.textContent = `Couldn't load release notes from ${src}: ${(e as Error).message}`
    }
  }
}

if (!customElements.get('shipmd-release')) customElements.define('shipmd-release', ShipmdRelease)
