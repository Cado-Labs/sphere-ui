import React, { useEffect, useRef, useState, useImperativeHandle } from "react"
import { Tree as PrimeTree } from "primereact/tree"

import { pickDataAttributes } from "../../utils"

const isSameKeys = (first, second) => {
  const keys = Object.keys(first)

  return keys.length === Object.keys(second).length && keys.every(key => key in second)
}

export const Tree = React.forwardRef(({
  id,
  value,
  selectionMode,
  selectionKeys,
  expandedKeys,
  style,
  className,
  contentStyle,
  contentClassName,
  metaKeySelection = true,
  propagateSelectionUp = true,
  propagateSelectionDown = true,
  loading = false,
  dragdropScope,
  header,
  footer,
  ariaLabel,
  ariaLabelledBy,
  nodeTemplate,
  togglerTemplate,
  showHeader = true,
  disabled = false,
  onSelect,
  onUnselect,
  onExpand,
  onCollapse,
  onSelectionChange,
  onToggle,
  onDragDrop,
  onNodeClick,
  filter,
  filterBy,
  filterMode,
  filterValue,
  filterPlaceholder,
  ...props
}, ref) => {
  const dataAttributes = pickDataAttributes(props)

  const treeRef = useRef(null)

  useImperativeHandle(ref, () => treeRef.current)

  // PrimeReact 10.9.9 reports the nodes opened by the filter through onToggle, again after every
  // new `value`: a parent that builds `value` on render and stores `expandedKeys` re-renders
  // endlessly, and the nodes stay open once the filter is cleared. 10.8.5 did not call onToggle
  // for the filter. Keep these nodes here and pass on only the user's toggles.
  const [ownKeys, setOwnKeys] = useState(expandedKeys)
  const [filterKeys, setFilterKeys] = useState({})
  const userKeys = onToggle ? expandedKeys : ownKeys

  useEffect(() => {
    setOwnKeys(expandedKeys)
  }, [expandedKeys])

  const handleToggle = event => {
    const { originalEvent, value: keys } = event

    if (!originalEvent) {
      const opened = Object.fromEntries(
        Object.entries(keys).filter(([key]) => !(userKeys && key in userKeys)),
      )

      setFilterKeys(current => (isSameKeys(current, opened) ? current : opened))

      return
    }

    setFilterKeys(current => Object.fromEntries(
      Object.entries(current).filter(([key]) => key in keys),
    ))

    const nextKeys = Object.fromEntries(
      Object.entries(keys).filter(([key]) => !(key in filterKeys)),
    )

    if (onToggle) {
      onToggle({ ...event, value: nextKeys })
    } else {
      setOwnKeys(nextKeys)
    }
  }

  // A cleared filter brings back the nodes the user had open
  const handleInput = event => {
    if (event.target.classList?.contains("p-tree-filter") && !event.target.value) {
      setFilterKeys(current => (isSameKeys(current, {}) ? current : {}))
    }
  }

  useEffect(() => {
    const treeElement = treeRef.current?.getElement()
    if (treeElement) {
      treeElement.removeAttribute("role")
      treeElement.querySelectorAll("[role]").forEach(el => el.removeAttribute("role"))
    }
  })

  return (
    <PrimeTree
      ref={treeRef}
      id={id}
      value={value}
      selectionMode={selectionMode}
      selectionKeys={selectionKeys}
      expandedKeys={filter ? { ...userKeys, ...filterKeys } : expandedKeys}
      style={style}
      className={className}
      contentStyle={contentStyle}
      contentClassName={contentClassName}
      metaKeySelection={metaKeySelection}
      propagateSelectionUp={propagateSelectionUp}
      propagateSelectionDown={propagateSelectionDown}
      loading={loading}
      dragdropScope={dragdropScope}
      header={header}
      footer={footer}
      ariaLabel={ariaLabel}
      ariaLabelledBy={ariaLabelledBy}
      nodeTemplate={nodeTemplate}
      togglerTemplate={togglerTemplate}
      showHeader={showHeader}
      disabled={disabled}
      onSelect={onSelect}
      onUnselect={onUnselect}
      onExpand={onExpand}
      onCollapse={onCollapse}
      onSelectionChange={onSelectionChange}
      onToggle={filter ? handleToggle : onToggle}
      onDragDrop={onDragDrop}
      onNodeClick={onNodeClick}
      filter={filter}
      filterBy={filterBy}
      filterDelay={0}
      pt={filter ? { filterContainer: { onInput: handleInput } } : undefined}
      filterMode={filterMode}
      filterValue={filterValue}
      filterPlaceholder={filterPlaceholder}
      {...dataAttributes}
    />
  )
})
