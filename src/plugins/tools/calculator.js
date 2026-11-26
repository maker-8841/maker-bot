const commands = [
  {
    name: 'calculator', aliases: ['calc'], category: 'tools', description: 'Evaluate a basic arithmetic expression', usage: '!calculator 12*(3+4)',
    async execute({ args }) {
      const expression = args.join('');
      if (!expression || expression.length > 100 || !/^[\d.+*/()%\-\s]+$/.test(expression)) return 'Usage: !calculator 12*(3+4)';
      try {
        const result = evaluate(expression);
        if (!Number.isFinite(result)) return 'Expression result is not finite.';
        return String(result);
      } catch { return 'Invalid arithmetic expression.'; }
    },
  },
];

// Small recursive-descent parser; deliberately does not use eval or Function.
function evaluate(source) {
  const tokens = source.match(/\d+(?:\.\d+)?|[()+*/%-]/g) ?? [];
  if (tokens.join('') !== source.replace(/\s/g, '')) throw new Error('Invalid token');
  let position = 0;
  function primary() {
    const token = tokens[position++];
    if (token === '(') {
      const value = sum();
      if (tokens[position++] !== ')') throw new Error('Missing close parenthesis');
      return value;
    }
    if (token === '-') return -primary();
    if (token === '+') return primary();
    const value = Number(token);
    if (!Number.isFinite(value)) throw new Error('Expected a number');
    return value;
  }
  function product() {
    let value = primary();
    while (['*', '/', '%'].includes(tokens[position])) {
      const operator = tokens[position++];
      const right = primary();
      value = operator === '*' ? value * right : operator === '/' ? value / right : value % right;
    }
    return value;
  }
  function sum() {
    let value = product();
    while (['+', '-'].includes(tokens[position])) {
      const operator = tokens[position++];
      const right = product();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  }
  const result = sum();
  if (position !== tokens.length) throw new Error('Unexpected token');
  return result;
}
export default { name: 'tools', commands };
