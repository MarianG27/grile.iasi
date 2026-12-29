import localFont from 'next/font/local';

// Sora, împărțit pe bucăți: browserul descarcă doar literele de care are nevoie. ș, ț și ă sunt în a doua bucată.
const latin = localFont({
  src: '../../node_modules/@fontsource-variable/sora/files/sora-latin-wght-normal.woff2', weight: '100 800', variable: '--font-latin', display: 'swap',
  declarations: [{ prop: 'unicode-range', value: 'U+0020-007E, U+00A0-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2212, U+2215' }],
});
const latinExt = localFont({
  src: '../../node_modules/@fontsource-variable/sora/files/sora-latin-ext-wght-normal.woff2', weight: '100 800', variable: '--font-latin-ext', display: 'swap', adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0100-0123, U+0126-0130, U+0134-0137, U+0139-013E, U+0141-0148, U+014A-0151, U+0154-017E, U+0218-021B' }],
});
/** Sora nu are litere grecești. Pentru Δ, Ω sau λ se folosește Manrope, care are același desen geometric. */
const greek = localFont({
  src: '../../node_modules/@fontsource-variable/manrope/files/manrope-greek-wght-normal.woff2', weight: '200 800', variable: '--font-greek', display: 'swap', preload: false, adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0384-038A, U+038C, U+038E-03A1, U+03A3-03CE' }],
});

export const fontVariables = `${latin.variable} ${latinExt.variable} ${greek.variable}`;
