import { describe, test, expect } from "vitest";
import { luhnCheck, ibanMod97, ssnValidate, niValidate } from "../../src/detection/validators.js";

describe("luhnCheck", () => {
  test("valid Visa test number passes", () => {
    expect(luhnCheck("4111111111111111")).toBe(true);
  });
  test("invalid number fails", () => {
    expect(luhnCheck("4111111111111112")).toBe(false);
  });
  test("valid Mastercard passes", () => {
    expect(luhnCheck("5500005555555559")).toBe(true);
  });
  test("handles spaces in card number", () => {
    expect(luhnCheck("4111 1111 1111 1111")).toBe(true);
  });
});

describe("ibanMod97", () => {
  test("valid UK IBAN passes", () => {
    expect(ibanMod97("GB29NWBK60161331926819")).toBe(true);
  });
  test("valid German IBAN passes", () => {
    expect(ibanMod97("DE89370400440532013000")).toBe(true);
  });
  test("invalid IBAN fails", () => {
    expect(ibanMod97("GB00NWBK60161331926819")).toBe(false);
  });
  test("too short string fails", () => {
    expect(ibanMod97("GB")).toBe(false);
  });
});

describe("ssnValidate", () => {
  test("valid SSN passes", () => {
    expect(ssnValidate("123-45-6789")).toBe(true);
  });
  test("000 prefix fails", () => {
    expect(ssnValidate("000-45-6789")).toBe(false);
  });
  test("666 prefix fails", () => {
    expect(ssnValidate("666-45-6789")).toBe(false);
  });
  test("900+ prefix fails", () => {
    expect(ssnValidate("900-45-6789")).toBe(false);
  });
  test("00 group fails", () => {
    expect(ssnValidate("123-00-6789")).toBe(false);
  });
  test("0000 serial fails", () => {
    expect(ssnValidate("123-45-0000")).toBe(false);
  });
});

describe("niValidate", () => {
  test("valid NI number passes", () => {
    expect(niValidate("AB123456C")).toBe(true);
  });
  test("NI with spaces passes", () => {
    expect(niValidate("AB 12 34 56 C")).toBe(true);
  });
  test("BG prefix fails", () => {
    expect(niValidate("BG123456A")).toBe(false);
  });
  test("invalid suffix fails", () => {
    expect(niValidate("AB123456E")).toBe(false);
  });
  test("too short fails", () => {
    expect(niValidate("AB123")).toBe(false);
  });
});
