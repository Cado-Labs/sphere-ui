import scss from "rollup-plugin-scss"
import babel from "@rollup/plugin-babel"
import commonjs from "@rollup/plugin-commonjs"
import json from "@rollup/plugin-json"
import { nodeResolve } from "@rollup/plugin-node-resolve"
import copy from "rollup-plugin-copy"

const components = ["EmojiPicker"]
const themes = [
  "blue",
  "green",
  "indigo",
  "pink",
  "amber",
  "cyan",
]

// PrimeReact 10.9.9 forgets a click inside OverlayPanel, ConfirmPopup and the DataTable filter
// menu only on the next click outside, so that click does not close the overlay. 10.8.5 forgot it
// right after the click. PrimeReact is bundled, so restore that here; fail on another version.
const CLICKED_FLAGS = {
  overlaypanel: "isPanelClicked",
  confirmpopup: "isPanelClicked",
  datatable: "selfClick",
}

const forgetClickInsideOverlay = () => ({
  name: "forget-click-inside-overlay",
  transform: (code, id) => {
    const name = id.match(/primereact\/(\w+)\/\1\.esm\.js$/)?.[1]
    const flag = CLICKED_FLAGS[name]

    if (!flag) return null

    const pattern = new RegExp(
      `if \\(valid\\) \\{\\s+if \\(type === 'outside'\\) \\{(?=[^}]+!${flag}\\.current)`,
      "g",
    )

    if (code.match(pattern)?.length !== 1) {
      throw new Error(`PrimeReact ${name} has changed, check forgetClickInsideOverlay`)
    }

    return {
      code: code.replace(pattern, match => (
        `if (!valid && type === 'outside') { ${flag}.current = false; }\n${match}`
      )),
      map: null,
    }
  },
})

// PrimeReact 10.9.9 returns the focus to the Calendar field after Escape and skips the focus event
// this causes. A field that already has the focus gets no such event, so the next real focus is
// skipped instead: the overlay does not open and onFocus is not called.
const skipOnlyOwnCalendarFocus = () => ({
  name: "skip-only-own-calendar-focus",
  transform: (code, id) => {
    if (!/primereact\/calendar\/calendar\.esm\.js$/.test(id)) return null

    const pattern = /ignoreFocusFunctionality\.current = true;/g

    if (code.match(pattern)?.length !== 1) {
      throw new Error("PrimeReact calendar has changed, check skipOnlyOwnCalendarFocus")
    }

    return {
      code: code.replace(
        pattern,
        "ignoreFocusFunctionality.current = document.activeElement !== inputRef.current;",
      ),
      map: null,
    }
  },
})

const mode = ["dark", "light"]

const createConfig = (input, output) => ({
  input,
  output: {
    file: output,
    format: "es",
    inlineDynamicImports: true,
  },
  external: ["primereact", "primeicons"],
  plugins: [
    nodeResolve({
      extensions: [".js"],
    }),
    forgetClickInsideOverlay(),
    skipOnlyOwnCalendarFocus(),
    json(),
    babel({ babelHelpers: "runtime", plugins: ["@babel/plugin-transform-runtime"] }),
    commonjs(),
    scss(),
    copy({
      targets: themes.flatMap(theme =>
        mode.map(type => ({
          src: `node_modules/primereact/resources/themes/lara-${type}-${theme}/*`,
          dest: `dist/themes/${type}/${theme}`,
        })),
      ),
    }),
  ],
})

const config = [
  ...components.map(name => createConfig(`src/components/${name}/index.js`, `dist/${name}.js`)),
  createConfig("src/index.js", "dist/index.js"),
]

export default config
