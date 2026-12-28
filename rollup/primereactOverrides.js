// PrimeReact is bundled into dist. The overrides below change its code during the build where the
// cause is internal state that props and refs do not reach. They restore the 10.8.5 behavior.
//
// On a PrimeReact update the build fails if a component or the code below is not found. Check
// whether the problem is still there, then update the override or delete it.
// Components imported directly from "primereact" do not get these overrides.

const overrides = [
  // PrimeReact 10.9.9 forgets a click inside the overlay only on the next click outside, so that
  // click does not close the overlay. 10.8.5 forgot it right after the click.
  // In datatable this is the column filter menu.
  {
    name: "forget a click inside the overlay",
    components: ["overlaypanel", "confirmpopup", "datatable"],
    pattern: new RegExp(
      /if \(valid\) \{\s+if \(type === 'outside'\) \{/.source +
      /(?=[^}]+!(isPanelClicked|selfClick)\.current)/.source,
      "g",
    ),
    replace: (match, flag) => (
      `if (!valid && type === 'outside') { ${flag}.current = false; }\n${match}`
    ),
  },

  // PrimeReact 10.9.9 returns the focus to the field after Escape and skips the focus event this
  // causes. A field that already has the focus gets no such event, so the next real focus is
  // skipped instead: the overlay does not open and onFocus is not called.
  {
    name: "skip only the focus event caused by Escape",
    components: ["calendar"],
    pattern: /ignoreFocusFunctionality\.current = true;/g,
    replace: "ignoreFocusFunctionality.current = document.activeElement !== inputRef.current;",
  },

  // PrimeReact 10.9.9 also opens the overlay on a click in the field that already has the focus,
  // and the overlay takes the focus: a date being typed is lost. 10.8.5 opened it only on focus.
  {
    name: "do not open the calendar on a click",
    components: ["calendar"],
    pattern: /onClick: onInputClick,/g,
    replace: "",
  },

  // PrimeReact 10.9.9 moves a typed date into the years of yearRange before passing it to onChange:
  // another year is selected than the one typed. 10.8.5 passed the typed date and limited the date
  // shown in the overlay, which updateViewDate still does. As in 10.8.5, the field also shows the
  // limited year after blur, while the value keeps the typed one.
  {
    name: "pass the typed date to onChange as is",
    components: ["calendar"],
    pattern: /validateDate\(value\);(?=\s+updateModel\(event, value\);)/g,
    replace: "",
  },

  // PrimeReact 10.9.9 handles the keys pressed in the search field of the list by the option that
  // had the focus before the search: Enter adds null to the value, Shift with the arrows, Home or
  // End replaces the selected options. 10.8.5 did not handle the keys there.
  {
    name: "do not change the selection from the search field",
    components: ["multiselect"],
    pattern: /onKeyDown: props\.onFilterKeyDown,/g,
    replace: "",
  },

  // PrimeReact 10.9.9 does not show a new value while the field is empty or shows the empty mask:
  // a number pasted by the parent is lost. 10.8.5 passed `value` to the field itself.
  {
    name: "show a new value in an empty field",
    components: ["inputmask"],
    pattern: /(?<=var isValueUpdated = React\.useCallback\(function \(\) \{\s+)return /g,
    replace: match => (
      `var isEmptyField = ['', defaultBuffer.current].includes(elementRef.current.value);
      if (props.value && isEmptyField) return true;
      ${match}`
    ),
  },

  // PrimeReact 10.9.9 empties the field for an empty value but keeps the typed characters: they
  // come back with the next typed one. 10.8.5 forgot them.
  {
    name: "forget the typed characters when the value is empty",
    components: ["inputmask"],
    pattern: new RegExp(
      /(?<=if \(ObjectUtils\.isEmpty\(props\.value\)\) \{\s+)/.source +
      /elementRef\.current\.value = '';/.source,
      "g",
    ),
    replace: match => `${match}\n        clearBuffer(0, len.current);`,
  },

  // PrimeReact 10.9.9 replaces the whole number with a pasted fraction. Replace only the selected
  // part, as for a pasted integer, and ignore the text if the result is not a number. Check the
  // pasted number itself: isFloat rounds it first, so with maxFractionDigits={0} "1.5" gave 0.
  // A minus alone goes here too where it is allowed: the code for integers turns it into 0.
  // Then put the cursor after the pasted text. 10.9.9 leaves it after the zeros added by
  // minFractionDigits, where the next typed digit is ignored.
  {
    name: "paste a fraction into the selected part of the number",
    components: ["inputnumber"],
    pattern: new RegExp(
      /if \(isFloat\(filteredData\)\) \{/.source +
      /(\s+var _formattedValue2 = [^}]+updateModel\(event, filteredData\);)/.source,
      "g",
    ),
    replace: (match, update) => (
      `if (filteredData === '-' ? allowMinusSign() : filteredData % 1 !== 0) {
          var field = inputRef.current;
          var fieldEnd = field.selectionEnd === null ? field.value.length : field.selectionEnd;
          var textToCursor = field.value.slice(0, field.selectionStart) + data.trim();
          filteredData = parseValue(textToCursor + field.value.slice(fieldEnd));
          if (filteredData == null) return;${update}
          if (field.value === _formattedValue2 && field.selectionStart !== null) {
            var numberToCursor = parseValue(textToCursor);
            var cursor = 1;
            while (
              cursor < field.value.length &&
              parseValue(field.value.slice(0, cursor)) !== numberToCursor
            ) cursor++;
            field.setSelectionRange(cursor, cursor);
          }`
    ),
  },

  // PrimeReact 10.8.5 dropped the search text once the options became empty. 10.9.9 keeps it, so
  // a reloaded list opens with the previous search.
  {
    name: "drop the search text when the options are empty",
    components: ["dropdown"],
    pattern: /(?<=useUpdateEffect\(function \(\) \{\s+)updateInputField\(\);/g,
    replace: match => (
      `if (filterState && (!props.options || props.options.length === 0)) { setFilterState(''); }
      ${match}`
    ),
  },

  // PrimeReact 10.9.9 closes the list on Enter without selecting an option whose value is null,
  // for example "All" in a filter. 10.8.5 selected it, as a click does. After a search the focus
  // may point to a disabled option, a group header or nothing: these are not selected.
  {
    name: "select an option with a null value on Enter",
    components: ["dropdown"],
    pattern: /if \(optionValue == null \|\| optionValue == undefined\) \{/g,
    replace: "if (!isValidOption(focusedOption)) {",
  },

  // PrimeReact 10.9.9 shows the empty message of a table that is still loading. 10.8.5 left the
  // table body empty until the loading was over.
  {
    name: "do not show the empty message while the table is loading",
    components: ["datatable"],
    pattern: /var createEmptyContent = function createEmptyContent\(\) \{/g,
    replace: match => `${match}\n    if (props.loading) return null;`,
  },
  {
    name: "do not show the empty message while the tree table is loading",
    components: ["treetable"],
    pattern: /var createEmptyMessage = function createEmptyMessage\(\) \{/g,
    replace: match => `${match}\n    if (props.loading) return null;`,
  },

  // PrimeReact 10.9.9 opens the nodes found by the search through onToggle, again after every new
  // `value`: a parent that builds `value` on render and stores `expandedKeys` re-renders
  // endlessly, and the nodes stay open once the search is cleared. 10.8.5 marked its own copies
  // of the nodes as expanded and did not call onToggle.
  {
    name: "mark the found nodes as expanded",
    components: ["tree"],
    pattern: /currentFilterExpandedKeys\.current\[node\.key\] = true;/g,
    replace: "node.expanded = true;",
  },
  {
    name: "show the found nodes as expanded",
    components: ["tree"],
    pattern: /!isFiltering && props\.node\.expanded/g,
    replace: "props.node.expanded",
  },
  {
    name: "do not call onToggle for the search",
    components: ["tree"],
    pattern: /onToggle\(\{\s+originalEvent: null,[^}]+\}\);/g,
    replace: "",
  },

  // PrimeReact 10.9.9 also searches when `value` is null and throws
  {
    name: "do not search in a tree without a value",
    components: ["tree"],
    pattern: /if \(!filterChanged\.current\) return;/g,
    replace: "if (!filterChanged.current || !props.value) return;",
  },

  // PrimeReact 10.9.9 passes only the found nodes to onDragDrop, so saving them loses the rest of
  // the tree. 10.8.5 passed the whole tree, but could move a wrong node: the dragged node is looked
  // up by its position among the found ones.
  {
    name: "do not drag nodes during the search",
    components: ["tree"],
    pattern: /draggable: props\.dragdropScope && [^,]+ && !props\.disabled(?=,)/g,
    replace: match => `${match} && !props.isFiltering`,
  },
]

const getComponent = id => id.match(/primereact\/(\w+)\/\1\.esm\.js$/)?.[1]

export const primereactOverrides = () => {
  const missing = new Set(overrides.flatMap(({ components }) => components))

  return {
    name: "primereact-overrides",

    transform: (code, id) => {
      const component = getComponent(id)
      const componentOverrides = overrides.filter(item => item.components.includes(component))

      if (componentOverrides.length === 0) return null

      missing.delete(component)

      const result = componentOverrides.reduce((current, { name, pattern, replace }) => {
        if (current.match(pattern)?.length !== 1) {
          throw new Error(`PrimeReact ${component} has changed, check the override "${name}"`)
        }

        return current.replace(pattern, replace)
      }, code)

      return { code: result, map: null }
    },

    buildEnd: error => {
      if (!error && missing.size > 0) {
        throw new Error(`PrimeReact overrides are not applied to: ${[...missing].join(", ")}`)
      }
    },
  }
}
