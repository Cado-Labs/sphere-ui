import React, { useContext } from "react"
import PrimeReact, { PrimeReactContext } from "primereact/api"

// PrimeReact 10.9 overlays read context.hideOverlaysOnDocumentScrolling on resize and scroll
// without checking for a PrimeReactProvider (TypeError when there is none) and, with the flag
// off, realign the overlay instead of hiding it. PrimeReact 10.8.5 hid Dropdown, MultiSelect,
// AutoComplete, ConfirmPopup and the DataTable filter menu and realigned OverlayPanel.
// Give the wrapped component a context with the 10.8.5 outcome (hide or realign). Other values
// of a context set by the consumer are kept; without one the PrimeReact global settings are used.
// With keepProvider a context set by the consumer is left untouched.
const OverlayScrolling = ({ hide, keepProvider = false, children }) => {
  const context = useContext(PrimeReactContext)

  if (context && (keepProvider || Boolean(context.hideOverlaysOnDocumentScrolling) === hide)) {
    return children
  }

  const value = { ...(context || PrimeReact), hideOverlaysOnDocumentScrolling: hide }

  return (
    <PrimeReactContext.Provider value={value}>
      {children}
    </PrimeReactContext.Provider>
  )
}

const withOverlayScrolling = (Component, options) => React.forwardRef((props, ref) => (
  <OverlayScrolling {...options}>
    <Component {...props} ref={ref} />
  </OverlayScrolling>
))

export { OverlayScrolling, withOverlayScrolling }
