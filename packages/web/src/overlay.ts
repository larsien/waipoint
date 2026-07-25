/**
 * Waipoint overlay — framework-agnostic dev runtime.
 * Hover: outline. Press C (over the element): copy `Name @ file:line` + a
 * "✓ Copied" confirmation. Press C again: cycle to the next overlapping widget
 * under the cursor. Arrows: parent/child nav (shows a preview bubble).
 * Touch: long-press 500ms copies immediately. Ctrl/Cmd+Shift+W or ribbon
 * click: toggle. Esc: dismiss.
 * Side-effect module; safe to import from every transformed file (runs once, browser only).
 */

interface WaipointOpts {
  /**
   * Key that copies the hovered element's reference. Default 'c'.
   * Single character ('x') or a KeyboardEvent.code ('F9').
   */
  copyKey?: string
}

const HOVER_OUTLINE_MS = 60
const LONG_PRESS_MS = 500 // touch only
const COPIED_FADE_MS = 1400
const TOUCH_MOVE_TOLERANCE = 10

function init(): void {
  // Read lazily so opts set after the overlay loads (e.g. from app code or a
  // bundler-injected snippet that runs later) still take effect.
  const getOpts = (): WaipointOpts => (window as any).__WAIPOINT_OPTS__ ?? {}
  const copyKey = () => getOpts().copyKey ?? 'c'
  const copyCode = () => {
    const k = copyKey()
    return k.length === 1 ? `Key${k.toUpperCase()}` : k
  }
  const copyLabel = () => {
    const k = copyKey()
    return k.length === 1 ? k.toUpperCase() : k
  }

  let enabled = true
  let target: Element | null = null // element under inspection
  let childStack: Element[] = [] // for wheel-down back-navigation
  let candidates: Element[] = [] // tagged elements stacked under the cursor
  let cycleIdx = 0 // which candidate the next C press copies
  let bubbleVisible = false
  let copied = false // ✓ Copied fade in progress
  let hintShown = false // one-time "press C to copy" discovery hint
  let outlineTimer = 0
  let pressTimer = 0 // touch long-press
  let fadeTimer = 0
  let touchStart: { x: number; y: number } | null = null
  let lastMouse: { x: number; y: number } | null = null

  // --- shadow DOM UI ------------------------------------------------------
  const host = document.createElement('div')
  host.setAttribute('data-waipoint-host', '')
  const shadow = host.attachShadow({ mode: 'open' })
  shadow.innerHTML = `
    <style>
      :host { all: initial; }
      .outline, .bubble { position: fixed; z-index: 2147483647; pointer-events: none; display: none; }
      .outline {
        border: 1.5px solid #6366f1; border-radius: 4px;
        background: rgba(99, 102, 241, 0.08);
        transition: all 60ms ease-out;
      }
      .bubble {
        pointer-events: auto; cursor: pointer;
        font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        color: #e2e8f0; background: #1e293b;
        border: 1px solid #334155; border-radius: 8px;
        padding: 6px 10px; max-width: 480px;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
        transition: opacity 300ms ease;
      }
      .bubble.copied { color: #86efac; }
      .bubble .hint { color: #64748b; margin-left: 8px; font-size: 10px; }
      .ribbon {
        position: fixed; top: 14px; right: -34px; z-index: 2147483647;
        transform: rotate(45deg); transform-origin: center;
        pointer-events: auto; cursor: pointer; user-select: none;
        font: 700 9px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        letter-spacing: 1px; color: #fff; background: #6366f1;
        padding: 4px 36px; box-shadow: 0 1px 4px rgba(0,0,0,0.25);
        transition: opacity 150ms ease, background 150ms ease;
      }
      .ribbon.off { background: #64748b; }
      .ribbon.concealed { opacity: 0; } /* invisible but still clickable */
      /* without this a concealed ribbon is unfindable: it survives reloads and
         reinstalls, and the only way back was devtools */
      .ribbon.concealed:hover { opacity: 0.35; }
      .notice {
        position: fixed; top: 48px; right: 8px; z-index: 2147483647;
        pointer-events: none; display: none;
        font: 11px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        color: #e2e8f0; background: #1e293b; border-radius: 6px; padding: 3px 8px;
      }
    </style>
    <div class="outline"></div>
    <div class="bubble" role="button" tabindex="0"></div>
    <div class="ribbon" title="wAIpoint — click: on/off, right-click: hide ribbon">WAIPOINT</div>
    <div class="notice"></div>
  `
  const outlineEl = shadow.querySelector('.outline') as HTMLElement
  const bubbleEl = shadow.querySelector('.bubble') as HTMLElement
  const ribbonEl = shadow.querySelector('.ribbon') as HTMLElement
  const noticeEl = shadow.querySelector('.notice') as HTMLElement
  const mount = () => document.body.appendChild(host)
  if (document.body) mount()
  else document.addEventListener('DOMContentLoaded', mount)

  // --- helpers ------------------------------------------------------------
  // svelte dev mode attaches __svelte_meta.loc (0-based line) to every DOM node — no plugin needed
  const svelteLoc = (el: Element): { file: string; line: number } | null => {
    const loc = (el as any).__svelte_meta?.loc
    return loc?.file ? { file: loc.file, line: (loc.line ?? 0) + 1 } : null
  }

  const findTarget = (start: Element | null): Element | null => {
    for (let el = start; el && el !== document.documentElement; el = el.parentElement) {
      if (el.hasAttribute?.('data-wp') || svelteLoc(el)) return el
    }
    return null
  }

  // All tagged elements stacked at (x, y), topmost/innermost first. Lets C
  // cycle through overlapping widgets that a single hover can't disambiguate.
  const candidatesAt = (x: number, y: number): Element[] => {
    const seen = new Set<Element>()
    const out: Element[] = []
    for (const raw of document.elementsFromPoint(x, y)) {
      if (raw === host || raw.getRootNode() !== document) continue
      const t = findTarget(raw)
      if (t && !seen.has(t)) {
        seen.add(t)
        out.push(t)
      }
    }
    return out
  }

  const refOf = (el: Element): string => {
    const raw = el.getAttribute('data-wp')
    if (raw) {
      const at = raw.indexOf('@')
      return at === -1 ? raw : `${raw.slice(0, at)} @ ${raw.slice(at + 1)}`
    }
    const loc = svelteLoc(el)
    return loc ? `${el.tagName.toLowerCase()} @ ${loc.file}:${loc.line}` : ''
  }

  const positionOutline = (el: Element) => {
    const r = el.getBoundingClientRect()
    outlineEl.style.display = 'block'
    outlineEl.style.left = `${r.left - 2}px`
    outlineEl.style.top = `${r.top - 2}px`
    outlineEl.style.width = `${r.width + 4}px`
    outlineEl.style.height = `${r.height + 4}px`
  }

  const positionBubble = (el: Element) => {
    const r = el.getBoundingClientRect()
    bubbleEl.style.opacity = '1'
    bubbleEl.style.display = 'block'
    const top = r.top - 32 - 6
    bubbleEl.style.top = `${top < 4 ? r.bottom + 6 : top}px`
    bubbleEl.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - 300))}px`
    bubbleVisible = true
  }

  /** Preview bubble shown during arrow/wheel navigation (shows the ref + hint). */
  const showPreview = (el: Element) => {
    bubbleEl.textContent = refOf(el)
    const hint = document.createElement('span')
    hint.className = 'hint'
    hint.textContent = `${copyLabel()} to copy`
    bubbleEl.appendChild(hint)
    bubbleEl.classList.remove('copied')
    copied = false
    positionBubble(el)
  }

  const hideBubble = () => {
    clearTimeout(fadeTimer)
    bubbleEl.style.display = 'none'
    bubbleVisible = false
    copied = false
  }

  const hideAll = () => {
    clearTimeout(outlineTimer)
    clearTimeout(pressTimer)
    outlineEl.style.display = 'none'
    hideBubble()
    target = null
    childStack = []
  }

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // http LAN fallback (real-device testing over non-secure context)
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
  }

  const commitCopy = (el: Element) => {
    void copy(refOf(el))
    copied = true
    bubbleEl.textContent = `${refOf(el)}  ✓ Copied`
    bubbleEl.classList.add('copied')
    positionBubble(el)
    clearTimeout(fadeTimer)
    fadeTimer = window.setTimeout(() => {
      bubbleEl.style.opacity = '0'
      // hide only the bubble — leave the outline on whatever is hovered now
      fadeTimer = window.setTimeout(hideBubble, 320)
    }, COPIED_FADE_MS)
  }

  // hover just outlines — copying is on the C key, so the bubble never
  // flickers as the mouse passes over elements
  const inspect = (el: Element) => {
    if (el === target) return
    clearTimeout(outlineTimer)
    target = el
    childStack = []
    if (!copied) hideBubble() // clear a lingering nav preview, keep ✓ Copied fade
    outlineTimer = window.setTimeout(() => positionOutline(el), HOVER_OUTLINE_MS)
    if (!hintShown) {
      hintShown = true
      showNotice(`hover + ${copyLabel()} to copy`)
    }
  }

  const retarget = (el: Element) => {
    target = el
    positionOutline(el)
    showPreview(el)
  }

  const selectParent = () => {
    const parent = target ? findTarget(target.parentElement) : null
    if (target && parent) {
      childStack.push(target)
      retarget(parent)
    }
  }

  const selectChild = () => {
    const child = childStack.pop()
    if (child) retarget(child)
  }

  const insideOverlay = (e: Event) => e.composedPath().includes(host)

  // --- corner ribbon: click toggles waipoint, right-click hides the ribbon --
  let noticeTimer = 0
  const showNotice = (text: string) => {
    noticeEl.textContent = text
    noticeEl.style.display = 'block'
    clearTimeout(noticeTimer)
    noticeTimer = window.setTimeout(() => (noticeEl.style.display = 'none'), 900)
  }

  const setEnabled = (v: boolean) => {
    enabled = v
    if (!enabled) hideAll()
    ribbonEl.classList.toggle('off', !enabled)
    showNotice(enabled ? 'waipoint on' : 'waipoint off')
  }

  // renamed with the package: an old concealed flag is dropped, which is the
  // kinder default — a ribbon hidden under the previous name was unfindable
  const RIBBON_KEY = 'waipoint-ribbon-concealed'
  if (localStorage.getItem(RIBBON_KEY) === '1') ribbonEl.classList.add('concealed')

  ribbonEl.addEventListener('click', () => setEnabled(!enabled))
  ribbonEl.addEventListener('contextmenu', (e) => {
    e.preventDefault()
    const concealed = ribbonEl.classList.toggle('concealed')
    localStorage.setItem(RIBBON_KEY, concealed ? '1' : '0')
    showNotice(concealed ? 'ribbon hidden — hover the corner to find it' : 'ribbon shown')
  })

  // --- events (never intercept app events except while bubble is open) ----
  window.addEventListener(
    'pointerover',
    (e) => {
      if (!enabled || e.pointerType !== 'mouse') return
      if (insideOverlay(e)) return
      lastMouse = { x: e.clientX, y: e.clientY }
      const stack = candidatesAt(e.clientX, e.clientY)
      if (!stack.length) {
        if (!copied) hideAll()
        return
      }
      if (stack[0] === target && candidates.length) return // same top — keep the cycle
      candidates = stack
      cycleIdx = 0
      inspect(stack[0])
    },
    { capture: true, passive: true },
  )

  // touch long-press
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!enabled || e.pointerType === 'mouse' || insideOverlay(e)) return
      const el = findTarget(e.target as Element | null)
      if (!el) return
      touchStart = { x: e.clientX, y: e.clientY }
      clearTimeout(pressTimer)
      pressTimer = window.setTimeout(() => {
        // touch long-press copies immediately (matches Flutter/Compose)
        target = el
        positionOutline(el)
        commitCopy(el)
      }, LONG_PRESS_MS)
    },
    { capture: true, passive: true },
  )
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse') {
        lastMouse = { x: e.clientX, y: e.clientY }
        return
      }
      if (!touchStart) return
      if (
        Math.abs(e.clientX - touchStart.x) > TOUCH_MOVE_TOLERANCE ||
        Math.abs(e.clientY - touchStart.y) > TOUCH_MOVE_TOLERANCE
      ) {
        touchStart = null
        clearTimeout(pressTimer)
      }
    },
    { capture: true, passive: true },
  )
  window.addEventListener(
    'pointerup',
    (e) => {
      if (e.pointerType === 'mouse') return
      touchStart = null
      clearTimeout(pressTimer)
    },
    { capture: true, passive: true },
  )

  bubbleEl.addEventListener('click', () => {
    if (target) commitCopy(target)
  })

  // wheel over the bubble: parent/child navigation (page wheel untouched)
  bubbleEl.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (e.deltaY < 0) selectParent()
      else selectChild()
    },
    { passive: false },
  )

  window.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey
    if (mod && e.shiftKey && (e.key === 'w' || e.key === 'W')) {
      e.preventDefault()
      setEnabled(!enabled)
      return
    }
    if (!enabled || !target) return
    // Plain copy key (default C; Alt held is fine — macOS Option+C types "ç",
    // hence e.code). Cmd/Ctrl excluded so native copy still works, and typing
    // into an editable element is never hijacked.
    const t = e.target as HTMLElement | null
    const editable =
      !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
    if (e.code === copyCode() && !e.metaKey && !e.ctrlKey && !editable) {
      e.preventDefault()
      // Each press copies the current candidate, then advances — so pressing C
      // again picks the next overlapping widget under the cursor, outlines it,
      // and copies that one.
      const el = candidates[cycleIdx] ?? target
      target = el
      positionOutline(el)
      commitCopy(el)
      if (candidates.length > 1) cycleIdx = (cycleIdx + 1) % candidates.length
      return
    }
    if (e.key === 'Escape') hideAll()
    else if (e.key === 'ArrowUp') {
      e.preventDefault()
      selectParent()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      selectChild()
    }
  })

  // scrolling invalidates positions — cancel rather than chase
  window.addEventListener('scroll', () => hideAll(), { capture: true, passive: true })
}

if (typeof window !== 'undefined' && !(window as any).__WAIPOINT__) {
  ;(window as any).__WAIPOINT__ = true
  init()
}

export {}
