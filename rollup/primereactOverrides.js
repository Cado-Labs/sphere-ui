// PrimeReact is bundled into dist. The overrides below change its code during the build where the
// cause is an internal ref that props and refs do not reach. They restore the 10.8.5 behavior.
//
// On a PrimeReact update the build fails if the code below is not found. Check whether the
// problem is still there, then update the override or delete it.
// Components imported directly from "primereact" do not get these overrides.

const createOverride = ({ name, components, pattern, replace }) => ({
  name,
  transform: (code, id) => {
    const component = id.match(/primereact\/(\w+)\/\1\.esm\.js$/)?.[1]

    if (!components.includes(component)) return null

    if (code.match(pattern)?.length !== 1) {
      throw new Error(`PrimeReact ${component} has changed, check the override "${name}"`)
    }

    return { code: code.replace(pattern, replace), map: null }
  },
})

// OverlayPanel, ConfirmPopup and the DataTable column filter menu.
// PrimeReact 10.9.9 forgets a click inside the overlay only on the next click outside, so that
// click does not close the overlay. 10.8.5 forgot it right after the click.
const forgetClickInsideOverlay = createOverride({
  name: "forget-click-inside-overlay",
  components: ["overlaypanel", "confirmpopup", "datatable"],
  pattern: new RegExp(
    /if \(valid\) \{\s+if \(type === 'outside'\) \{/.source +
    /(?=[^}]+!(isPanelClicked|selfClick)\.current)/.source,
    "g",
  ),
  replace: (match, flag) => (
    `if (!valid && type === 'outside') { ${flag}.current = false; }\n${match}`
  ),
})

// Calendar.
// PrimeReact 10.9.9 returns the focus to the field after Escape and skips the focus event this
// causes. A field that already has the focus gets no such event, so the next real focus is
// skipped instead: the overlay does not open and onFocus is not called.
const skipOnlyOwnCalendarFocus = createOverride({
  name: "skip-only-own-calendar-focus",
  components: ["calendar"],
  pattern: /ignoreFocusFunctionality\.current = true;/g,
  replace: "ignoreFocusFunctionality.current = document.activeElement !== inputRef.current;",
})

export const primereactOverrides = [forgetClickInsideOverlay, skipOnlyOwnCalendarFocus]
