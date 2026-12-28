import { focusInvalid } from '../../src/pages/admin/ui/focusInvalid'

const frame = () => new Promise(resolve => requestAnimationFrame(resolve))

afterEach(() => { document.body.replaceChildren() })

it('reaches the field of a form that is still disabled by its submit on the first frame', async () => {
  document.body.innerHTML = '<fieldset disabled><input aria-invalid="true"></fieldset>'
  focusInvalid()
  await frame()
  expect(document.activeElement).toBe(document.body)
  document.querySelector('fieldset')!.disabled = false
  await frame()
  await frame()
  expect(document.activeElement).toBe(document.querySelector('input'))
})
