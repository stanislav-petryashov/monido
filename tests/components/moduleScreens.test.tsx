// Screens that modules own (goals, real estate) inside the Data page.
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { DataPage } from '../../src/pages/admin/DataPage'
import { RealEstateScreen } from '../../src/modules/real-estate/RealEstateScreen'
import { sent, stubApi, WRITES } from '../helpers/http'
import { renderAdmin as renderPage } from '../helpers/render'
import { enterValuation, header, headerAction, propertyMenu, typeText } from '../helpers/adminScreens'

// The charts draw on a canvas that jsdom does not have: these tests do not look at them

afterEach(() => { window.history.replaceState(null, '', '/') })

describe('Real estate screen', () => {
  const valuation = (rowid: number, valuation_year: number, member: string | null = null) => ({ rowid, name: 'City apartment', valuation_year, value: 84300, currency: 'USD', purchase_date: '2025-01-01', purchase_price: 61000, purchase_currency: 'USD', notes: null, member })
  const stubProperty = () => stubApi({ real_estate: [valuation(1, 2031, 'Robin')], members: [{ rowid: 1, name: 'Robin' }] })
  /** The bodies of the writes that went out, by method and path. */
  const writes = (fetchMock: ReturnType<typeof stubApi>) => sent<Record<string, unknown>>(fetchMock, WRITES)

  it('follows the list–detail pattern: header action, list, properties, row menu', async () => {
    stubProperty()
    renderPage(<DataPage screen={RealEstateScreen} />)
    expect(await headerAction('Add property')).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: /^City apartment/ }))
    expect(screen.getAllByRole('term').map(t => t.textContent)).toEqual(['Value', 'Since purchase', 'Average per year', 'Share of assets'])
    // the purchase date is written as every other date, not as the stored ISO text
    expect(screen.getByText('bought 01/01/2025')).toBeInTheDocument()
    expect(screen.queryByText('2025-01-01')).toBeNull()
    expect(screen.getByRole('button', { name: 'Actions: 2031' })).toBeInTheDocument()
  })

  it('opens with the property the address names (a link from Net worth); an unknown name opens none', async () => {
    stubProperty()
    window.history.replaceState(null, '', `/real-estate#${encodeURIComponent('City apartment')}`)
    const { unmount } = renderPage(<DataPage screen={RealEstateScreen} />)
    expect(await screen.findByRole('button', { name: /^City apartment/ })).toHaveAttribute('aria-current', 'true')
    expect(screen.getAllByRole('term').map(t => t.textContent)).toEqual(['Value', 'Since purchase', 'Average per year', 'Share of assets'])
    unmount()

    stubProperty()
    window.history.replaceState(null, '', `/real-estate#${encodeURIComponent('Sold house')}`)
    renderPage(<DataPage screen={RealEstateScreen} />)
    expect(await screen.findByRole('button', { name: /^City apartment/ })).not.toHaveAttribute('aria-current')
    expect(screen.queryAllByRole('term')).toEqual([])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('names every field of the new-property form', async () => {
    stubProperty()
    renderPage(<DataPage screen={RealEstateScreen} />)
    fireEvent.click(await headerAction('Add property'))
    const dialog = screen.getByRole('dialog', { name: 'New property' })
    for (const name of ['Name', 'Purchase price', 'Valuation year', 'Value', 'Note']) {
      expect(within(dialog).getByRole('textbox', { name })).toBeInTheDocument()
    }
    expect(within(dialog).getByRole('combobox', { name: 'Purchase currency' })).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: 'Purchase date' })).toHaveAttribute('placeholder', 'MM/DD/YYYY')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'Valuation year' })).toBeNull()
  })

  it('the new-property form uses the form system: grouped amounts, a date picker, the family currencies', async () => {
    const fetchMock = stubApi({ real_estate: [valuation(1, 2031)], currencies: [{ rowid: 1, code: 'USD' }, { rowid: 2, code: 'EUR' }], members: [{ rowid: 1, name: 'Robin' }] })
    renderPage(<DataPage screen={RealEstateScreen} />)
    fireEvent.click(await headerAction('Add property'))
    const dialog = screen.getByRole('dialog', { name: 'New property' })
    const purchase = within(dialog).getByRole('combobox', { name: 'Purchase currency' })
    await waitFor(() => expect(within(purchase).getAllByRole('option').map(o => o.textContent)).toEqual(['EUR', 'USD']))
    fireEvent.change(purchase, { target: { value: 'USD' } })
    const price = within(dialog).getByRole('textbox', { name: 'Purchase price (USD)' })
    expect(price).toHaveClass('admin-input--num')
    fireEvent.change(price, { target: { value: '61000,5' } })
    expect(price).toHaveValue('61,000.5')
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Name' }), { target: { value: 'Lake cabin' } })
    fireEvent.change(within(dialog).getByLabelText('Purchase date'), { target: { value: '2030-04-01' } })
    // unreadable: a separator with no digits after it (a typed "1.000" is now "1.00", a readable one)
    typeText(within(dialog).getByRole('textbox', { name: 'Value (USD)' }), '1,')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }))
    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent('Not a number')
    expect(writes(fetchMock)).toHaveLength(0)
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Value (USD)' }), { target: { value: '84 300' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(writes(fetchMock)).toHaveLength(1))
    expect(writes(fetchMock)[0].body).toMatchObject({
      name: 'Lake cabin', purchase_date: '2030-04-01', purchase_price: '61000.5', purchase_currency: 'USD', value: '84300', currency: 'USD',
    })
  })

  it('a valuation row reads its value as an amount and refuses one it cannot read', async () => {
    const fetchMock = stubApi({ real_estate: [valuation(1, 2031)] })
    renderPage(<DataPage screen={RealEstateScreen} />)
    fireEvent.click(await screen.findByRole('button', { name: /^City apartment/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Actions: 2031' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }))
    const value = screen.getByRole('textbox', { name: 'Value (USD)' })
    expect(value).toHaveValue('84,300')
    expect(value).toHaveClass('admin-input--num')
    // unreadable: a separator with no digits after it (a typed "1.000" is now "1.00", a readable one)
    typeText(value, '1,')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Not a number')
    expect(writes(fetchMock)).toHaveLength(0)
    fireEvent.change(value, { target: { value: '90 000,5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(writes(fetchMock)).toHaveLength(1))
    expect(writes(fetchMock)[0].body).toMatchObject({ value: '90000.5' })
  })

  it('a stored three-decimal value saves unchanged in the valuation row and the property form', async () => {
    const stored = { ...valuation(1, 2031, 'Robin'), value: 1234.125, purchase_price: 4321.125 }
    const fetchMock = stubApi({ real_estate: [stored], members: [{ rowid: 1, name: 'Robin' }] })
    renderPage(<DataPage screen={RealEstateScreen} />)
    fireEvent.click(await screen.findByRole('button', { name: /^City apartment/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Actions: 2031' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(writes(fetchMock)).toHaveLength(1))
    expect(writes(fetchMock)[0].body).toMatchObject({ value: '1234.125' })
    await propertyMenu('Edit property')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(writes(fetchMock).length).toBeGreaterThan(1))
    expect(writes(fetchMock)[1].body).toMatchObject({ name: 'City apartment', values: { purchase_price: 4321.125 } })
  })

  it('the property edit card is a form: Escape cancels, Enter saves, a half-typed purchase date is not written', async () => {
    const fetchMock = stubProperty()
    renderPage(<DataPage screen={RealEstateScreen} />)
    fireEvent.click(await screen.findByRole('button', { name: /^City apartment/ }))
    await propertyMenu('Edit property')
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name' }), { key: 'Escape' })
    expect(screen.queryByRole('textbox', { name: 'Name' })).toBeNull()
    await propertyMenu('Edit property')
    const date = screen.getByRole('textbox', { name: 'Purchase date' })
    fireEvent.change(date, { target: { value: '01/0' } })
    // Enter on the date itself is held by the field; Save is refused
    expect(fireEvent.keyDown(date, { key: 'Enter' })).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    // the field says what is wrong and takes the focus: no notification
    await waitFor(() => expect(date).toHaveFocus(), { timeout: 5000 })
    expect(date).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByText('Could not save')).toBeNull()
    expect(writes(fetchMock)).toHaveLength(0)
    fireEvent.change(date, { target: { value: '2025-02-01' } })
    const name = screen.getByRole('textbox', { name: 'Name' })
    if (fireEvent.keyDown(name, { key: 'Enter' })) fireEvent.submit(name.closest('form')!)
    await waitFor(() => expect(writes(fetchMock)).toHaveLength(1))
    expect(writes(fetchMock)[0].body).toMatchObject({ name: 'City apartment', values: { purchase_date: '2025-02-01' } })
  }, 15_000) // three opens of the card: over the 5 s default when every file runs at once

  it('a note that looks like an amount is prefilled as it was written', async () => {
    stubApi({ real_estate: [{ ...valuation(1, 2031), notes: '1234.125' }] })
    renderPage(<DataPage screen={RealEstateScreen} />)
    fireEvent.click(await screen.findByRole('button', { name: /^City apartment/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Actions: 2031' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }))
    expect(screen.getByDisplayValue('1234.125')).toBeInTheDocument()
    expect(screen.queryByDisplayValue('1234.1250')).toBeNull()
  })

  it('sends a shared owner change once for all valuations', async () => {
    const fetchMock = stubApi({ real_estate: [valuation(1, 2030), valuation(2, 2031)], members: [{ rowid: 1, name: 'Robin' }, { rowid: 2, name: 'Noa' }] })
    renderPage(<DataPage screen={RealEstateScreen} />)
    fireEvent.click(await screen.findByRole('button', { name: /^City apartment/ }))
    expect(within(screen.getByRole('list', { name: 'About the property' })).queryByText(/Robin|Noa/)).toBeNull()
    await propertyMenu('Edit property')
    const owner = await screen.findByRole('radiogroup', { name: 'Owner' })
    await waitFor(() => expect(within(owner).getAllByRole('radio').map(o => o.parentElement?.textContent)).toEqual(['Noa', 'Robin']))
    // recorded without an owner before one was required: the form asks for it
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(owner).toHaveAccessibleDescription('Select an owner'))
    expect(writes(fetchMock)).toHaveLength(0)
    fireEvent.click(within(owner).getByRole('radio', { name: 'Noa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(writes(fetchMock)).toHaveLength(1))
    expect(writes(fetchMock)[0]).toMatchObject({ method: 'POST', url: '/api/real-estate/update', body: { name: 'City apartment', values: { member: 'Noa' } } })
  })

  it('with several members a new property asks whose it is', async () => {
    const fetchMock = stubApi({ real_estate: [valuation(1, 2031, 'Robin')], members: [{ rowid: 1, name: 'Robin' }, { rowid: 2, name: 'Noa' }] })
    renderPage(<DataPage screen={RealEstateScreen} />)
    fireEvent.click(await headerAction('Add property'))
    const owner = screen.getByRole('radiogroup', { name: 'Owner' })
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Lake cabin' } })
    typeText(screen.getByRole('textbox', { name: 'Purchase date' }), '01012020')
    typeText(screen.getByRole('textbox', { name: /^Purchase price/ }), '100')
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(owner).toHaveFocus())
    expect(owner).toHaveAccessibleDescription('Select an owner')
    expect(writes(fetchMock)).toHaveLength(0)
    fireEvent.click(within(owner).getByRole('radio', { name: 'Noa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(writes(fetchMock)[0]?.body).toMatchObject({ name: 'Lake cabin', member: 'Noa' }))
  })

  it('a new property has the only member as its owner, and a new valuation keeps it', async () => {
    const fetchMock = stubApi({ real_estate: [valuation(1, 2020, 'Robin')], members: [{ rowid: 1, name: 'Robin' }] })
    renderPage(<DataPage screen={RealEstateScreen} />)
    fireEvent.click(await headerAction('Add property'))
    const owner = screen.getByRole('radiogroup', { name: 'Owner' })
    expect(within(owner).getByRole('radio', { name: 'Robin' })).toBeChecked()
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Lake cabin' } })
    typeText(screen.getByRole('textbox', { name: 'Purchase date' }), '01012020')
    typeText(screen.getByRole('textbox', { name: /^Purchase price/ }), '100')
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(writes(fetchMock)).toHaveLength(1))
    expect(writes(fetchMock)[0]).toMatchObject({ method: 'POST', url: '/api/admin/real_estate', body: { name: 'Lake cabin', member: 'Robin' } })

    fireEvent.click(screen.getByRole('button', { name: /^City apartment/ }))
    await enterValuation()
    fireEvent.change(screen.getByRole('textbox', { name: 'Year' }), { target: { value: '2032' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(writes(fetchMock)).toHaveLength(2))
    expect(writes(fetchMock)[1].body).toMatchObject({ name: 'City apartment', member: 'Robin', valuation_year: '2032' })
  })

  it('edits a valuation in place with named fields', async () => {
    stubProperty()
    renderPage(<DataPage screen={RealEstateScreen} />)
    fireEvent.click(await screen.findByRole('button', { name: /^City apartment/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Actions: 2031' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }))
    expect(screen.getByRole('textbox', { name: 'Value (USD)' })).toHaveValue('84,300')
  })

  it('with no objects says so', async () => {
    stubApi()
    renderPage(<DataPage screen={RealEstateScreen} />)
    expect(await screen.findByText('No properties yet')).toBeInTheDocument()
    expect(screen.getByText('Add your first property.')).toBeInTheDocument()
  })
})

describe('The header action is there while a screen is still loading', () => {
  it.each([
    ['real_estate', RealEstateScreen, 'Add property'],
  ] as const)('%s', (_table, screenView, name) => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    renderPage(<DataPage screen={screenView} />)
    // the button's place is taken at once, so it does not jump into the header after loading; it cannot be pressed yet
    expect(within(header()).getByRole('button', { name })).toBeDisabled()
    expect(screen.getByText('Loading…')).toBeInTheDocument()
  })
})
