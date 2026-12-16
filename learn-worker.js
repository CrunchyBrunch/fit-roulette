// Tests learned taste off the main thread, so the screen never freezes.
// It receives choices and returns a verdict. It stores and sends nothing.
/* global importScripts, FitRouletteSignals */
importScripts(...["garments", "stylist", "signals"].map((name) => `./${name}.js${self.location.search}`));

self.onmessage = (event) => {
  self.postMessage({ run: event.data.run, taste: FitRouletteSignals.learnTaste(event.data) });
};
