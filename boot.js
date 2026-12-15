(() => {
  "use strict";
  const stage = document.getElementById("stage");
  const downloads = new Map();
  function script(src) {
    if (!downloads.has(src)) {
      const item = document.createElement("script");
      item.async = false;
      item.src = src;
      const promise = new Promise((resolve, reject) => {
        item.onload = () => resolve();
        item.onerror = () => {
          downloads.delete(src);
          item.remove();
          reject(new Error(src));
        };
      });
      downloads.set(src, promise);
      document.head.append(item);
    }
    return downloads.get(src);
  }
  window.OSLoad = {script};

  // A printed code can open an article, receipt, or video with no map downloads.
  function lightRoute() {
    const url = new URL(location.href);
    const key = url.hash.slice(1) || url.searchParams.get("p") || "explore";
    const field = OSField.has(key), scores = key==="history" || key==="board";
    if (!field) OSField.close();
    if (!scores) OSHistory.close();
    if (key!=="recycle") OSRecycle.close();
    if (!field && !scores && key!=="recycle") {
      removeEventListener("hashchange", lightRoute);
      document.removeEventListener("close", onClose, true);
      delete stage.dataset.light;
      delete stage.dataset.ready;
      loadMap(key);
      return;
    }
    url.searchParams.delete("p");
    url.hash = scores ? "history" : key;
    history.replaceState(null, "", url);
    stage.dataset.light = "true";
    if (field) OSField.open(key);
    else if (scores) OSHistory.open(false);
    else OSRecycle.open();
    stage.dataset.ready = "true";
  }
  function onClose() {
    // Each dialog restores its own URL in its close listener, after capture.
    setTimeout(() => {
      if (stage.dataset.light && !document.querySelector("dialog[open]")) lightRoute();
    },0);
  }
  function loadMap(key) {
    const srcs = [
      "./geo/overview.js?v=1","./geo/geo.js?v=6","./geo/names.js","./geo/detail.js?v=6",
      "./globe/earth.js?v=6","./map.js?v=6","./islands-data.js?v=1","./islands.js?v=1",
      "./geo/solver.js?v=5"
    ];
    srcs.push("./geo/atlas.js?v=8","./survey.js?v=9","./app.js?v=17");
    Promise.all(srcs.map(script)).catch(() => {
      document.getElementById("panel").innerHTML =
        '<h1>海图加载中断</h1><button class="action" type="button">重新加载</button>';
      document.querySelector("#panel button").onclick=()=>location.reload();
    });
    if (["distribution","plastic"].includes(key)) script("./geo/months.js").catch(()=>{});
    if (["stations","circle"].includes(key)) script("./geo/surface-data.js").catch(()=>{});
  }
  addEventListener("hashchange",lightRoute);
  document.addEventListener("close",onClose,true);
  lightRoute();
})();
