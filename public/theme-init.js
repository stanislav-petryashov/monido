// The first script of the page: the theme, and a word when the app itself is slow to load.
// The theme before the first paint, otherwise dark would flash light. The logic mirrors src/lib/themeState.ts:
// the per-device choice 'ff-theme' (light | dark), otherwise (System) the device's prefers-color-scheme.
// An external file, not an inline script: the CSP allows scripts only from the own origin (script-src 'self').
(function () {
  var mode = 'system'
  try { mode = localStorage.getItem('ff-theme') || 'system' } catch (e) { /* storage is blocked: System */ }
  var dark = mode === 'dark' || (mode !== 'light' && !!window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  // Without this the browser paints the canvas with the system theme until the CSS loads (meta color-scheme).
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'

  // A slow connection: the app's own scripts have not drawn anything yet. The words are in the language of the last visit
  // (stored by src/i18n/client.ts), English before the first one.
  setTimeout(function () {
    var root = document.getElementById('root')
    if (!root || root.firstChild) return
    var words = ['This is taking longer than usual. Check the internet connection or try again.', 'Retry']
    try { words = JSON.parse(localStorage.getItem('fc.slow')) || words } catch (e) { /* storage is blocked: English */ }
    var box = document.createElement('div'), text = document.createElement('p'), again = document.createElement('button')
    box.className = 'slow-load'
    box.setAttribute('role', 'alert')
    text.textContent = words[0]
    again.className = 'btn btn--ghost'
    again.type = 'button'
    again.textContent = words[1]
    again.onclick = function () { location.reload() }
    box.append(text, again)
    root.append(box)
  }, 10000)
})()
