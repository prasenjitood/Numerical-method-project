(function attachExpressionParser(global) {
  'use strict';

  /**
   * Converts user-friendly mathematical notation into a consistent format.
   *
   * Examples:
   *   2x2  -> 2x^2
   *   x³   -> x^3
   *   π    -> pi
   */
  function normalizeExpression(rawExpression) {
    if (!rawExpression || !rawExpression.trim()) {
      throw new Error('Enter a mathematical function first.');
    }

    const superscriptDigits = {
      '⁰': '0',
      '¹': '1',
      '²': '2',
      '³': '3',
      '⁴': '4',
      '⁵': '5',
      '⁶': '6',
      '⁷': '7',
      '⁸': '8',
      '⁹': '9'
    };

    let expression = rawExpression
      .trim()
      .toLowerCase()
      .replace(/[−–—]/g, '-')
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/\*\*/g, '^')
      .replace(/π/g, 'pi')
      .replace(/√/g, 'sqrt')
      .replace(/\s+/g, '');

    expression = expression.replace(
      /[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,
      (match) => `^${[...match].map((digit) => superscriptDigits[digit]).join('')}`
    );

    // Project-specific shorthand: x2 means x^2, x3 means x^3, and so on.
    expression = expression.replace(/x(\d+)/g, 'x^$1');

    return expression;
  }

  /**
   * Converts a normalized expression into parser tokens.
   */
  function tokenize(rawExpression) {
    const expression = normalizeExpression(rawExpression);
    const tokens = [];
    let index = 0;

    while (index < expression.length) {
      const character = expression[index];

      if (/[0-9.]/.test(character)) {
        const remainingExpression = expression.slice(index);
        const numberMatch = remainingExpression.match(
          /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i
        );

        if (!numberMatch) {
          throw new Error('Invalid number in the function.');
        }

        const numberText = numberMatch[0];
        const numberValue = Number(numberText);

        if (!Number.isFinite(numberValue)) {
          throw new Error('Invalid number in the function.');
        }

        tokens.push({ type: 'number', value: numberValue });
        index += numberText.length;
        continue;
      }

      if (/[a-z]/.test(character)) {
        let end = index + 1;

        while (end < expression.length && /[a-z]/.test(expression[end])) {
          end += 1;
        }

        tokens.push({
          type: 'id',
          value: expression.slice(index, end)
        });

        index = end;
        continue;
      }

      if ('+-*/^(),'.includes(character)) {
        tokens.push({ type: character, value: character });
        index += 1;
        continue;
      }

      throw new Error(`Unsupported character: ${character}`);
    }

    return insertImplicitMultiplication(tokens);
  }

  /**
   * Adds multiplication signs that users commonly omit.
   *
   * Examples:
   *   2x      -> 2 * x
   *   3(x+1)  -> 3 * (x+1)
   *   x sin(x)-> x * sin(x)
   */
  function insertImplicitMultiplication(tokens) {
    const supportedFunctions = new Set([
      'sin',
      'cos',
      'tan',
      'asin',
      'acos',
      'atan',
      'sqrt',
      'log',
      'ln',
      'exp',
      'abs'
    ]);

    const output = [];

    for (let index = 0; index < tokens.length; index += 1) {
      const current = tokens[index];
      const next = tokens[index + 1];

      output.push(current);

      if (!next) {
        continue;
      }

      const currentCanEndValue =
        current.type === 'number' ||
        current.type === ')' ||
        (current.type === 'id' && !supportedFunctions.has(current.value));

      const nextCanStartValue =
        next.type === 'number' ||
        next.type === '(' ||
        next.type === 'id';

      const isFunctionCall =
        current.type === 'id' &&
        supportedFunctions.has(current.value) &&
        next.type === '(';

      if (currentCanEndValue && nextCanStartValue && !isFunctionCall) {
        output.push({ type: '*', value: '*' });
      }
    }

    return output;
  }

  /**
   * Compiles the user's expression into a safe JavaScript function f(x).
   * The parser does not use eval(), which prevents arbitrary JavaScript input.
   */
  function compileExpression(rawExpression) {
    const tokens = tokenize(rawExpression);
    let position = 0;

    const peek = () => tokens[position];

    const take = (expectedType) => {
      const token = peek();

      if (!token || token.type !== expectedType) {
        throw new Error(`Expected "${expectedType}" in the function.`);
      }

      position += 1;
      return token;
    };

    function parseExpression() {
      let leftFunction = parseTerm();

      while (peek() && ['+', '-'].includes(peek().type)) {
        const operator = tokens[position].type;
        position += 1;

        const rightFunction = parseTerm();
        const previousLeft = leftFunction;

        leftFunction = (x) => {
          if (operator === '+') {
            return previousLeft(x) + rightFunction(x);
          }

          return previousLeft(x) - rightFunction(x);
        };
      }

      return leftFunction;
    }

    function parseTerm() {
      let leftFunction = parseUnary();

      while (peek() && ['*', '/'].includes(peek().type)) {
        const operator = tokens[position].type;
        position += 1;

        const rightFunction = parseUnary();
        const previousLeft = leftFunction;

        leftFunction = (x) => {
          if (operator === '*') {
            return previousLeft(x) * rightFunction(x);
          }

          return previousLeft(x) / rightFunction(x);
        };
      }

      return leftFunction;
    }

    function parseUnary() {
      if (peek() && ['+', '-'].includes(peek().type)) {
        const operator = tokens[position].type;
        position += 1;

        const valueFunction = parseUnary();

        if (operator === '-') {
          return (x) => -valueFunction(x);
        }

        return valueFunction;
      }

      return parsePower();
    }

    function parsePower() {
      let baseFunction = parsePrimary();

      if (peek() && peek().type === '^') {
        position += 1;

        const exponentFunction = parseUnary();
        const previousBase = baseFunction;

        baseFunction = (x) => Math.pow(previousBase(x), exponentFunction(x));
      }

      return baseFunction;
    }

    function parsePrimary() {
      const token = peek();

      if (!token) {
        throw new Error('The function is incomplete.');
      }

      if (token.type === 'number') {
        position += 1;
        return () => token.value;
      }

      if (token.type === '(') {
        position += 1;
        const valueFunction = parseExpression();
        take(')');
        return valueFunction;
      }

      if (token.type === 'id') {
        position += 1;
        return parseIdentifier(token.value);
      }

      throw new Error('Unexpected token in the function.');
    }

    function parseIdentifier(name) {
      if (name === 'x') {
        return (x) => x;
      }

      if (name === 'pi') {
        return () => Math.PI;
      }

      if (name === 'e') {
        return () => Math.E;
      }

      const functions = {
        sin: Math.sin,
        cos: Math.cos,
        tan: Math.tan,
        asin: Math.asin,
        acos: Math.acos,
        atan: Math.atan,
        sqrt: Math.sqrt,
        log: Math.log,
        ln: Math.log,
        exp: Math.exp,
        abs: Math.abs
      };

      if (!functions[name]) {
        throw new Error(`Unknown function or constant: ${name}`);
      }

      take('(');
      const argumentFunction = parseExpression();
      take(')');

      return (x) => functions[name](argumentFunction(x));
    }

    const compiledFunction = parseExpression();

    if (position !== tokens.length) {
      throw new Error('Could not understand the full function.');
    }

    return (x) => {
      const result = compiledFunction(x);

      if (!Number.isFinite(result)) {
        throw new Error(
          `The function is undefined or non-finite near x = ${x.toFixed(6)}.`
        );
      }

      return result;
    };
  }

  /**
   * Produces a cleaner mathematical preview for the user interface.
   */
  function displayExpression(rawExpression) {
    try {
      return normalizeExpression(rawExpression)
        .replace(/\*/g, ' · ')
        .replace(/\^2/g, '²')
        .replace(/\^3/g, '³')
        .replace(/\^4/g, '⁴')
        .replace(/pi/g, 'π');
    } catch (error) {
      return 'Waiting for a valid expression';
    }
  }

  /**
   * Parses limits such as 2, pi, pi/2, or sqrt(2).
   */
  function parseNumber(rawValue, label) {
    const normalizedValue = normalizeExpression(rawValue);

    if (/(^|[^a-z])x([^a-z]|$)/.test(normalizedValue)) {
      throw new Error(`The ${label} must be a constant value.`);
    }

    const constantFunction = compileExpression(normalizedValue);
    const value = constantFunction(0);

    if (!Number.isFinite(value)) {
      throw new Error(`Invalid ${label}.`);
    }

    return value;
  }

  global.ExpressionParser = Object.freeze({
    normalizeExpression,
    compileExpression,
    displayExpression,
    parseNumber
  });
}(window));
