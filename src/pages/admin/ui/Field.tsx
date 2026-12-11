import { FieldError } from './FieldError'
import { cloneElement, useId, type ReactElement, type ReactNode } from 'react'
import '../../../styles/controls.css'

type Control = ReactElement<{ 'aria-describedby'?: string, 'aria-labelledby'?: string, placeholder?: string }>

/**
 * A form field: the caption inside the control's 58px box, tied to it through <label> and aria-labelledby — the latter
 * keeps the name to the caption when the label also holds a button (the password's eye). While a text input is empty and not
 * focused the caption rests in the value's place; a focus or a value moves it to the top (:placeholder-shown in
 * controls.css, so every input in a Field carries a placeholder, a blank one by default, and a format sample shows only
 * once the caption is up); a dropdown's and a textarea's caption stays on top. A unit (%, mo, a currency code) sits in the
 * field as a visible suffix and is read after the caption ("Rate (%)"). A hint (an example, where a value comes from)
 * goes under the control and is read with it through aria-describedby — not in a placeholder, which vanishes as one types.
 * `group` — the control is an OptionPicker (a group of radios): it is not inside a <label>, which would pass a click on the
 * caption to the first option; the caption names the group through aria-labelledby and stays above it; `hideLabel` leaves it to a screen reader only, for
 * options that explain themselves (a loan's type; an account's owner, currency and type).
 */
interface FieldProps {
  label: string
  hint?: ReactNode
  unit?: string
  group?: boolean
  hideLabel?: boolean
  /** Keep the feedback slot mounted, including while the message is absent. */
  error?: string
  children: Control
}

export function Field(props: FieldProps) {
  const { label, hint, unit, group = false, hideLabel = false, error, children } = props
  const labelId = useId()
  const hintId = useId()
  // the control's own description (an error) stays: the hint is added to it
  const describedBy = [hint || error ? hintId : undefined, children.props['aria-describedby']].filter(Boolean).join(' ') || undefined
  const Wrapper = group ? 'div' : 'label'
  const cloned = cloneElement(children, {
    'aria-labelledby': labelId, 'aria-describedby': describedBy,
    ...(children.type === 'input' && { placeholder: children.props.placeholder ?? ' ' }),
  })
  const control = (
    <Wrapper className={group ? 'field' : 'field field--inset'}>
      <span id={labelId} className={group && hideLabel ? 'sr-only' : 'field__label'}>{label}{unit && <>{' '}<span className="sr-only">({unit})</span></>}</span>
      {unit ? (
        <span className="input-unit">
          {cloned}
          <span className="input-unit__suffix" aria-hidden="true">{unit}</span>
        </span>
      ) : cloned}
    </Wrapper>
  )
  if (!hint && !('error' in props)) return control
  return (
    <div className="field">
      {control}
      <span id={hintId} className="field__hint">{error ? <FieldError>{error}</FieldError> : hint}</span>
    </div>
  )
}
