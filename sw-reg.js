/* Rejestracja service workera (wyniesiona z inline <script>, żeby CSP mogło zabronić skryptów inline). */
(function () {
  if (!("serviceWorker" in navigator)) return;
  var inKlient = /\/klient\/?/.test(location.pathname);
  var url = inKlient ? "../sw.js" : "sw.js";
  var opts = inKlient ? { scope: "../" } : undefined;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register(url, opts).catch(function (e) { console.warn("SW:", e); });
  });
})();
