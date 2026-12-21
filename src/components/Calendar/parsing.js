import { localeOption, localeOptions } from "primereact/api"

// Text parsing of PrimeReact 10.8.5 Calendar (parseDateTime, parseDate, parseTime) and the
// view-date limits it applied to a typed date (validateDate), ported to keep the 10.8.5
// results with PrimeReact 10.9.9. `props` are the Calendar props.

const TICKS_TO_1970 = (((1970 - 1) * 365 + Math.floor(1970 / 4) - Math.floor(1970 / 100) +
  Math.floor(1970 / 400)) * 24 * 60 * 60 * 10000000)

const getDaysCountInMonth = (year, month) => 32 - new Date(year, month, 32).getDate()

const daylightSavingAdjust = date => {
  date.setHours(date.getHours() > 12 ? date.getHours() + 2 : 0)

  return date
}

const getDateFormat = props => props.dateFormat || localeOption("dateFormat", props.locale)

// Ported from PrimeReact 10.8.5 Calendar parseDate (jquery-ui datepicker parseDate)
const parseDate = (text, format, props = {}) => {
  if (format == null || text == null) {
    throw new Error("Invalid arguments")
  }

  const value = typeof text === "object" ? text.toString() : `${text}`

  if (value === "") {
    return null
  }

  const cutoff = props.shortYearCutoff ?? "+10"
  const shortYearCutoff = typeof cutoff !== "string"
    ? cutoff
    : new Date().getFullYear() % 100 + parseInt(cutoff, 10)
  const view = props.view || "date"
  let iFormat
  let iValue = 0
  let year = -1
  let month = -1
  let day = -1
  let doy = -1
  let literal = false
  let date

  const lookAhead = match => {
    const matches = iFormat + 1 < format.length && format.charAt(iFormat + 1) === match

    if (matches) {
      iFormat += 1
    }

    return matches
  }

  const getNumber = match => {
    const isDoubled = lookAhead(match)
    const sizes = { "@": 14, "!": 20, y: isDoubled ? 4 : 2, o: 3 }
    const size = sizes[match] || 2
    const minSize = match === "y" ? size : 1
    const digits = new RegExp(`^\\d{${minSize},${size}}`)
    const num = value.substring(iValue).match(digits)

    if (!num) {
      throw new Error(`Missing number at position ${iValue}`)
    }

    iValue += num[0].length

    return parseInt(num[0], 10)
  }

  const getName = (match, shortNames, longNames) => {
    const names = (lookAhead(match) ? longNames : shortNames)
      .map((name, index) => [index, name])
      .sort((a, b) => b[1].length - a[1].length)
    const found = names.find(([, name]) => (
      value.substr(iValue, name.length).toLowerCase() === name.toLowerCase()
    ))

    if (!found) {
      throw new Error(`Unknown name at position ${iValue}`)
    }

    iValue += found[1].length

    return found[0] + 1
  }

  const checkLiteral = () => {
    if (value.charAt(iValue) !== format.charAt(iFormat)) {
      throw new Error(`Unexpected literal at position ${iValue}`)
    }

    iValue += 1
  }

  if (view === "month") {
    day = 1
  }

  if (view === "year") {
    day = 1
    month = 1
  }

  const { dayNamesShort, dayNames, monthNamesShort, monthNames } = localeOptions(props.locale)

  for (iFormat = 0; iFormat < format.length; iFormat += 1) {
    if (literal) {
      if (format.charAt(iFormat) === "'" && !lookAhead("'")) {
        literal = false
      } else {
        checkLiteral()
      }
    } else {
      switch (format.charAt(iFormat)) {
        case "d":
          day = getNumber("d")
          break
        case "D":
          getName("D", dayNamesShort, dayNames)
          break
        case "o":
          doy = getNumber("o")
          break
        case "m":
          month = getNumber("m")
          break
        case "M":
          month = getName("M", monthNamesShort, monthNames)
          break
        case "y":
          year = getNumber("y")
          break
        case "@":
          date = new Date(getNumber("@"))
          year = date.getFullYear()
          month = date.getMonth() + 1
          day = date.getDate()
          break
        case "!":
          date = new Date((getNumber("!") - TICKS_TO_1970) / 10000)
          year = date.getFullYear()
          month = date.getMonth() + 1
          day = date.getDate()
          break
        case "'":
          if (lookAhead("'")) {
            checkLiteral()
          } else {
            literal = true
          }
          break
        default:
          checkLiteral()
      }
    }
  }

  if (iValue < value.length) {
    const extra = value.substr(iValue)

    if (!/^\s+/.test(extra)) {
      throw new Error(`Extra/unparsed characters found in date: ${extra}`)
    }
  }

  if (year === -1) {
    year = new Date().getFullYear()
  } else if (year < 100) {
    const currentYear = new Date().getFullYear()

    year += currentYear - currentYear % 100 + (year <= shortYearCutoff ? 0 : -100)
  }

  if (doy > -1) {
    month = 1
    day = doy

    for (let dim = getDaysCountInMonth(year, month - 1); day > dim;
      dim = getDaysCountInMonth(year, month - 1)) {
      month += 1
      day -= dim
    }
  }

  date = daylightSavingAdjust(new Date(year, month - 1, day))

  if (date.getFullYear() !== year || date.getMonth() + 1 !== month || date.getDate() !== day) {
    throw new Error("Invalid date")
  }

  return date
}

// Ported from PrimeReact 10.8.5 Calendar parseTime: the whole token must be the time
const parseTime = (text, ampm, props = {}) => {
  const hourFormat = props.hourFormat || "24"
  const tokens = (props.showMillisec ? text.replace(".", ":") : text).split(":")
  const validTokenLength = (props.showSeconds ? 3 : 2) + (props.showMillisec ? 1 : 0)

  if (
    tokens.length !== validTokenLength || tokens[0].length !== 2 || tokens[1].length !== 2 ||
    (props.showSeconds && tokens[2].length !== 2) ||
    (props.showMillisec && tokens[3].length !== 3)
  ) {
    throw new Error("Invalid time")
  }

  let hour = parseInt(tokens[0], 10)
  const minute = parseInt(tokens[1], 10)
  const second = props.showSeconds ? parseInt(tokens[2], 10) : null
  const millisecond = props.showMillisec ? parseInt(tokens[3], 10) : null

  if (
    isNaN(hour) || isNaN(minute) || hour > 23 || minute > 59 ||
    (hourFormat === "12" && hour > 12) ||
    (props.showSeconds && (isNaN(second) || second > 59)) ||
    (props.showMillisec && (isNaN(second) || second > 1000))
  ) {
    throw new Error("Invalid time")
  }

  if (hourFormat === "12") {
    if (hour !== 12 && ampm === "PM") {
      hour += 12
    }

    if (hour === 12 && ampm === "AM") {
      hour -= 12
    }
  }

  return { hour, minute, second, millisecond }
}

const populateTime = (date, text, ampm, props) => {
  if ((props.hourFormat || "24") === "12" && ampm !== "PM" && ampm !== "AM") {
    throw new Error("Invalid Time")
  }

  const time = parseTime(text, ampm, props)

  date.setHours(time.hour)
  date.setMinutes(time.minute)
  date.setSeconds(time.second)
  date.setMilliseconds(time.millisecond)
}

// Ported from PrimeReact 10.8.5 Calendar parseDateTime
const parseDateTime = (text, props = {}) => {
  if (props.parseDateTime) {
    return props.parseDateTime(text)
  }

  const parts = text.split(" ")
  let date

  if (props.timeOnly) {
    date = new Date()
    populateTime(date, parts[0], parts[1], props)
  } else if (props.showTime) {
    date = parseDate(parts[0], getDateFormat(props), props)
    populateTime(date, parts[1], parts[2], props)
  } else {
    date = parseDate(text, getDateFormat(props), props)
  }

  return date
}

const getMonthNavigator = props => props.monthNavigator && (props.view || "date") !== "month"

// PrimeReact Calendar validateDate: moves a typed date into the years of the year navigator
// (yearRange, minDate, maxDate) and, in the year of minDate or maxDate, into its months.
// Mutates and returns the date.
const normalizeDate = (date, props) => {
  const { minDate, maxDate } = props

  if (props.yearNavigator) {
    const [minRangeYear, maxRangeYear] = props.yearRange
      ? props.yearRange.split(":").map(year => parseInt(year, 10))
      : [null, null]
    let year = date.getFullYear()
    let minYear = minDate?.getFullYear() || minRangeYear
    let maxYear = maxDate?.getFullYear() || maxRangeYear

    if (minRangeYear !== null) {
      minYear = minDate ? Math.max(minDate.getFullYear(), minRangeYear) : minRangeYear
    }

    if (maxRangeYear !== null) {
      maxYear = maxDate ? Math.min(maxDate.getFullYear(), maxRangeYear) : maxRangeYear
    }

    if (minYear && minYear > year) {
      year = minYear
    }

    if (maxYear && maxYear < year) {
      year = maxYear
    }

    date.setFullYear(year)
  }

  if (getMonthNavigator(props)) {
    const month = date.getMonth()

    if (minDate && minDate.getFullYear() === date.getFullYear()) {
      date.setMonth(Math.max(minDate.getMonth(), month))
    } else if (maxDate && maxDate.getFullYear() === date.getFullYear()) {
      date.setMonth(Math.min(maxDate.getMonth(), month))
    }
  }

  return date
}

const isDate = value => value instanceof Date

// Compares Calendar values by content: dates by time, arrays item by item
const isSameValue = (a, b) => {
  if (a === b) {
    return true
  }

  if (isDate(a) && isDate(b)) {
    return a.getTime() === b.getTime() || (isNaN(a.getTime()) && isNaN(b.getTime()))
  }

  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => isSameValue(item, b[index]))
  }

  return a == null && b == null
}

export {
  getDateFormat,
  parseDate,
  parseTime,
  parseDateTime,
  normalizeDate,
  isSameValue,
}
