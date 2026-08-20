(function attachVisualization(global) {
  'use strict';

  const { formatNumber } = global.NumericalMethods;

  // Main graph dimensions are fixed in the SVG viewBox and scale responsively.
  const MAIN_GRAPH = Object.freeze({
    width: 980,
    height: 470,
    padding: {
      left: 62,
      right: 25,
      top: 28,
      bottom: 50
    }
  });

  const CONVERGENCE_GRAPH = Object.freeze({
    width: 700,
    height: 300,
    padding: {
      left: 52,
      right: 20,
      top: 24,
      bottom: 42
    }
  });

  /**
   * Creates a standard SVG path string from x/y points.
   */
  function createLinePath(points, xScale, yScale) {
    return points
      .map((point, index) => {
        const command = index === 0 ? 'M' : 'L';
        return `${command} ${xScale(point.x)} ${yScale(point.y)}`;
      })
      .join(' ');
  }

  /**
   * Draws the real function and all completed approximation groups.
   */
  function renderMainChart({
    svgElement,
    emptyElement,
    result,
    completedSteps
  }) {
    if (!result) {
      svgElement.innerHTML = '';
      emptyElement.classList.remove('hidden');
      return;
    }

    emptyElement.classList.add('hidden');

    const { width, height, padding } = MAIN_GRAPH;
    const allYValues = [
      0,
      ...result.functionCurve.map((point) => point.y),
      ...result.groups.flatMap((group) => (
        group.curvePoints.map((point) => point.y)
      ))
    ];

    let minimumY = Math.min(...allYValues);
    let maximumY = Math.max(...allYValues);
    const yRange = Math.max(1e-9, maximumY - minimumY);

    minimumY -= yRange * 0.13;
    maximumY += yRange * 0.13;

    const xScale = (x) => (
      padding.left +
      (x - result.lowerLimit) /
      (result.upperLimit - result.lowerLimit) *
      (width - padding.left - padding.right)
    );

    const yScale = (y) => (
      padding.top +
      (maximumY - y) /
      (maximumY - minimumY) *
      (height - padding.top - padding.bottom)
    );

    const zeroY = yScale(0);
    const functionPath = createLinePath(
      result.functionCurve,
      xScale,
      yScale
    );

    let svgContent = createGraphDefinitions();
    svgContent += createMainGrid({
      width,
      height,
      padding,
      minimumY,
      maximumY,
      lowerLimit: result.lowerLimit,
      upperLimit: result.upperLimit,
      xScale,
      yScale
    });

    svgContent += `
      <line
        class="axis"
        x1="${padding.left}"
        x2="${width - padding.right}"
        y1="${zeroY}"
        y2="${zeroY}"
      />
    `;

    result.groups
      .slice(0, completedSteps)
      .forEach((group, groupIndex) => {
        svgContent += createApproximationGroup({
          group,
          groupIndex,
          completedSteps,
          xScale,
          yScale,
          zeroY
        });
      });

    svgContent += `
      <path class="curveGlow" d="${functionPath}" />
      <path class="curve" d="${functionPath}" />
      <text
        x="${width - padding.right - 3}"
        y="${padding.top + 17}"
        fill="#7ee7fb"
        font-size="12"
        text-anchor="end"
      >f(x)</text>
    `;

    svgElement.innerHTML = svgContent;
  }

  function createGraphDefinitions() {
    return `
      <defs>
        <linearGradient id="areaGradient" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#6ce5ff" stop-opacity=".42" />
          <stop offset="100%" stop-color="#715dff" stop-opacity=".08" />
        </linearGradient>
        <linearGradient id="curveGradient" x1="0" x2="1">
          <stop offset="0%" stop-color="#6ce5ff" />
          <stop offset="100%" stop-color="#9b7bff" />
        </linearGradient>
      </defs>
    `;
  }

  function createMainGrid({
    width,
    height,
    padding,
    minimumY,
    maximumY,
    lowerLimit,
    upperLimit,
    xScale,
    yScale
  }) {
    let gridContent = '';

    for (let index = 0; index < 5; index += 1) {
      const value = maximumY - (maximumY - minimumY) * index / 4;
      const y = yScale(value);

      gridContent += `
        <line
          class="gridline"
          x1="${padding.left}"
          x2="${width - padding.right}"
          y1="${y}"
          y2="${y}"
        />
        <text
          class="axis-text"
          x="${padding.left - 12}"
          y="${y + 4}"
          text-anchor="end"
        >${formatNumber(value, 2)}</text>
      `;
    }

    for (let index = 0; index < 6; index += 1) {
      const value = lowerLimit + (upperLimit - lowerLimit) * index / 5;
      const x = xScale(value);

      gridContent += `
        <line
          class="gridline v"
          x1="${x}"
          x2="${x}"
          y1="${padding.top}"
          y2="${height - padding.bottom}"
        />
        <text
          class="axis-text"
          x="${x}"
          y="${height - padding.bottom + 25}"
          text-anchor="middle"
        >${formatNumber(value, 2)}</text>
      `;
    }

    return gridContent;
  }

  function createApproximationGroup({
    group,
    groupIndex,
    completedSteps,
    xScale,
    yScale,
    zeroY
  }) {
    const firstPoint = group.curvePoints[0];
    const lastPoint = group.curvePoints[group.curvePoints.length - 1];

    const areaPathParts = [
      `M ${xScale(firstPoint.x)} ${zeroY}`,
      ...group.curvePoints.map((point) => (
        `L ${xScale(point.x)} ${yScale(point.y)}`
      )),
      `L ${xScale(lastPoint.x)} ${zeroY}`,
      'Z'
    ];

    const approximationPath = createLinePath(
      group.curvePoints,
      xScale,
      yScale
    );

    const isLatestGroup = groupIndex === completedSteps - 1;
    const groupClass = isLatestGroup ? 'latest' : '';

    const partitionMarkup = group.xValues
      .map((xValue, pointIndex) => {
        const pointRadius = isLatestGroup ? 5 : 3.5;

        return `
          <line
            class="partition"
            x1="${xScale(xValue)}"
            x2="${xScale(xValue)}"
            y1="${zeroY}"
            y2="${yScale(group.yValues[pointIndex])}"
          />
          <circle
            class="point"
            cx="${xScale(xValue)}"
            cy="${yScale(group.yValues[pointIndex])}"
            r="${pointRadius}"
          />
        `;
      })
      .join('');

    return `
      <g class="${groupClass}">
        <path class="area" d="${areaPathParts.join(' ')}" />
        <path class="approx" d="${approximationPath}" />
        ${partitionMarkup}
      </g>
    `;
  }

  /**
   * Animates the convergence chart using the same progress as the main graph.
   */
  function renderConvergenceChart({
    svgElement,
    emptyElement,
    convergenceData,
    progress
  }) {
    if (!convergenceData || progress <= 0) {
      svgElement.innerHTML = '';
      emptyElement.classList.remove('hidden');
      return;
    }

    emptyElement.classList.add('hidden');

    const { width, height, padding } = CONVERGENCE_GRAPH;
    const allPoints = convergenceData.series.flatMap((series) => series.points);
    const allXValues = allPoints.map((point) => point.subintervals);
    const allYValues = allPoints.map((point) => point.value);

    const minimumX = Math.min(...allXValues);
    const maximumX = Math.max(...allXValues);
    const hasSingleXValue = minimumX === maximumX;

    let minimumY = Math.min(
      convergenceData.referenceValue,
      ...allYValues
    );

    let maximumY = Math.max(
      convergenceData.referenceValue,
      ...allYValues
    );

    const yRange = Math.max(1e-10, maximumY - minimumY);
    minimumY -= yRange * 0.2;
    maximumY += yRange * 0.2;

    const xScale = (x) => {
      if (hasSingleXValue) {
        return (padding.left + width - padding.right) / 2;
      }

      return (
        padding.left +
        (x - minimumX) /
        (maximumX - minimumX) *
        (width - padding.left - padding.right)
      );
    };

    const yScale = (y) => (
      padding.top +
      (maximumY - y) /
      (maximumY - minimumY) *
      (height - padding.top - padding.bottom)
    );

    let svgContent = createConvergenceGrid({
      width,
      height,
      padding,
      minimumY,
      maximumY,
      yScale
    });

    svgContent += `
      <line
        class="refline"
        x1="${padding.left}"
        x2="${width - padding.right}"
        y1="${yScale(convergenceData.referenceValue)}"
        y2="${yScale(convergenceData.referenceValue)}"
      />
    `;

    convergenceData.series.forEach((series, seriesIndex) => {
      const visiblePointCount = series.points.length > 0
        ? Math.max(1, Math.ceil(progress * series.points.length))
        : 0;

      const visiblePoints = series.points.slice(0, visiblePointCount);
      const cssClass = `s${seriesIndex + 1}`;

      if (visiblePoints.length === 0) {
        return;
      }

      const path = visiblePoints
        .map((point, pointIndex) => {
          const command = pointIndex === 0 ? 'M' : 'L';
          return (
            `${command} ${xScale(point.subintervals)} ${yScale(point.value)}`
          );
        })
        .join(' ');

      svgContent += `<path class="series ${cssClass}" d="${path}" />`;

      visiblePoints.forEach((point, pointIndex) => {
        const radius = pointIndex === visiblePoints.length - 1 ? 5 : 3.5;

        svgContent += `
          <circle
            class="${cssClass}"
            cx="${xScale(point.subintervals)}"
            cy="${yScale(point.value)}"
            r="${radius}"
            stroke="#0b1c2e"
            stroke-width="2"
          />
        `;
      });
    });

    const visibleLabelCount = Math.max(
      1,
      Math.ceil(progress * convergenceData.tableRows.length)
    );

    convergenceData.tableRows
      .slice(0, visibleLabelCount)
      .forEach((row) => {
        svgContent += `
          <text
            class="axis-text"
            x="${xScale(row.subintervals)}"
            y="${height - padding.bottom + 21}"
            text-anchor="middle"
          >${row.subintervals}</text>
        `;
      });

    svgContent += `
      <text
        class="axis-text"
        x="${padding.left}"
        y="${height - 7}"
      >Increasing subintervals (n) →</text>
    `;

    svgElement.innerHTML = svgContent;
  }

  function createConvergenceGrid({
    width,
    padding,
    minimumY,
    maximumY,
    yScale
  }) {
    let gridContent = '';

    for (let index = 0; index < 4; index += 1) {
      const value = maximumY - (maximumY - minimumY) * index / 3;
      const y = yScale(value);

      gridContent += `
        <line
          class="gridline"
          x1="${padding.left}"
          x2="${width - padding.right}"
          y1="${y}"
          y2="${y}"
        />
        <text
          class="axis-text"
          x="${padding.left - 9}"
          y="${y + 4}"
          text-anchor="end"
        >${formatNumber(value, 3)}</text>
      `;
    }

    return gridContent;
  }

  global.Visualization = Object.freeze({
    renderMainChart,
    renderConvergenceChart
  });
}(window));
