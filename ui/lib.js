// Rejestr pomocników z app.js (żeby nowe komponenty UI nie importowały app.js cyklicznie).
// app.js wypełnia go na końcu pliku: Object.assign(L, { txTotal, lineVal, ... }).
export const L = {};
