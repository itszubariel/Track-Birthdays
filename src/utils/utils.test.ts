import { describe, expect, it } from "vitest";
import {
  buildStoredDate,
  generateICS,
  parseBdayToStored,
  parseStoredDate,
  parseVCard,
  yearlessStored,
} from "./utils";

describe("buildStoredDate", () => {
  it("accepts a normal date with a year", () => {
    expect(buildStoredDate(5, 3, "1990")).toEqual({ date: "1990-03-05" });
  });

  it("stores year-less dates with the 0001 marker", () => {
    expect(buildStoredDate(5, 3, "")).toEqual({ date: "0001-03-05" });
  });

  it("stores a year-less Feb 29 with a leap marker year", () => {
    expect(buildStoredDate(29, 2, "")).toEqual({ date: "0004-02-29" });
  });

  it("rejects days that do not exist", () => {
    expect(buildStoredDate(31, 2, "")).toEqual({ error: "date" });
    expect(buildStoredDate(31, 4, "1990")).toEqual({ error: "date" });
    expect(buildStoredDate(0, 4, "")).toEqual({ error: "date" });
    expect(buildStoredDate(1, 13, "")).toEqual({ error: "date" });
  });

  it("only allows Feb 29 in leap years when a year is given", () => {
    expect(buildStoredDate(29, 2, "2000")).toEqual({ date: "2000-02-29" });
    expect(buildStoredDate(29, 2, "2001")).toEqual({ error: "date" });
    expect(buildStoredDate(29, 2, "1900")).toEqual({ error: "date" });
  });

  it("rejects bad or future years", () => {
    expect(buildStoredDate(1, 1, "99")).toEqual({ error: "year" });
    expect(buildStoredDate(1, 1, "0001")).toEqual({ error: "year" });
    expect(buildStoredDate(1, 1, "9999")).toEqual({ error: "year" });
  });
});

describe("parseStoredDate", () => {
  it("treats both year markers as no year", () => {
    expect(parseStoredDate("0001-03-05").year).toBeNull();
    expect(parseStoredDate("0004-02-29").year).toBeNull();
  });

  it("reads real years and zero-based months", () => {
    expect(parseStoredDate("1990-03-05")).toEqual({
      year: 1990,
      month: 2,
      day: 5,
    });
  });
});

describe("parseBdayToStored", () => {
  it("handles the vCard formats", () => {
    expect(parseBdayToStored("1990-03-05")).toBe("1990-03-05");
    expect(parseBdayToStored("19900305")).toBe("1990-03-05");
    expect(parseBdayToStored("--03-05")).toBe("0001-03-05");
    expect(parseBdayToStored("--0305")).toBe("0001-03-05");
    expect(parseBdayToStored("1990-03-05T00:00:00Z")).toBe("1990-03-05");
  });

  it("treats Apple's 1604 placeholder year as no year", () => {
    expect(parseBdayToStored("1604-03-05")).toBe("0001-03-05");
    expect(parseBdayToStored("1604-02-29")).toBe("0004-02-29");
  });

  it("rejects Feb 29 in years that postgres cannot store", () => {
    expect(parseBdayToStored("0001-02-29")).toBeNull();
    expect(parseBdayToStored("0004-02-29")).toBe("0004-02-29");
  });

  it("rejects impossible dates", () => {
    expect(parseBdayToStored("1999-02-30")).toBeNull();
    expect(parseBdayToStored("2020-13-01")).toBeNull();
    expect(parseBdayToStored("nonsense")).toBeNull();
  });
});

describe("parseVCard", () => {
  const card = (lines: string[]) =>
    ["BEGIN:VCARD", ...lines, "END:VCARD"].join("\r\n");

  it("reads names and birthdays", () => {
    const result = parseVCard(card(["FN:Ada Lovelace", "BDAY:1815-12-10"]));
    expect(result).toEqual([{ name: "Ada Lovelace", birthday: "1815-12-10" }]);
  });

  it("reads group-prefixed properties", () => {
    const result = parseVCard(card(["FN:Ada", "item1.BDAY:--12-10"]));
    expect(result[0].birthday).toBe("0001-12-10");
  });

  it("keeps two different people who share a name", () => {
    const text =
      card(["FN:Sam", "BDAY:1990-01-01"]) + "\n" + card(["FN:Sam", "BDAY:1992-02-02"]);
    expect(parseVCard(text)).toHaveLength(2);
  });

  it("keeps the line after a base64 photo", () => {
    const text = card([
      "FN:Ada",
      "PHOTO;ENCODING=b;TYPE=JPEG:QUJDREVGRw==",
      "BDAY:1990-05-05",
    ]);
    expect(parseVCard(text)).toEqual([{ name: "Ada", birthday: "1990-05-05" }]);
  });

  it("joins quoted-printable soft line breaks", () => {
    const text = card([
      "FN;ENCODING=QUOTED-PRINTABLE:Ren=C3=A9=",
      "e Smith",
      "BDAY:1990-05-05",
    ]);
    expect(parseVCard(text)[0].name).toBe("Renée Smith");
  });

  it("drops exact duplicates", () => {
    const text =
      card(["FN:Sam", "BDAY:1990-01-01"]) + "\n" + card(["FN:Sam", "BDAY:1990-01-01"]);
    expect(parseVCard(text)).toHaveLength(1);
  });
});

describe("generateICS", () => {
  const birthday = {
    id: "abc",
    name: "Smith, Jo; Jr",
    date: "0004-02-29",
    type: "birthday",
    groups: null,
  } as never;

  it("adds a UID and escapes text", () => {
    const ics = generateICS([birthday]);
    expect(ics).toContain("UID:abc@trackbirthdays.com");
    expect(ics).toContain("SUMMARY:Smith\\, Jo\\; Jr's Birthday");
  });

  it("uses a leap year for year-less Feb 29", () => {
    expect(generateICS([birthday])).toContain("DTSTART;VALUE=DATE:20000229");
  });
});

describe("yearlessStored", () => {
  it("only uses the leap marker for Feb 29", () => {
    expect(yearlessStored("02", "28")).toBe("0001-02-28");
    expect(yearlessStored("02", "29")).toBe("0004-02-29");
  });
});
