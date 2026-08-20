# Numerical Integration Lab

A frontend-only numerical methods project using HTML, CSS, and vanilla JavaScript.
No backend, npm package, or installation is required.

## Project structure

```text
numerical-integration-professional/
├── index.html
├── css/
│   └── styles.css
└── js/
    ├── expression-parser.js
    ├── numerical-methods.js
    ├── visualization.js
    └── app.js
```

## Responsibility of each file

- `index.html`: semantic page structure and user interface elements.
- `css/styles.css`: all visual styling, responsiveness, and CSS animations.
- `js/expression-parser.js`: converts user notation such as `2x2` into a safe
  mathematical function.
- `js/numerical-methods.js`: Trapezoidal Rule, Simpson's 1/3 Rule, Simpson's
  3/8 Rule, error calculation, reference calculation, and convergence data.
- `js/visualization.js`: SVG drawing for the main animation and convergence
  graph.
- `js/app.js`: application state, animation timing, UI updates, controls, and
  event listeners.

## Run the project

Open `index.html` in Chrome or Microsoft Edge.

## Important code locations

- Trapezoidal Rule: `js/numerical-methods.js`
- Simpson's 1/3 Rule: `js/numerical-methods.js`
- Simpson's 3/8 Rule: `js/numerical-methods.js`
- Main graph animation: `js/app.js` under **Main animation controller**
- SVG graph drawing: `js/visualization.js`
- Animated error and accuracy: `js/app.js` under
  **Animated result numbers and accuracy ring**
- Function parser: `js/expression-parser.js`


## Convergence behavior

The convergence graph and table never exceed the effective n used by the selected method. If Simpson’s rules adjust n, the adjusted value becomes the final convergence value.
