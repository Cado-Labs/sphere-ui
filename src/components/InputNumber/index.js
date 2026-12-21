import React, { useEffect, useImperativeHandle, useRef } from "react"
import { InputNumber as PrimeInputNumber } from "primereact/inputnumber"

import { filterTooltipOptions, pickDataAttributes } from "../../utils"

export const InputNumber = React.forwardRef(({
  value,
  inputRef,
  format = true,
  showButtons = false,
  locale,
  suffix,
  prefix,
  useGrouping = true,
  minFractionDigits,
  maxFractionDigits,
  id,
  name,
  type = "text",
  allowEmpty = true,
  step = 1,
  min = -Infinity,
  max,
  disabled = false,
  required = false,
  tabIndex,
  pattern,
  inputMode,
  placeholder,
  mode = "decimal",
  currency,
  currencyDisplay,
  maxLength,
  readOnly = false,
  size,
  style,
  className,
  inputId,
  autoFocus = false,
  inputStyle,
  inputClassName,
  tooltip,
  tooltipOptions,
  ariaLabelledBy,
  onValueChange,
  onChange,
  onBlur,
  onFocus,
  onKeyDown,
  ...props
}, ref) => {
  const filteredTooltipOptions = filterTooltipOptions(tooltipOptions)
  const dataAttributes = pickDataAttributes(props)

  const inputNumberRef = useRef(null)
  const pasteRef = useRef(null)

  useImperativeHandle(ref, () => inputNumberRef.current)

  const getInput = () => inputNumberRef.current?.getInput?.()
  const minusAllowed = min === null || min === undefined || min === "" || min < 0

  // PrimeReact 10.9 also calls onChange from effects (value/locale/format changes)
  // with originalEvent: null; consumers expect onChange only for user events
  const handleChange = onChange && (event => {
    if (event?.originalEvent) {
      onChange(event)
    }
  })

  // PrimeReact 10.9 pastes a fractional number straight into the field and reports it through
  // onValueChange only, without the minus check. 10.8.5 ignored a negative number when minus
  // is not allowed and otherwise reported the pasted number through onChange; min/max were
  // applied on blur. Restore that sequence.
  const handlePastedFraction = event => {
    const input = getInput()
    const before = pasteRef.current

    pasteRef.current = null

    if (event.value < 0 && !minusAllowed) {
      if (input && before) {
        input.value = before.value

        if (typeof input.selectionStart === "number") {
          input.setSelectionRange(before.selectionStart, before.selectionEnd)
        }
      }

      return
    }

    if (!before || !input || before.value !== input.value) {
      handleChange?.({ originalEvent: event.originalEvent, value: roundAsShown(event.value) })
    }
  }

  // The field shows the pasted number rounded by the formatter (maxFractionDigits, currency);
  // 10.8.5 passed that rounded number to onChange
  const roundAsShown = number => {
    const formatter = format && inputNumberRef.current?.getFormatter?.()

    if (!formatter?.formatToParts) {
      return number
    }

    const PARTS = { integer: null, fraction: null, decimal: ".", minusSign: "-" }
    const text = formatter.formatToParts(number)
      .map(({ type, value: part }) => (type in PARTS ? PARTS[type] ?? part : ""))
      .join("")
    const rounded = Number(text)

    return text && Number.isFinite(rounded) ? rounded : number
  }

  // PrimeReact 10.9 calls onValueChange from the value effect for every external value change
  // (originalEvent: null); 10.8.5 did it only when the value was corrected by min/max.
  const handleValueChange = event => {
    const originalEvent = event?.originalEvent

    if (originalEvent?.type === "paste") {
      handlePastedFraction(event)
    } else if (originalEvent || event?.value !== value) {
      onValueChange?.(event)
    }
  }

  // PrimeReact 10.9 turns "-" typed into an empty field into "0"; restore the 10.8.5
  // outcome (field shows "-", onChange gets "-") for exactly this case. A native number
  // input cannot show "-" alone or move the caret, so it keeps PrimeReact's handling.
  const handleKeyDown = event => {
    onKeyDown?.(event)

    const input = event.target
    const isTextInput = typeof input.selectionStart === "number"

    if (
      !event.defaultPrevented && event.key === "-" && minusAllowed && isTextInput &&
      !input.value.trim()
    ) {
      event.preventDefault()
      input.value = "-"
      input.setSelectionRange(1, 1)
      handleChange?.({ originalEvent: event, value: "-" })
    }
  }

  // Remember the field before a paste: PrimeReact 10.9 overwrites it before reporting the value
  useEffect(() => {
    const input = getInput()

    if (!input) {
      return undefined
    }

    const rememberField = () => {
      pasteRef.current = {
        value: input.value,
        selectionStart: input.selectionStart,
        selectionEnd: input.selectionEnd,
      }
    }

    input.addEventListener("paste", rememberField)

    return () => input.removeEventListener("paste", rememberField)
  }, [])

  // PrimeReact 10.9 ignores a typed decimal separator when inputMode resolves to "numeric"
  // and min, max, prefix and suffix are all falsy (min={0}); 10.8.5 accepted it. PrimeReact
  // gets inputMode "decimal" for that check, the field keeps the 10.8.5 inputmode attribute.
  const nativeInputMode = inputMode ||
    (mode === "decimal" && !minFractionDigits ? "numeric" : "decimal")

  useEffect(() => {
    const input = getInput()

    if (input && input.getAttribute("inputmode") !== nativeInputMode) {
      input.setAttribute("inputmode", nativeInputMode)
    }
  })

  return (
    <PrimeInputNumber
      ref={inputNumberRef}
      value={value}
      inputRef={inputRef}
      format={format}
      showButtons={showButtons}
      locale={locale}
      suffix={suffix}
      prefix={prefix}
      useGrouping={useGrouping}
      minFractionDigits={minFractionDigits}
      maxFractionDigits={maxFractionDigits}
      id={id}
      name={name}
      type={type}
      allowEmpty={allowEmpty}
      step={step}
      min={min}
      max={max}
      disabled={disabled}
      required={required}
      tabIndex={tabIndex}
      pattern={pattern}
      inputMode="decimal"
      placeholder={placeholder}
      mode={mode}
      currency={currency}
      currencyDisplay={currencyDisplay}
      maxLength={maxLength}
      readOnly={readOnly}
      size={size}
      style={style}
      className={className}
      inputId={inputId}
      autoFocus={autoFocus}
      inputStyle={inputStyle}
      inputClassName={inputClassName}
      tooltip={tooltip}
      tooltipOptions={filteredTooltipOptions}
      ariaLabelledBy={ariaLabelledBy}
      onValueChange={handleValueChange}
      onChange={handleChange}
      onBlur={onBlur}
      onFocus={onFocus}
      onKeyDown={handleKeyDown}
      {...dataAttributes}
    />
  )
})
