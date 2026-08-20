(function attachNumericalMethods(global) {
  'use strict';

  const METHOD_NAMES = Object.freeze({
    trapezoidal: 'Trapezoidal Rule',
    simpson13: 'Simpson’s 1/3 Rule',
    simpson38: 'Simpson’s 3/8 Rule'
  });

  const MIN_SUBINTERVALS = 2;
  const MAX_SUBINTERVALS = 60;

  /**
   * Checks that the selected function is finite throughout the interval.
   */
  function validateFunctionInterval(functionObject, lowerLimit, upperLimit) {
    if (!(upperLimit > lowerLimit)) {
      throw new Error('Upper limit must be greater than lower limit.');
    }

    const validationSamples = 400;

    for (let index = 0; index <= validationSamples; index += 1) {
      const x = lowerLimit + (
        (upperLimit - lowerLimit) * index / validationSamples
      );

      functionObject(x);
    }
  }

  /**
   * Enforces the mathematical subinterval requirements of each method.
   */
  function adjustSubintervals(rawSubintervals, method) {
    const numericValue = Number(rawSubintervals);

    if (!Number.isFinite(numericValue)) {
      throw new Error('Enter a valid number of subintervals (n).');
    }

    if (!Number.isInteger(numericValue)) {
      throw new Error('The number of subintervals (n) must be a whole number.');
    }

    if (
      numericValue < MIN_SUBINTERVALS ||
      numericValue > MAX_SUBINTERVALS
    ) {
      throw new Error(
        `The number of subintervals (n) must be between ` +
        `${MIN_SUBINTERVALS} and ${MAX_SUBINTERVALS}.`
      );
    }

    let correctedValue = numericValue;

    if (method === 'simpson13' && correctedValue % 2 !== 0) {
      correctedValue += 1;
    }

    if (method === 'simpson38' && correctedValue % 3 !== 0) {
      correctedValue += 3 - correctedValue % 3;
    }

    if (correctedValue > MAX_SUBINTERVALS) {
      throw new Error(
        `The entered n cannot be adjusted for ${METHOD_NAMES[method]} ` +
        `without exceeding the maximum value of ${MAX_SUBINTERVALS}.`
      );
    }

    if (correctedValue === numericValue) {
      return {
        requestedSubintervals: numericValue,
        subintervals: numericValue,
        message: ''
      };
    }

    const requirement = method === 'simpson13'
      ? 'an even n'
      : 'n divisible by 3';

    return {
      requestedSubintervals: numericValue,
      subintervals: correctedValue,
      message:
        `${METHOD_NAMES[method]} needs ${requirement}, so n was adjusted ` +
        `from ${numericValue} to ${correctedValue}.`
    };
  }

  /**
   * Prevents a numerical formula from running with an invalid n value.
   */
  function validateMethodSubintervals(method, subintervals) {
    if (!Number.isInteger(subintervals) || subintervals < 1) {
      throw new Error('The number of subintervals must be a positive integer.');
    }

    if (method === 'simpson13' && subintervals % 2 !== 0) {
      throw new Error('Simpson’s 1/3 Rule requires an even n.');
    }

    if (method === 'simpson38' && subintervals % 3 !== 0) {
      throw new Error('Simpson’s 3/8 Rule requires n divisible by 3.');
    }
  }

  // =====================================================
  // Numerical integration algorithms
  // =====================================================

  /**
   * Composite Trapezoidal Rule.
   *
   * Formula:
   * I ≈ h/2 [f(x0) + 2Σf(xi) + f(xn)]
   */
  function trapezoidalRule(functionObject, lowerLimit, upperLimit, subintervals) {
    const stepSize = (upperLimit - lowerLimit) / subintervals;
    let weightedSum = 0.5 * (
      functionObject(lowerLimit) + functionObject(upperLimit)
    );

    for (let index = 1; index < subintervals; index += 1) {
      const x = lowerLimit + index * stepSize;
      weightedSum += functionObject(x);
    }

    return weightedSum * stepSize;
  }

  /**
   * Composite Simpson's 1/3 Rule.
   * The number of subintervals must be even.
   */
  function simpsonOneThirdRule(
    functionObject,
    lowerLimit,
    upperLimit,
    subintervals
  ) {
    const stepSize = (upperLimit - lowerLimit) / subintervals;
    let weightedSum = functionObject(lowerLimit) + functionObject(upperLimit);

    for (let index = 1; index < subintervals; index += 1) {
      const x = lowerLimit + index * stepSize;
      const weight = index % 2 === 0 ? 2 : 4;
      weightedSum += weight * functionObject(x);
    }

    return weightedSum * stepSize / 3;
  }

  /**
   * Composite Simpson's 3/8 Rule.
   * The number of subintervals must be divisible by 3.
   */
  function simpsonThreeEighthsRule(
    functionObject,
    lowerLimit,
    upperLimit,
    subintervals
  ) {
    const stepSize = (upperLimit - lowerLimit) / subintervals;
    let weightedSum = functionObject(lowerLimit) + functionObject(upperLimit);

    for (let index = 1; index < subintervals; index += 1) {
      const x = lowerLimit + index * stepSize;
      const weight = index % 3 === 0 ? 2 : 3;
      weightedSum += weight * functionObject(x);
    }

    return 3 * stepSize * weightedSum / 8;
  }

  /**
   * Runs the selected method and records its browser execution time.
   */
  function calculate(
    method,
    functionObject,
    lowerLimit,
    upperLimit,
    subintervals
  ) {
    validateMethodSubintervals(method, subintervals);

    const startTime = performance.now();
    let value;

    switch (method) {
      case 'trapezoidal':
        value = trapezoidalRule(
          functionObject,
          lowerLimit,
          upperLimit,
          subintervals
        );
        break;

      case 'simpson13':
        value = simpsonOneThirdRule(
          functionObject,
          lowerLimit,
          upperLimit,
          subintervals
        );
        break;

      case 'simpson38':
        value = simpsonThreeEighthsRule(
          functionObject,
          lowerLimit,
          upperLimit,
          subintervals
        );
        break;

      default:
        throw new Error(`Unsupported numerical method: ${method}`);
    }

    return {
      value,
      executionTime: performance.now() - startTime
    };
  }

  /**
   * Creates a high-resolution Simpson 1/3 result for error comparison.
   * It is a reference approximation, not always an analytical exact value.
   */
  function calculateReference(functionObject, lowerLimit, upperLimit) {
    let referenceSubintervals = Math.max(
      6000,
      Math.ceil(Math.abs(upperLimit - lowerLimit) * 1600)
    );

    if (referenceSubintervals % 2 !== 0) {
      referenceSubintervals += 1;
    }

    return simpsonOneThirdRule(
      functionObject,
      lowerLimit,
      upperLimit,
      referenceSubintervals
    );
  }

  /**
   * Calculates absolute, relative, and percentage error.
   */
  function calculateErrors(approximation, referenceValue) {
    const absoluteError = Math.abs(referenceValue - approximation);

    const relativeError = Math.abs(referenceValue) > 1e-14
      ? absoluteError / Math.abs(referenceValue)
      : null;

    return {
      absoluteError,
      relativeError,
      percentageError: relativeError === null ? null : relativeError * 100
    };
  }

  /**
   * Formats small and large values without filling the UI with unnecessary zeros.
   */
  function formatNumber(value, decimals = 6) {
    if (value === null || !Number.isFinite(value)) {
      return '—';
    }

    const absoluteValue = Math.abs(value);

    if (
      absoluteValue > 0 &&
      (absoluteValue < 1e-5 || absoluteValue >= 1e7)
    ) {
      return value.toExponential(4);
    }

    return value
      .toFixed(decimals)
      .replace(/\.?0+$/, '');
  }

  // =====================================================
  // Geometry used by the SVG animation
  // =====================================================

  /**
   * Evaluates the Lagrange interpolation polynomial through supplied points.
   * Simpson visualizations use this curve to show polynomial approximation.
   */
  function lagrangeInterpolate(xValues, yValues, x) {
    let result = 0;

    for (let i = 0; i < xValues.length; i += 1) {
      let term = yValues[i];

      for (let j = 0; j < xValues.length; j += 1) {
        if (i !== j) {
          term *= (x - xValues[j]) / (xValues[i] - xValues[j]);
        }
      }

      result += term;
    }

    return result;
  }

  /**
   * Builds individual trapezoids or Simpson polynomial groups for animation.
   */
  function buildApproximationGroups(
    method,
    functionObject,
    lowerLimit,
    upperLimit,
    subintervals
  ) {
    const stepSize = (upperLimit - lowerLimit) / subintervals;
    const groupSize = getMethodGroupSize(method);
    const groups = [];

    for (
      let startIndex = 0;
      startIndex < subintervals;
      startIndex += groupSize
    ) {
      const xValues = Array.from(
        { length: groupSize + 1 },
        (_, offset) => lowerLimit + (startIndex + offset) * stepSize
      );

      const yValues = xValues.map(functionObject);
      const curvePoints = [];
      const resolution = Math.max(18, groupSize * 20);

      for (let pointIndex = 0; pointIndex <= resolution; pointIndex += 1) {
        const firstX = xValues[0];
        const lastX = xValues[xValues.length - 1];
        const x = firstX + (lastX - firstX) * pointIndex / resolution;

        const y = method === 'trapezoidal'
          ? yValues[0] + (
            (yValues[1] - yValues[0]) *
            (x - xValues[0]) /
            (xValues[1] - xValues[0])
          )
          : lagrangeInterpolate(xValues, yValues, x);

        curvePoints.push({ x, y });
      }

      groups.push({
        xValues,
        yValues,
        curvePoints
      });
    }

    return groups;
  }

  /**
   * Samples the real function curve for SVG rendering.
   */
  function sampleFunction(
    functionObject,
    lowerLimit,
    upperLimit,
    sampleCount = 330
  ) {
    return Array.from({ length: sampleCount }, (_, index) => {
      const x = lowerLimit + (
        (upperLimit - lowerLimit) * index / (sampleCount - 1)
      );

      return {
        x,
        y: functionObject(x)
      };
    });
  }

  function getMethodGroupSize(method) {
    if (method === 'trapezoidal') {
      return 1;
    }

    if (method === 'simpson13') {
      return 2;
    }

    return 3;
  }

  /**
   * Precomputes the live approximation and live error at every animation step.
   */
  function buildAnimationTimeline({
    method,
    functionObject,
    lowerLimit,
    stepSize,
    groups,
    finalCalculation,
    finalReference
  }) {
    const groupSize = getMethodGroupSize(method);

    return groups.map((group, groupIndex) => {
      const completedSubintervals = (groupIndex + 1) * groupSize;
      const currentUpperLimit = lowerLimit + completedSubintervals * stepSize;
      const isFinalStep = groupIndex === groups.length - 1;

      const calculation = isFinalStep
        ? finalCalculation
        : calculate(
          method,
          functionObject,
          lowerLimit,
          currentUpperLimit,
          completedSubintervals
        );

      const referenceValue = isFinalStep
        ? finalReference
        : calculateReference(
          functionObject,
          lowerLimit,
          currentUpperLimit
        );

      return {
        group,
        currentUpperLimit,
        completedSubintervals,
        calculation,
        referenceValue,
        errors: calculateErrors(calculation.value, referenceValue)
      };
    });
  }

  /**
   * Precomputes method values for the convergence chart.
   */
  function buildConvergenceSteps(maximumSubintervals) {
    const standardSteps = [2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 60];
    const steps = standardSteps.filter((value) => (
      value <= maximumSubintervals
    ));

    if (!steps.includes(maximumSubintervals)) {
      steps.push(maximumSubintervals);
    }

    return [...new Set(steps)].sort((first, second) => first - second);
  }

  /**
   * Precomputes convergence values only up to the n used by the experiment.
   */
  function buildConvergenceData(
    functionObject,
    lowerLimit,
    upperLimit,
    referenceValue,
    maximumSubintervals
  ) {
    const tableSubintervals = buildConvergenceSteps(maximumSubintervals);

    const tableRows = tableSubintervals.map((subintervals) => {
      const trapezoidal = calculate(
        'trapezoidal',
        functionObject,
        lowerLimit,
        upperLimit,
        subintervals
      ).value;

      const simpsonOneThird = subintervals % 2 === 0
        ? calculate(
          'simpson13',
          functionObject,
          lowerLimit,
          upperLimit,
          subintervals
        ).value
        : null;

      const simpsonThreeEighths = subintervals % 3 === 0
        ? calculate(
          'simpson38',
          functionObject,
          lowerLimit,
          upperLimit,
          subintervals
        ).value
        : null;

      return {
        subintervals,
        stepSize: (upperLimit - lowerLimit) / subintervals,
        trapezoidal,
        simpsonOneThird,
        simpsonThreeEighths,
        referenceValue
      };
    });

    const series = [
      {
        method: 'trapezoidal',
        points: tableRows.map((row) => ({
          subintervals: row.subintervals,
          value: row.trapezoidal
        }))
      },
      {
        method: 'simpson13',
        points: tableRows
          .filter((row) => row.simpsonOneThird !== null)
          .map((row) => ({
            subintervals: row.subintervals,
            value: row.simpsonOneThird
          }))
      },
      {
        method: 'simpson38',
        points: tableRows
          .filter((row) => row.simpsonThreeEighths !== null)
          .map((row) => ({
            subintervals: row.subintervals,
            value: row.simpsonThreeEighths
          }))
      }
    ];

    return {
      series,
      referenceValue,
      tableRows,
      maximumSubintervals
    };
  }

  global.NumericalMethods = Object.freeze({
    METHOD_NAMES,
    MIN_SUBINTERVALS,
    MAX_SUBINTERVALS,
    validateFunctionInterval,
    adjustSubintervals,
    trapezoidalRule,
    simpsonOneThirdRule,
    simpsonThreeEighthsRule,
    calculate,
    calculateReference,
    calculateErrors,
    formatNumber,
    buildApproximationGroups,
    sampleFunction,
    buildAnimationTimeline,
    buildConvergenceData
  });
}(window));
