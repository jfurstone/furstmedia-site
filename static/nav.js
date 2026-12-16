// Drop-down menus: hover on desktop (CSS), plus click/tap and keyboard for everyone.
(function () {
  var bar = document.querySelector(".menubar");
  if (!bar) return;
  var tops = bar.querySelectorAll(".top");

  function closeAll(except) {
    tops.forEach(function (t) {
      if (t !== except) { t.setAttribute("aria-expanded", "false"); t.parentNode.classList.remove("open"); }
    });
  }

  tops.forEach(function (t) {
    t.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = t.getAttribute("aria-expanded") === "true";
      closeAll(t);
      t.setAttribute("aria-expanded", open ? "false" : "true");
      t.parentNode.classList.toggle("open", !open);
      if (!open) { var first = t.parentNode.querySelector(".drop a"); if (first && e.detail === 0) first.focus(); }
    });
    t.parentNode.addEventListener("keydown", function (e) {
      var links = Array.prototype.slice.call(t.parentNode.querySelectorAll(".drop a"));
      var i = links.indexOf(document.activeElement);
      if (e.key === "Escape") { closeAll(); t.focus(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); if (!t.parentNode.classList.contains("open")) t.click(); else links[Math.min(i + 1, links.length - 1)].focus(); }
      else if (e.key === "ArrowUp" && i > 0) { e.preventDefault(); links[i - 1].focus(); }
    });
  });

  document.addEventListener("click", function () { closeAll(); });

  var toggle = bar.querySelector(".menu-toggle");
  if (toggle) toggle.addEventListener("click", function (e) {
    e.stopPropagation();
    var open = bar.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
})();
