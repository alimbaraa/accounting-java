// JSON.parse would turn the money value 150.50 into a JavaScript float.
// To keep money exact, every decimal number is turned into a string BEFORE parsing:
//   {"total":150.50}  ->  {"total":"150.50"}
// The regex matches whole JSON strings first, so digits inside text are never touched.
// Integers (ids, and money sent as 0) stay numbers; lib/money.ts accepts both.
const TOKEN = /"(?:[^"\\]|\\.)*"|-?\d+\.\d+(?:[eE][+-]?\d+)?/g

export function parseJsonExact(text: string): unknown {
  return JSON.parse(text.replace(TOKEN, (token) => (token.startsWith('"') ? token : `"${token}"`)))
}
