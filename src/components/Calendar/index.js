import React, { useEffect, useRef, useImperativeHandle } from "react"
import { Calendar as PrimeCalendar } from "primereact/calendar"

import { isSameValue, normalizeDate, parseDateTime } from "./parsing"

const RANGE_SEPARATOR = " - "

const isValidDate = date => date instanceof Date && !isNaN(date.getTime())

// PrimeReact 10.9.9 cannot keep a typed range when the month/year navigators are on: it
// throws while applying the navigator limits and passes the raw text (keepInvalid) or null
// to onChange. Parse the range like 10.8.5 did and apply the limits to both dates.
// Returns [start, end] or null when the text is not a range in the right order.
const parseRange = (text, props) => {
  const tokens = text.split(RANGE_SEPARATOR).map(token => token.trim())

  if (tokens.length !== 2) {
    return null
  }

  try {
    const range = tokens.map(token => parseDateTime(token, props))

    if (!range.every(isValidDate)) {
      return null
    }

    range.forEach(date => normalizeDate(date, props))

    return range[1] >= range[0] ? range : null
  } catch (error) {
    return null
  }
}

export const Calendar = React.forwardRef((props, ref) => {
  const calendarRef = useRef(null)
  const typedRef = useRef(null)
  const changeFromInputRef = useRef(false)
  const valueRef = useRef(props.value)
  const pendingInputRef = useRef(null)
  const passedInputsRef = useRef(null)
  const changeEventRef = useRef(null)

  useImperativeHandle(ref, () => calendarRef?.current)

  const getInput = () => calendarRef.current?.getInput?.()

  const scrollListenerRef = useRef(null)

  const removeScrollListener = () => {
    if (scrollListenerRef.current) {
      window.removeEventListener("scroll", scrollListenerRef.current, true)
      scrollListenerRef.current = null
    }
  }

  const refocusRef = useRef(false)

  useEffect(() => removeScrollListener, [])

  // On Escape PrimeReact 10.9.9 hides the overlay, returns the focus to the field and skips the
  // next focus event. A field that already has the focus gets no such event, so the next real
  // focus is skipped: the overlay does not open or keeps the focus inside, and onFocus is not
  // called. Give PrimeReact the event it waits for. onShow comes only after the opening
  // animation, so the state of the overlay is read when the key is pressed.
  useEffect(() => {
    const isOpen = () => {
      const overlay = calendarRef.current?.getOverlay?.()

      return Boolean(overlay?.isConnected) && !overlay.className.includes("connected-overlay-exit")
    }

    const handleEscape = event => {
      const input = getInput()

      if (event.key !== "Escape" || !input || document.activeElement !== input || !isOpen()) {
        return
      }

      setTimeout(() => {
        if (document.activeElement === input && !isOpen()) {
          refocusRef.current = true
          input.dispatchEvent(new FocusEvent("focusin", { bubbles: true }))
          refocusRef.current = false
        }
      }, 0)
    }

    // PrimeReact 10.9.9 also opens the overlay on a click in the field that already has the focus
    // and moves the focus inside; return it to the field as after opening on focus
    const handleClick = event => {
      const input = getInput()

      if (input && event.target === input && !isOpen()) {
        setTimeout(() => calendarRef.current?.focus?.(), 0)
      }
    }

    document.addEventListener("keydown", handleEscape, true)
    document.addEventListener("click", handleClick, true)

    return () => {
      document.removeEventListener("keydown", handleEscape, true)
      document.removeEventListener("click", handleClick, true)
    }
  }, [])

  // PrimeReact 10.9.9 rewrites the field on every value change, even while the user types.
  // Remember the typed text and put it back after PrimeReact's own effects
  // while the field is focused. The text is kept for a value change produced by the input
  // itself (see handleChange) and dropped for any other change (overlay selection, presets,
  // clear, form reset, programmatic update), on blur and when the field is not focused.
  // Values are compared by content: a parent rerender with a new array or date object
  // holding the same dates is not a value change.
  useEffect(() => {
    if (!isSameValue(valueRef.current, props.value)) {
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

  // PrimeReact 10.9.9 rejects a typed time equal to minDate or maxDate to the second when
  // seconds are shown and milliseconds are not (its isSelectableTime treats the equal second as
  // out of range); 10.8.5 accepted it. Accept such a time like 10.9.9 accepts any other.
  const acceptBoundaryTime = event => {
    const { minDate, maxDate } = props
    const isSingle = !props.selectionMode || props.selectionMode === "single"

    if (
      changeEventRef.current === event || !props.onChange || !isSingle || !props.showTime ||
      props.timeOnly || !props.showSeconds || props.showMillisec ||
      props.disabledDates || props.enabledDates || props.disabledDays
    ) {
      return
    }

    let date = null

    try {
      date = parseDateTime(event.target.value, props)
    } catch (error) {
      return
    }

    const second = time => Math.floor(time.getTime() / 1000)
    const isBoundary = bound => isValidDate(bound) && second(bound) === second(date)

    if (
      !isValidDate(date) || !(isBoundary(minDate) || isBoundary(maxDate)) ||
      (minDate && date < minDate) || (maxDate && date > maxDate)
    ) {
      return
    }

    normalizeDate(date, props)

    const value = new Date(date.getTime())

    handleChange({
      originalEvent: event,
      value,
      stopPropagation: () => event.stopPropagation(),
      preventDefault: () => event.preventDefault(),
      target: { name: props.name, id: props.id, value },
    })
    calendarRef.current?.updateViewDate?.(event, date)
  }

  const finishInput = event => {
    passedInputsRef.current = passedInputsRef.current || new WeakMap()

    if (passedInputsRef.current.has(event)) {
      return
    }

    passedInputsRef.current.set(event, true)

    if (event.target === getInput()) {
      acceptBoundaryTime(event)
    }

    if (props.onInput) {
      props.onInput(event)
    }
  }

  // PrimeReact 10.9.9 calls onInput twice for typed text, before parsing it and after it, and
  // also for a mask update (a native event). 10.8.5 called it once per typed text, after
  // onChange, and not for a mask update. Pass on only the call after parsing; if PrimeReact
  // calls it only once, pass it on right after the event is handled.
  const handleInput = event => {
    if (event?.target && event.target === getInput()) {
      const { value, selectionStart, selectionEnd } = event.target

      typedRef.current = { value, selectionStart, selectionEnd }
    }

    if (!event?.nativeEvent) {
      return
    }

    if (pendingInputRef.current !== event) {
      pendingInputRef.current = event

      Promise.resolve().then(() => finishInput(event))

      return
    }

    pendingInputRef.current = null
    finishInput(event)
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

  // 10.8.5 also selected a date typed into the field (onSelect with the date, or the start of
  // a range); 10.9.9 only calls onChange for it
  const handleChange = event => {
    const originalEvent = event?.originalEvent
    const fromInput = Boolean(originalEvent?.target) && originalEvent.target === getInput()
    const changeEvent = props.selectionMode === "range" ? getRangeEvent(event) : event
    const selected = Array.isArray(changeEvent?.value) ? changeEvent.value[0] : changeEvent?.value

    changeFromInputRef.current = fromInput
    changeEventRef.current = fromInput ? originalEvent : null
    props.onChange(changeEvent)

    // A range parsed here never reached PrimeReact's view update: show its start month as 10.8.5
    // did (onViewDateChange for DatePicker)
    if (changeEvent !== event && originalEvent) {
      calendarRef.current?.updateViewDate?.(originalEvent, new Date(changeEvent.value[0].getTime()))
    }

    if (fromInput && props.onSelect && isValidDate(selected)) {
      props.onSelect({ originalEvent, value: selected })
    }
  }

  // PrimeReact 10.9.9 finds the time anywhere in the text (112:34 gives 12:34) and parses
  // "24.05.2024 12:3" as midnight; 10.8.5 required the whole text to match the format.
  const parseTypedDateTime = !props.parseDateTime && (props.showTime || props.timeOnly)
    ? text => parseDateTime(text, props)
    : props.parseDateTime

  const handleFocus = () => {
    if (refocusRef.current) {
      return
    }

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

      // The input itself scrolls its text when it does not fit; that is not a page scroll
      if (isPage || (scrolled !== getInput() && scrolled.contains?.(getInput()))) {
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
      parseDateTime={parseTypedDateTime}
      onInput={handleInput}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onShow={handleShow}
      onHide={handleHide}
    />
  )
})
