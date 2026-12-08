/**
 * Moves focus to the first field marked invalid (or a date still half-typed, which is marked only once left), after the
 * render that marks it, through a blur: leaving a field once shows the words under it (useFieldError). Without `root` the open dialog is searched, else the page: one editor is
 * open at a time.
 */
export function focusInvalid(root?: ParentNode | null) {
  requestAnimationFrame(() => {
    const find = (scope: ParentNode) => scope.querySelector<HTMLElement>('[aria-invalid="true"]:not(:disabled), [data-unread]:not(:disabled)')
    const field = root ? find(root) : [...document.querySelectorAll('dialog[open]')].map(find).find(Boolean) ?? find(document)
    field?.focus(); field?.blur(); field?.focus()
  })
}
