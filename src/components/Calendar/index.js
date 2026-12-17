import React, { useEffect, useRef, useImperativeHandle } from "react"
import { Calendar as PrimeCalendar } from "primereact/calendar"

const RANGE_SEPARATOR = " - "
// Maximum number of digits per supported numeric format token (yy is a four-digit year)
const FORMAT_TOKEN_SIZE = { d: 2, dd: 2, m: 2, mm: 2, yy: 4 }

const isValidDate = date => date instanceof Date && !isNaN(date.getTime())

// Strict parser for numeric formats made of d/dd, m/mm, yy and non-letter literals
const parseNumericDate = (text, format) => {
  if (typeof format !== "string" || format.includes("'")) {
    return null
  }

  const parts = {}
  let position = 0

  const isParsed = (format.match(/[a-zA-Z]+|[^a-zA-Z]/g) || []).every(token => {
    if (!/[a-zA-Z]/.test(token)) {
      position += 1

      return text[position - 1] === token
    }

    const size = FORMAT_TOKEN_SIZE[token]
    const digits = size && !(token[0] in parts)
      ? new RegExp(`^\\d{${token === "yy" ? size : 1},${size}}`).exec(text.slice(position))
      : null

    if (digits) {
      parts[token[0]] = Number(digits[0])
      position += digits[0].length
    }

    return Boolean(digits)
  })

  const { d: day, m: month, y: year } = parts

  if (!isParsed || position !== text.length || !day || !month || !year || month > 12) {
    return null
  }

  const date = new Date(year, month - 1, day)

  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null
}

// Returns [start, end] when both sides of a typed range parse, otherwise null
const parseRange = (text, { dateFormat, parseDateTime }) => {
  const tokens = text.split(RANGE_SEPARATOR).map(token => token.trim())

  if (tokens.length !== 2) {
    return null
  }

  try {
    const range = tokens.map(token => (
      parseDateTime ? parseDateTime(token) : parseNumericDate(token, dateFormat)
    ))

    return range.every(isValidDate) ? range : null
  } catch (error) {
    return null
  }
}

export const Calendar = React.forwardRef((props, ref) => {
  const calendarRef = useRef(null)
  const typedRef = useRef(null)
  const changeFromInputRef = useRef(false)
  const valueRef = useRef(props.value)

  useImperativeHandle(ref, () => calendarRef?.current)

  const getInput = () => calendarRef.current?.getInput?.()

  const scrollListenerRef = useRef(null)

  const removeScrollListener = () => {
    if (scrollListenerRef.current) {
      window.removeEventListener("scroll", scrollListenerRef.current, true)
      scrollListenerRef.current = null
    }
  }

  useEffect(() => removeScrollListener, [])

  // PrimeReact 10.9.9 rewrites the field on every value change, even while the user types.
  // Remember the typed text and put it back after PrimeReact's own effects
  // while the field is focused. The text is kept for a value change produced by the input
  // itself (see handleChange) and dropped for any other change (overlay selection, presets,
  // clear, form reset, programmatic update), on blur and when the field is not focused.
  useEffect(() => {
    if (valueRef.current !== props.value) {
      valueRef.current = props.value

      if (!changeFromInputRef.current) {
        typedRef.current = null
      }

      changeFromInputRef.current = false
    }

    const typed = typedRef.current
    const input = getInput()

    if (!typed) {
      return
    }

    if (!input || document.activeElement !== input) {
      typedRef.current = null
    } else if (input.value !== typed.value) {
      input.value = typed.value

      if (typed.selectionStart != null) {
        input.setSelectionRange(typed.selectionStart, typed.selectionEnd)
      }
    }
  })

  const handleInput = event => {
    if (event?.target && event.target === getInput()) {
      const { value, selectionStart, selectionEnd } = event.target

      typedRef.current = { value, selectionStart, selectionEnd }
    }

    if (props.onInput) {
      props.onInput(event)
    }
  }

  const handleBlur = event => {
    typedRef.current = null
    changeFromInputRef.current = false

    if (props.onBlur) {
      props.onBlur(event)
    }
  }

  // PrimeReact 10.9.9 cannot parse a typed range when the month/year navigators are on
  // and passes the raw text (keepInvalid) or null to onChange. Re-emit it as [start, end].
  const getRangeEvent = event => {
    const { value, originalEvent } = event || {}
    const input = getInput()
    let text = null

    if (typeof value === "string") {
      text = value
    } else if (value == null && input && originalEvent?.target === input) {
      text = input.value
    }

    const range = typeof text === "string" && text.includes(RANGE_SEPARATOR)
      ? parseRange(text, props)
      : null

    if (!range) {
      return event
    }

    return {
      ...event,
      value: range,
      ...(event.target && { target: { ...event.target, value: range } }),
    }
  }

  const handleChange = event => {
    const target = event?.originalEvent?.target

    changeFromInputRef.current = Boolean(target) && target === getInput()
    props.onChange(props.selectionMode === "range" ? getRangeEvent(event) : event)
  }

  const handleFocus = () => {
    if (props.onFocus) {
      props.onFocus()
    }

    setTimeout(() => {
      if (calendarRef?.current) {
        calendarRef.current.focus()
      }
    }, 0)
  }

  // PrimeReact 10.9.9 only realigns an open overlay on scroll; 10.8.5 hid it.
  // Hide it again when the page or a scrollable parent of the input scrolls.
  const handleShow = () => {
    if (props.onShow) {
      props.onShow()
    }

    // 10.8.5 did not hide the modal touchUI panel on scroll either
    if (props.touchUI || scrollListenerRef.current) {
      return
    }

    scrollListenerRef.current = event => {
      const scrolled = event.target
      const isPage = scrolled === document || scrolled === window

      if (!isPage && calendarRef.current?.getOverlay?.()?.contains(scrolled)) {
        return
      }

      if (isPage || scrolled.contains?.(getInput())) {
        calendarRef.current?.hide?.()
      }
    }

    window.addEventListener("scroll", scrollListenerRef.current, true)
  }

  const handleHide = () => {
    if (props.onHide) {
      props.onHide()
    }

    removeScrollListener()
  }

  return (
    <PrimeCalendar
      {...props}
      ref={calendarRef}
      onChange={props.onChange ? handleChange : undefined}
      onInput={handleInput}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onShow={handleShow}
      onHide={handleHide}
    />
  )
})
