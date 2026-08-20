(function initializeApplication(global) {
  'use strict';

  const Parser = global.ExpressionParser;
  const Methods = global.NumericalMethods;
  const Charts = global.Visualization;

  // =====================================================
  // Application configuration and state
  // =====================================================

  const PRESETS = Object.freeze({
    area: {
      functionText: 'x2',
      lowerLimit: '0',
      upperLimit: '2',
      subintervals: 8,
      method: 'simpson13'
    },
    work: {
      functionText: '3x2 + 2',
      lowerLimit: '0',
      upperLimit: '4',
      subintervals: 12,
      method: 'simpson38'
    },
    probability: {
      functionText: '1/sqrt(2*pi) * e^(-x2/2)',
      lowerLimit: '-1',
      upperLimit: '1',
      subintervals: 12,
      method: 'simpson13'
    },
    signal: {
      functionText: 'sin(x)^2',
      lowerLimit: '0',
      upperLimit: '2*pi',
      subintervals: 18,
      method: 'simpson38'
    }
  });

  const state = {
    selectedMethod: 'trapezoidal',
    animationSpeed: 1,
    experiment: null,
    completedSteps: 0,
    isPlaying: false,
    timerId: null,
    metricAnimationIds: {},
    accuracyAnimationId: null,
    displayedAccuracy: 0
  };

  const elements = {};

  function getElement(id) {
    return document.getElementById(id);
  }

  function cacheElements() {
    const ids = [
      'functionInput',
      'interpretedText',
      'lowerInput',
      'upperInput',
      'nInput',
      'runButton',
      'noticeBox',
      'errorBox',
      'methodTitle',
      'stepText',
      'totalSteps',
      'usedN',
      'headerStepSize',
      'mainChart',
      'chartEmpty',
      'restartBtn',
      'playBtn',
      'finishBtn',
      'progressBar',
      'currentValue',
      'approxMetric',
      'referenceMetric',
      'absoluteMetric',
      'percentageMetric',
      'accuracyRing',
      'accuracyValue',
      'qualityBadge',
      'accuracyTitle',
      'stepSize',
      'executionTime',
      'convergenceChart',
      'miniEmpty',
      'convergenceTableBody',
      'comparisonBody'
    ];

    ids.forEach((id) => {
      elements[id] = getElement(id);
    });
  }

  // =====================================================
  // Experiment preparation
  // =====================================================

  /**
   * Reads the user input, validates it, and precomputes all animation data.
   */
  function createExperiment() {
    const rawFunction = elements.functionInput.value;
    const functionObject = Parser.compileExpression(rawFunction);

    const lowerLimit = Parser.parseNumber(
      elements.lowerInput.value,
      'lower limit'
    );

    const upperLimit = Parser.parseNumber(
      elements.upperInput.value,
      'upper limit'
    );

    Methods.validateFunctionInterval(
      functionObject,
      lowerLimit,
      upperLimit
    );

    const adjustment = Methods.adjustSubintervals(
      elements.nInput.value,
      state.selectedMethod
    );

    const subintervals = adjustment.subintervals;
    const stepSize = (upperLimit - lowerLimit) / subintervals;

    const referenceValue = Methods.calculateReference(
      functionObject,
      lowerLimit,
      upperLimit
    );

    const finalCalculation = Methods.calculate(
      state.selectedMethod,
      functionObject,
      lowerLimit,
      upperLimit,
      subintervals
    );

    const finalErrors = Methods.calculateErrors(
      finalCalculation.value,
      referenceValue
    );

    const groups = Methods.buildApproximationGroups(
      state.selectedMethod,
      functionObject,
      lowerLimit,
      upperLimit,
      subintervals
    );

    const functionCurve = Methods.sampleFunction(
      functionObject,
      lowerLimit,
      upperLimit
    );

    const timeline = Methods.buildAnimationTimeline({
      method: state.selectedMethod,
      functionObject,
      lowerLimit,
      stepSize,
      groups,
      finalCalculation,
      finalReference: referenceValue
    });

    const comparison = buildMethodComparison({
      functionObject,
      lowerLimit,
      upperLimit,
      referenceValue
    });

    const convergenceData = Methods.buildConvergenceData(
      functionObject,
      lowerLimit,
      upperLimit,
      referenceValue,
      subintervals
    );

    return {
      rawFunction,
      functionObject,
      lowerLimit,
      upperLimit,
      requestedSubintervals: adjustment.requestedSubintervals,
      subintervals,
      stepSize,
      referenceValue,
      finalCalculation,
      finalErrors,
      groups,
      functionCurve,
      timeline,
      comparison,
      convergenceData,
      adjustmentMessage: adjustment.message
    };
  }

  /**
   * Calculates all three methods for the final comparison table.
   */
  function buildMethodComparison({
    functionObject,
    lowerLimit,
    upperLimit,
    referenceValue
  }) {
    const methods = ['trapezoidal', 'simpson13', 'simpson38'];

    return methods.map((method) => {
      const adjustment = Methods.adjustSubintervals(
        elements.nInput.value,
        method
      );

      const calculation = Methods.calculate(
        method,
        functionObject,
        lowerLimit,
        upperLimit,
        adjustment.subintervals
      );

      return {
        method,
        subintervals: adjustment.subintervals,
        value: calculation.value,
        executionTime: calculation.executionTime,
        ...Methods.calculateErrors(calculation.value, referenceValue)
      };
    });
  }

  /**
   * Starts a completely new calculation and its animation.
   */
  function runExperiment() {
    stopAnimationTimer();
    cancelNumberAnimations();
    hideMessages();

    try {
      state.experiment = createExperiment();
      state.completedSteps = 0;
      state.isPlaying = true;
      state.displayedAccuracy = 0;

      showExperimentNotices();
      updateInterface();
      scheduleNextAnimationStep();
    } catch (error) {
      state.experiment = null;
      state.isPlaying = false;
      showMessage('error', error.message || 'Could not calculate this function.');
      resetInterface();
    }
  }

  function showExperimentNotices() {
    const notices = [];
    const experiment = state.experiment;

    if (experiment.adjustmentMessage) {
      notices.push(experiment.adjustmentMessage);
    }

    if (notices.length > 0) {
      showMessage('notice', notices.join(' '));
    }
  }

  // =====================================================
  // Main animation controller
  // =====================================================

  /**
   * Advances one approximation group at a time.
   * The selected speed controls the main graph, error metrics, accuracy ring,
   * and convergence graph together.
   */
  function scheduleNextAnimationStep() {
    stopAnimationTimer();

    if (!state.isPlaying || !state.experiment) {
      return;
    }

    if (state.completedSteps >= state.experiment.groups.length) {
      state.isPlaying = false;
      updateInterface();
      return;
    }

    const stepDelay = 720 / state.animationSpeed;

    state.timerId = window.setTimeout(() => {
      state.completedSteps += 1;
      updateInterface();
      scheduleNextAnimationStep();
    }, stepDelay);
  }

  function stopAnimationTimer() {
    if (state.timerId !== null) {
      window.clearTimeout(state.timerId);
    }

    state.timerId = null;
  }

  function getCurrentTimelineStep() {
    if (!state.experiment || state.completedSteps <= 0) {
      return null;
    }

    const timelineIndex = Math.min(
      state.completedSteps,
      state.experiment.timeline.length
    ) - 1;

    return state.experiment.timeline[timelineIndex];
  }

  // =====================================================
  // Full interface rendering
  // =====================================================

  function updateInterface() {
    renderMainGraph();
    updateLiveMetrics();
    renderComparisonTable();
    renderConvergenceGraph();
    renderConvergenceTable();
    updatePlaybackControls();
  }

  function renderMainGraph() {
    Charts.renderMainChart({
      svgElement: elements.mainChart,
      emptyElement: elements.chartEmpty,
      result: state.experiment,
      completedSteps: state.completedSteps
    });
  }

  function renderConvergenceGraph() {
    const progress = state.experiment && state.experiment.groups.length > 0
      ? state.completedSteps / state.experiment.groups.length
      : 0;

    Charts.renderConvergenceChart({
      svgElement: elements.convergenceChart,
      emptyElement: elements.miniEmpty,
      convergenceData: state.experiment
        ? state.experiment.convergenceData
        : null,
      progress
    });

    if (progress <= 0 && elements.miniEmpty.lastElementChild) {
      elements.miniEmpty.lastElementChild.textContent =
        'Convergence lines will grow with the main animation';
    }
  }

  /**
   * Reveals convergence rows using the main-animation progress.
   * The final row never exceeds the n used by the current experiment.
   */
  function renderConvergenceTable() {
    if (!state.experiment || state.completedSteps <= 0) {
      elements.convergenceTableBody.innerHTML = `
        <tr>
          <td colspan="6" class="convergence-empty-row">
            Run the visualization to view convergence values.
          </td>
        </tr>
      `;
      return;
    }

    const rows = state.experiment.convergenceData.tableRows;
    const totalSteps = state.experiment.groups.length;
    const progress = totalSteps > 0
      ? state.completedSteps / totalSteps
      : 0;

    const visibleRowCount = Math.max(
      1,
      Math.ceil(progress * rows.length)
    );

    const formatTableValue = (value) => (
      value === null
        ? '—'
        : Methods.formatNumber(value, 6)
    );

    elements.convergenceTableBody.innerHTML = rows
      .slice(0, visibleRowCount)
      .map((row) => `
        <tr>
          <td><b>${row.subintervals}</b></td>
          <td>${Methods.formatNumber(row.stepSize, 6)}</td>
          <td>${formatTableValue(row.trapezoidal)}</td>
          <td>${formatTableValue(row.simpsonOneThird)}</td>
          <td>${formatTableValue(row.simpsonThreeEighths)}</td>
          <td>${Methods.formatNumber(row.referenceValue, 6)}</td>
        </tr>
      `)
      .join('');
  }

  function updatePlaybackControls() {
    const totalSteps = state.experiment
      ? state.experiment.groups.length
      : 0;

    const progress = totalSteps > 0
      ? state.completedSteps / totalSteps
      : 0;

    elements.stepText.textContent = state.experiment
      ? Math.min(state.completedSteps, totalSteps)
      : 0;

    elements.totalSteps.textContent = state.experiment
      ? totalSteps
      : '—';

    elements.usedN.textContent = state.experiment
      ? state.experiment.subintervals
      : elements.nInput.value;

    elements.headerStepSize.textContent = state.experiment
      ? Methods.formatNumber(state.experiment.stepSize, 7)
      : '—';

    elements.progressBar.style.width = `${progress * 100}%`;
    elements.currentValue.textContent = getCurrentApproximationText();
    elements.playBtn.textContent = state.isPlaying ? '❚❚' : '▶';
  }

  function getCurrentApproximationText() {
    const currentStep = getCurrentTimelineStep();

    if (!currentStep) {
      return '0';
    }

    return Methods.formatNumber(currentStep.calculation.value, 6);
  }

  // =====================================================
  // Animated result numbers and accuracy ring
  // =====================================================

  function updateLiveMetrics() {
    if (!state.experiment) {
      return;
    }

    const currentStep = getCurrentTimelineStep();
    const stepSizeText = Methods.formatNumber(state.experiment.stepSize, 7);

    elements.stepSize.textContent = stepSizeText;
    elements.headerStepSize.textContent = stepSizeText;

    if (!currentStep) {
      resetLiveMetricValues();
      animateAccuracy(0);
      elements.accuracyTitle.textContent = 'Animation ready';
      elements.qualityBadge.textContent = 'Waiting for step 1';
      return;
    }

    animateMetric(
      'approxMetric',
      currentStep.calculation.value,
      7
    );

    animateMetric(
      'referenceMetric',
      currentStep.referenceValue,
      7
    );

    animateMetric(
      'absoluteMetric',
      currentStep.errors.absoluteError,
      7
    );

    if (currentStep.errors.percentageError === null) {
      elements.percentageMetric.textContent = '—';
    } else {
      animateMetric(
        'percentageMetric',
        currentStep.errors.percentageError,
        5,
        '%'
      );
    }

    elements.executionTime.textContent = (
      `${Methods.formatNumber(currentStep.calculation.executionTime, 4)} ms`
    );

    const accuracy = calculateAccuracy(currentStep);

    animateAccuracy(accuracy);

    const isFinalStep = (
      state.completedSteps === state.experiment.groups.length
    );

    elements.accuracyTitle.textContent = isFinalStep
      ? 'Final reference-based accuracy'
      : 'Live partial-interval accuracy';

    elements.qualityBadge.textContent = getAccuracyLabel(accuracy);
  }

  /**
   * Converts the current error into a bounded visual accuracy percentage.
   * Relative error is undefined when the reference value is effectively zero,
   * so that case uses a normalized absolute-error fallback.
   */
  function calculateAccuracy(currentStep) {
    const percentageError = currentStep.errors.percentageError;

    if (percentageError !== null) {
      return Math.max(0, Math.min(100, 100 - percentageError));
    }

    const scale = Math.max(
      1,
      Math.abs(currentStep.calculation.value),
      Math.abs(currentStep.referenceValue)
    );

    const normalizedError = currentStep.errors.absoluteError / scale;
    return Math.max(0, Math.min(100, 100 * (1 - normalizedError)));
  }

  function animateMetric(elementId, targetValue, decimals, suffix = '') {
    const element = elements[elementId];

    if (targetValue === null || !Number.isFinite(targetValue)) {
      element.textContent = '—';
      element.dataset.numeric = '';
      return;
    }

    if (state.metricAnimationIds[elementId]) {
      cancelAnimationFrame(state.metricAnimationIds[elementId]);
    }

    const storedValue = Number(element.dataset.numeric);
    const startingValue = Number.isFinite(storedValue) ? storedValue : 0;
    const duration = Math.max(
      100,
      Math.min(850, 560 / state.animationSpeed)
    );

    const startTime = performance.now();

    function renderFrame(currentTime) {
      const rawProgress = Math.min(1, (currentTime - startTime) / duration);
      const easedProgress = 1 - Math.pow(1 - rawProgress, 3);
      const displayedValue = (
        startingValue +
        (targetValue - startingValue) * easedProgress
      );

      element.dataset.numeric = String(displayedValue);
      element.textContent = (
        Methods.formatNumber(displayedValue, decimals) + suffix
      );

      if (rawProgress < 1) {
        state.metricAnimationIds[elementId] = requestAnimationFrame(renderFrame);
      } else {
        element.dataset.numeric = String(targetValue);
        element.textContent = (
          Methods.formatNumber(targetValue, decimals) + suffix
        );
        delete state.metricAnimationIds[elementId];
      }
    }

    state.metricAnimationIds[elementId] = requestAnimationFrame(renderFrame);
  }

  function animateAccuracy(targetAccuracy) {
    if (state.accuracyAnimationId !== null) {
      cancelAnimationFrame(state.accuracyAnimationId);
    }

    const startingAccuracy = state.displayedAccuracy || 0;
    const duration = Math.max(
      100,
      Math.min(850, 560 / state.animationSpeed)
    );

    const startTime = performance.now();

    function renderFrame(currentTime) {
      const rawProgress = Math.min(1, (currentTime - startTime) / duration);
      const easedProgress = 1 - Math.pow(1 - rawProgress, 3);
      const displayedValue = (
        startingAccuracy +
        (targetAccuracy - startingAccuracy) * easedProgress
      );

      state.displayedAccuracy = displayedValue;
      elements.accuracyValue.textContent = (
        `${Methods.formatNumber(displayedValue, 2)}%`
      );

      elements.accuracyRing.style.setProperty(
        '--deg',
        `${displayedValue * 3.6}deg`
      );

      if (rawProgress < 1) {
        state.accuracyAnimationId = requestAnimationFrame(renderFrame);
      } else {
        state.displayedAccuracy = targetAccuracy;
        state.accuracyAnimationId = null;
      }
    }

    state.accuracyAnimationId = requestAnimationFrame(renderFrame);
  }

  function cancelNumberAnimations() {
    Object.values(state.metricAnimationIds).forEach((animationId) => {
      cancelAnimationFrame(animationId);
    });

    state.metricAnimationIds = {};

    if (state.accuracyAnimationId !== null) {
      cancelAnimationFrame(state.accuracyAnimationId);
    }

    state.accuracyAnimationId = null;
  }

  function getAccuracyLabel(accuracy) {
    if (accuracy >= 99.9) {
      return 'Excellent';
    }

    if (accuracy >= 99) {
      return 'Very good';
    }

    if (accuracy >= 95) {
      return 'Good';
    }

    if (accuracy >= 85) {
      return 'Moderate';
    }

    return 'Low accuracy';
  }

  // =====================================================
  // Final comparison table
  // =====================================================

  function renderComparisonTable() {
    if (!state.experiment) {
      return;
    }

    if (state.completedSteps < state.experiment.groups.length) {
      elements.comparisonBody.innerHTML = `
        <tr>
          <td colspan="7" class="empty-row">
            Animation in progress — final comparison appears when the main
            graph finishes.
          </td>
        </tr>
      `;
      return;
    }

    const mostAccurateMethod = [...state.experiment.comparison]
      .sort((first, second) => (
        first.absoluteError - second.absoluteError
      ))[0]
      .method;

    const fastestMethod = [...state.experiment.comparison]
      .sort((first, second) => (
        first.executionTime - second.executionTime
      ))[0]
      .method;

    elements.comparisonBody.innerHTML = state.experiment.comparison
      .map((item) => {
        const accuracyTag = item.method === mostAccurateMethod
          ? '<span class="tag best">Most accurate</span>'
          : '';

        const speedTag = item.method === fastestMethod
          ? '<span class="tag fast">Fastest</span>'
          : '';

        const relativeErrorText = item.percentageError === null
          ? '—'
          : `${Methods.formatNumber(item.percentageError, 5)}%`;

        return `
          <tr>
            <td><b>${Methods.METHOD_NAMES[item.method]}</b></td>
            <td>${item.subintervals}</td>
            <td>${Methods.formatNumber(item.value, 7)}</td>
            <td>${Methods.formatNumber(item.absoluteError, 7)}</td>
            <td>${relativeErrorText}</td>
            <td>${Methods.formatNumber(item.executionTime, 4)} ms</td>
            <td>${accuracyTag}${speedTag}</td>
          </tr>
        `;
      })
      .join('');
  }

  // =====================================================
  // Reset, messages, and live h preview
  // =====================================================

  /**
   * Clears results when any calculation input changes.
   * This prevents old values from remaining on screen for new input.
   */
  function invalidateExperiment() {
    stopAnimationTimer();
    cancelNumberAnimations();

    state.experiment = null;
    state.completedSteps = 0;
    state.isPlaying = false;
    state.displayedAccuracy = 0;

    hideMessages();
    resetInterface();
    updateStepSizePreview();
  }

  function resetLiveMetricValues() {
    const metricIds = [
      'approxMetric',
      'referenceMetric',
      'absoluteMetric',
      'percentageMetric'
    ];

    metricIds.forEach((id) => {
      elements[id].textContent = '—';
      elements[id].dataset.numeric = '';
    });

    elements.executionTime.textContent = '—';
  }

  function resetInterface() {
    cancelNumberAnimations();

    elements.mainChart.innerHTML = '';
    elements.chartEmpty.classList.remove('hidden');
    resetLiveMetricValues();

    elements.accuracyValue.textContent = '—';
    state.displayedAccuracy = 0;
    elements.accuracyRing.style.setProperty('--deg', '0deg');
    elements.qualityBadge.textContent = 'No result yet';
    elements.accuracyTitle.textContent = 'Run an experiment';
    elements.stepSize.textContent = '—';
    elements.executionTime.textContent = '—';
    elements.headerStepSize.textContent = '—';

    elements.comparisonBody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-row">
          Run the visualization to compare all three methods.
        </td>
      </tr>
    `;

    elements.convergenceChart.innerHTML = '';
    elements.miniEmpty.classList.remove('hidden');
    elements.convergenceTableBody.innerHTML = `
      <tr>
        <td colspan="6" class="convergence-empty-row">
          Run the visualization to view convergence values.
        </td>
      </tr>
    `;

    if (elements.miniEmpty.lastElementChild) {
      elements.miniEmpty.lastElementChild.textContent =
        'Convergence graph appears after calculation';
    }

    updatePlaybackControls();
  }

  function showMessage(type, message) {
    const target = type === 'error'
      ? elements.errorBox
      : elements.noticeBox;

    const prefix = type === 'error' ? '⚠ ' : 'ℹ ';
    target.textContent = prefix + message;
    target.classList.add('show');
  }

  function hideMessages() {
    elements.noticeBox.classList.remove('show');
    elements.errorBox.classList.remove('show');
  }

  /**
   * Displays h = (b - a) / n before the full experiment is started.
   */
  function updateStepSizePreview() {
    if (state.experiment) {
      return;
    }

    try {
      const lowerLimit = Parser.parseNumber(
        elements.lowerInput.value,
        'lower limit'
      );

      const upperLimit = Parser.parseNumber(
        elements.upperInput.value,
        'upper limit'
      );

      if (!(upperLimit > lowerLimit)) {
        throw new Error('Invalid interval');
      }

      const adjustment = Methods.adjustSubintervals(
        elements.nInput.value,
        state.selectedMethod
      );

      const stepSize = (
        (upperLimit - lowerLimit) / adjustment.subintervals
      );

      const stepSizeText = Methods.formatNumber(stepSize, 7);
      elements.usedN.textContent = adjustment.subintervals;
      elements.headerStepSize.textContent = stepSizeText;
      elements.stepSize.textContent = stepSizeText;
    } catch (error) {
      elements.usedN.textContent = elements.nInput.value || '—';
      elements.headerStepSize.textContent = '—';
      elements.stepSize.textContent = '—';
    }
  }

  // =====================================================
  // User interaction handlers
  // =====================================================

  function selectMethod(methodButton) {
    document.querySelectorAll('.method').forEach((button) => {
      button.classList.remove('active');
    });

    methodButton.classList.add('active');
    state.selectedMethod = methodButton.dataset.method;
    elements.methodTitle.textContent = (
      Methods.METHOD_NAMES[state.selectedMethod]
    );

    state.experiment = null;
    state.isPlaying = false;
    stopAnimationTimer();
    resetInterface();
    updateStepSizePreview();
  }

  function selectAnimationSpeed(speedButton) {
    document.querySelectorAll('.speeds button').forEach((button) => {
      button.classList.remove('active');
    });

    speedButton.classList.add('active');
    state.animationSpeed = Number(speedButton.dataset.speed);

    if (state.isPlaying) {
      updateLiveMetrics();
      scheduleNextAnimationStep();
    }
  }

  function applyPreset(presetButton) {
    const preset = PRESETS[presetButton.dataset.preset];

    elements.functionInput.value = preset.functionText;
    elements.lowerInput.value = preset.lowerLimit;
    elements.upperInput.value = preset.upperLimit;
    elements.nInput.value = preset.subintervals;
    elements.interpretedText.textContent = (
      Parser.displayExpression(preset.functionText)
    );

    const methodButton = document.querySelector(
      `.method[data-method="${preset.method}"]`
    );

    selectMethod(methodButton);
  }

  function togglePlayback() {
    if (!state.experiment) {
      return;
    }

    if (state.completedSteps >= state.experiment.groups.length) {
      state.completedSteps = 0;
      state.displayedAccuracy = 0;
      cancelNumberAnimations();
      updateInterface();
    }

    state.isPlaying = !state.isPlaying;
    updatePlaybackControls();

    if (state.isPlaying) {
      scheduleNextAnimationStep();
    } else {
      stopAnimationTimer();
    }
  }

  function restartAnimation() {
    if (!state.experiment) {
      return;
    }

    stopAnimationTimer();
    cancelNumberAnimations();
    state.completedSteps = 0;
    state.isPlaying = true;
    state.displayedAccuracy = 0;
    updateInterface();
    scheduleNextAnimationStep();
  }

  function finishAnimation() {
    if (!state.experiment) {
      return;
    }

    stopAnimationTimer();
    state.completedSteps = state.experiment.groups.length;
    state.isPlaying = false;
    updateInterface();
  }

  function bindEvents() {
    elements.functionInput.addEventListener('input', () => {
      elements.interpretedText.textContent = Parser.displayExpression(
        elements.functionInput.value
      );
      invalidateExperiment();
    });

    elements.nInput.addEventListener('input', invalidateExperiment);
    elements.lowerInput.addEventListener('input', invalidateExperiment);
    elements.upperInput.addEventListener('input', invalidateExperiment);

    document.querySelectorAll('.method').forEach((button) => {
      button.addEventListener('click', () => selectMethod(button));
    });

    document.querySelectorAll('.speeds button').forEach((button) => {
      button.addEventListener('click', () => selectAnimationSpeed(button));
    });

    document.querySelectorAll('.chip').forEach((button) => {
      button.addEventListener('click', () => applyPreset(button));
    });

    elements.runButton.addEventListener('click', runExperiment);
    elements.playBtn.addEventListener('click', togglePlayback);
    elements.restartBtn.addEventListener('click', restartAnimation);
    elements.finishBtn.addEventListener('click', finishAnimation);
  }

  function startApplication() {
    cacheElements();
    bindEvents();
    resetInterface();
    updateStepSizePreview();
  }

  startApplication();
}(window));
