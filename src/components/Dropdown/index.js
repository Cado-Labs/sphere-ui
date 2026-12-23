import React, { useRef, useEffect, useImperativeHandle } from "react"
import { Dropdown as PrimeDropdown } from "primereact/dropdown"
import { locale } from "primereact/api"
import { classNames as cn } from "primereact/utils"

import {
  filterTooltipOptions,
  shouldFilterSelectOptions,
  pickDataAttributes,
  withOverlayScrolling,
} from "../../utils"

const EMPTY_MESSAGE = {
  ru: "Ничего не найдено",
  en: "Nothing found",
}

// Collection to track opened dropdowns
const collections = (() => {
  const dropdowns = []

  return {
    set: ref => dropdowns.push(ref),
    hide: ref => dropdowns.forEach(dropdown => {
      if (ref.getInput() !== dropdown.getInput()) {
        dropdown.hide()
      }
    }),
    remove: ref => {
      const input = ref.getInput()
      const index = dropdowns.findIndex(dropdown => dropdown.getInput() === input)
      if (index !== -1) dropdowns.splice(index, 1)
    },
  }
})()

export const Dropdown = withOverlayScrolling(React.forwardRef(({
  id,
  name,
  value,
  options,
  optionLabel,
  optionValue,
  optionDisabled,
  optionGroupLabel,
  optionGroupChildren,
  itemTemplate,
  valueTemplate,
  style,
  className,
  filter,
  filterBy = "label",
  placeholder,
  required = false,
  disabled = false,
  panelClassName,
  panelStyle,
  inputId,
  showClear = false,
  ariaLabel,
  ariaLabelledBy,
  autoFocus = false,
  tooltip,
  tooltipOptions,
  onChange,
  onFocus,
  onBlur,
  onMouseDown,
  onContextMenu,
  onShow,
  onHide,
  onFilter,
  ...props
}, ref) => {
  const dropdownRef = useRef(null)
  useImperativeHandle(ref, () => dropdownRef.current)

  const emptyMessage = EMPTY_MESSAGE[locale().locale]
  const dropdownClassName = cn(className, "w-full")
  const filteredTooltipOptions = filterTooltipOptions(tooltipOptions)
  const hasFilter = filter ?? shouldFilterSelectOptions(options)
  const dataAttributes = pickDataAttributes(props)

  const openRef = useRef(false)
  const staleFilterRef = useRef(false)
  const silentResetRef = useRef(false)
  const isEmpty = !options || options.length === 0

  // PrimeReact 10.8.5 dropped the filter text once the options became empty, without calling
  // onFilter; 10.9.9 keeps it, so a list reloaded while closed opens with the previous search.
  // The text typed into an open list stays. PrimeReact resets the filter only through clear(),
  // which also calls onChange; both callbacks are kept from the consumer. clear() does it only for
  // a list with the search on, and an empty list may have it off, so wait until it is on again.
  const forgetStaleFilter = () => {
    if (isEmpty && !openRef.current) {
      staleFilterRef.current = true
    }

    if (hasFilter && staleFilterRef.current) {
      staleFilterRef.current = false
      silentResetRef.current = true
      dropdownRef.current?.clear?.()
      silentResetRef.current = false
    }
  }

  useEffect(forgetStaleFilter, [hasFilter, isEmpty])

  const handleFilter = event => {
    if (!silentResetRef.current) {
      onFilter?.(event)
    }
  }

  const handleChange = event => {
    if (!silentResetRef.current) {
      onChange?.(event)
    }
  }

  const handleShow = event => {
    openRef.current = true

    const current = dropdownRef?.current
    if (current) {
      collections.hide(current)
      collections.set(current)
    }

    onShow?.(event)

    if (hasFilter && current) {
      const searchInput = current?.getOverlay()?.querySelector(".p-dropdown-filter")
      searchInput?.focus()
    }
  }

  const handleHide = () => {
    openRef.current = false
    forgetStaleFilter()

    if (dropdownRef?.current) {
      collections.remove(dropdownRef.current)
    }

    onHide?.()
  }

  useEffect(() => {
    return () => {
      if (dropdownRef?.current) {
        collections.remove(dropdownRef.current)
      }
    }
  }, [])

  return (
    <PrimeDropdown
      ref={dropdownRef}
      id={id}
      name={name}
      value={value}
      options={options}
      optionLabel={optionLabel}
      optionValue={optionValue}
      optionDisabled={optionDisabled}
      optionGroupLabel={optionGroupLabel}
      optionGroupChildren={optionGroupChildren}
      itemTemplate={itemTemplate}
      valueTemplate={valueTemplate}
      style={style}
      className={dropdownClassName}
      filter={hasFilter}
      filterBy={filterBy}
      filterDelay={0}
      placeholder={placeholder}
      required={required}
      disabled={disabled}
      panelClassName={panelClassName}
      panelStyle={panelStyle}
      inputId={inputId}
      showClear={showClear}
      ariaLabelledBy={ariaLabelledBy}
      ariaLabel={ariaLabel}
      emptyMessage={emptyMessage}
      emptyFilterMessage={emptyMessage}
      autoFocus={autoFocus}
      tooltip={tooltip}
      tooltipOptions={filteredTooltipOptions}
      showFilterClear
      onChange={handleChange}
      onFocus={onFocus}
      onBlur={onBlur}
      onMouseDown={onMouseDown}
      onContextMenu={onContextMenu}
      onShow={handleShow}
      onHide={handleHide}
      onFilter={handleFilter}
      {...dataAttributes}
    />
  )
}), { hide: true })
