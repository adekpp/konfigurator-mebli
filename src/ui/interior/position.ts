/** Działania dla pola wymiaru. Tokenizacja odrzuca m.in. kod i zapis wykładniczy. */
export function parsePosition(text: string): number | undefined {
  if (text.length > 128) return;
  const tokens = text.match(/\d+(?:[.,]\d+)?|[()+*/-]|[^\s]/g) ?? [];
  let index = 0;
  function atom(): number {
    const token = tokens[index++];
    if (token === '-') return -atom();
    if (token === '+') return atom();
    if (token === '(') {
      const value = sum();
      return tokens[index++] === ')' ? value : Number.NaN;
    }
    return token && /^\d/.test(token) ? Number(token.replace(',', '.')) : Number.NaN;
  }
  function product() {
    let value = atom();
    while (tokens[index] === '*' || tokens[index] === '/') {
      const operator = tokens[index++];
      const operand = atom();
      value = operator === '*' ? value * operand : value / operand;
    }
    return value;
  }
  function sum() {
    let value = product();
    while (tokens[index] === '+' || tokens[index] === '-') {
      const operator = tokens[index++];
      const operand = product();
      value = operator === '+' ? value + operand : value - operand;
    }
    return value;
  }
  const result = sum();
  return index === tokens.length && Number.isFinite(result) ? result : undefined;
}
