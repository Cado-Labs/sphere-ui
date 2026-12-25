import {
  isSameText,
  isSameValue,
  parseDate,
  parseDateTime,
  parseTime,
} from "./parsing"

// primereact/api needs react, which is a peer dependency and is not installed for Jest
jest.mock("primereact/api", () => {
  const en = {
    dateFormat: "mm/dd/yy",
    dayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    dayNamesShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    monthNames: [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ],
    monthNamesShort: [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ],
  }

  return {
    localeOption: key => en[key],
    localeOptions: () => en,
  }
})

const date = (year, month, day, hours = 0, minutes = 0, seconds = 0) => (
  new Date(year, month - 1, day, hours, minutes, seconds)
)

describe("parseDate", () => {
  it("parses numeric formats", () => {
    expect(parseDate("24.05.2024", "dd.mm.yy")).toEqual(date(2024, 5, 24))
    expect(parseDate("2024-05-24", "yy-mm-dd")).toEqual(date(2024, 5, 24))
  })

  it("parses localized month names", () => {
    expect(parseDate("24 May 2024", "dd M yy")).toEqual(date(2024, 5, 24))
    expect(parseDate("24 June 2024", "dd MM yy")).toEqual(date(2024, 6, 24))
  })

  it("applies the two-digit year cutoff", () => {
    const cutoff = new Date().getFullYear() % 100 + 10
    const century = new Date().getFullYear() - new Date().getFullYear() % 100

    expect(parseDate(`24.05.${cutoff}`, "dd.mm.y").getFullYear()).toBe(century + cutoff)
    expect(parseDate(`24.05.${cutoff + 1}`, "dd.mm.y").getFullYear()).toBe(century + cutoff - 99)
  })

  it("rejects incomplete and impossible dates", () => {
    expect(() => parseDate("24.05.20", "dd.mm.yy")).toThrow()
    expect(() => parseDate("31.02.2024", "dd.mm.yy")).toThrow()
    expect(() => parseDate("24.05.2024x", "dd.mm.yy")).toThrow()
  })
})

describe("parseTime", () => {
  it("requires the whole time", () => {
    expect(parseTime("12:34", undefined, {})).toEqual({
      hour: 12, minute: 34, second: null, millisecond: null,
    })
    expect(() => parseTime("112:34", undefined, {})).toThrow()
    expect(() => parseTime("12:3", undefined, {})).toThrow()
    expect(() => parseTime("12:34", undefined, { showSeconds: true })).toThrow()
  })
})

describe("parseDateTime", () => {
  const props = { dateFormat: "dd.mm.yy", showTime: true, showSeconds: true, hourFormat: "24" }

  it("parses date and time", () => {
    expect(parseDateTime("24.05.2024 12:30:15", props)).toEqual(date(2024, 5, 24, 12, 30, 15))
  })

  it("rejects an incomplete time instead of returning midnight", () => {
    expect(() => parseDateTime("24.05.2024 12:3", props)).toThrow()
    expect(() => parseDateTime("24.05.2024", props)).toThrow()
  })

  it("rejects a time-only text with extra digits", () => {
    expect(() => parseDateTime("112:34", { timeOnly: true, hourFormat: "24" })).toThrow()
    expect(parseDateTime("12:34", { timeOnly: true, hourFormat: "24" }).getMinutes()).toBe(34)
  })

  it("uses a custom parser", () => {
    const custom = new Date(2000, 0, 1)

    expect(parseDateTime("anything", { parseDateTime: () => custom })).toBe(custom)
  })
})

describe("isSameValue", () => {
  it("compares dates and ranges by content", () => {
    expect(isSameValue(date(2024, 3, 1), date(2024, 3, 1))).toBe(true)
    expect(isSameValue([date(2024, 3, 1), null], [date(2024, 3, 1), null])).toBe(true)
    expect(isSameValue([null, null], [null, null])).toBe(true)
    expect(isSameValue(null, undefined)).toBe(true)
  })

  it("detects a real change", () => {
    expect(isSameValue([date(2024, 3, 1), null], [date(2024, 3, 2), null])).toBe(false)
    expect(isSameValue([null, null], null)).toBe(false)
    expect(isSameValue("01.03.20", "01.03.2")).toBe(false)
    expect(isSameValue(date(2024, 3, 1), new Date(NaN))).toBe(false)
  })
})

describe("isSameText", () => {
  const morning = date(2024, 3, 1, 10, 30, 15)
  const evening = date(2024, 3, 1, 20, 30, 15)

  it("ignores the time when the field does not show it", () => {
    expect(isSameText(morning, evening)).toBe(true)
    expect(isSameText([morning, null], [evening, null])).toBe(true)
    expect(isSameText(morning, evening, { showTime: true })).toBe(false)
    expect(isSameText(morning, evening, { timeOnly: true })).toBe(false)
    expect(isSameText(morning, date(2024, 3, 2, 10, 30, 15))).toBe(false)
  })

  it("compares the time as precisely as the field shows it", () => {
    const nextSecond = date(2024, 3, 1, 10, 30, 16)
    const nextMillisecond = new Date(morning.getTime() + 1)

    expect(isSameText(morning, nextSecond, { showTime: true })).toBe(true)
    expect(isSameText(morning, nextSecond, { showTime: true, showSeconds: true })).toBe(false)
    expect(isSameText(morning, nextMillisecond, { showTime: true, showSeconds: true })).toBe(true)
    expect(isSameText(morning, nextMillisecond, {
      showTime: true, showSeconds: true, showMillisec: true,
    })).toBe(false)
  })

  it("uses formatDateTime", () => {
    const formatDateTime = value => value.getFullYear()

    expect(isSameText(morning, date(2024, 8, 9), { formatDateTime })).toBe(true)
    expect(isSameText(morning, date(2025, 3, 1), { formatDateTime })).toBe(false)
    expect(isSameText(morning, new Date(NaN), { formatDateTime })).toBe(false)
  })
})
