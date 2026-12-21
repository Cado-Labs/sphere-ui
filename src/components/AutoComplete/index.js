import React from "react"
import { AutoComplete as PrimeAutoComplete } from "primereact/autocomplete"

import { withOverlayScrolling } from "../../utils"

export const AutoComplete = withOverlayScrolling(React.forwardRef(({
  ...props
}, ref) => {
  return (
    <PrimeAutoComplete
      ref={ref}
      {...props}
    />
  )
}), { hide: true })
