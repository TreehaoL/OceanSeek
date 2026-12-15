(() => {
  "use strict";

  // Encode only the three private IPv4 ranges. The last digit detects mistyped codes.
  const blocks = [[0xc0a80000, 65536], [0xac100000, 1048576], [0x0a000000, 16777216]];
  const check = digits => [...digits].reduce((n, d, i) => n + Number(d) * (i % 2 ? 3 : 1), 0) % 10;
  function roomCode(url) {
    const {hostname, port} = new URL(url);
    if (port !== "8787" || !/^\d+(\.\d+){3}$/.test(hostname)) return "";
    const ip = hostname.split(".").reduce((n, part) => n * 256 + Number(part), 0);
    let offset = 0;
    for (const [base, size] of blocks) {
      if (ip >= base && ip < base + size) {
        const digits = String(ip - base + offset).padStart(5, "0");
        return digits + check(digits);
      }
      offset += size;
    }
    return "";
  }
  function address(code) {
    if (!/^\d{6,9}$/.test(code) || check(code.slice(0,-1)) !== Number(code.at(-1))) return "";
    let n = Number(code.slice(0,-1));
    for (const [base, size] of blocks) {
      if (n < size) {
        const ip = [24, 16, 8, 0].map(shift => (base + n) >>> shift & 255).join(".");
        const url = "http://" + ip + ":8787/";
        return roomCode(url) === code ? url : "";
      }
      n -= size;
    }
    return "";
  }
  function restore(payload) {
    if (payload.length > 160) return;
    const numbers = payload.split(",");
    if (numbers.length !== 6 || !numbers.every(n => /^-?\d{1,3}(\.\d{1,12})?$/.test(n))) return;
    const points = [0,2,4].map(i => ({lat:Number(numbers[i]), lon:Number(numbers[i+1])}));
    if (points.every(p => Math.abs(p.lat)<=90 && Math.abs(p.lon)<=180)) OSBoard.importRound(points);
  }
  window.OSClassroom = {roomCode, address, restore};
  if (!window.OSBoard || OSBoard.classroom) return;

  const dialog = document.createElement("dialog");
  dialog.id = "os-join";
  dialog.setAttribute("aria-labelledby","oj-title");
  dialog.innerHTML = '<button class="oj-close" aria-label="关闭">×</button>' +
    '<h2 id="oj-title">加入课堂榜</h2>' +
    '<p>连上和投屏电脑相同的 Wi-Fi，输入大屏上的课堂码。</p>' +
    '<form><input aria-label="课堂码" placeholder="课堂码" inputmode="numeric" autocomplete="off" maxlength="11" required>' +
    '<label hidden><input type="checkbox" checked>带上最近一局的三个落点</label>' +
    '<output aria-live="polite"></output><button type="submit">进入课堂</button></form>';
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  const code = form.querySelector("input");
  const label = form.querySelector("label");
  let recent = null;
  function destination() {
    return address(code.value.replace(/[\s-]/g, ""));
  }
  code.oninput = () => {
    const url = destination();
    form.querySelector("output").textContent = url ? "投屏电脑 " + new URL(url).host : "";
  };
  form.onsubmit = event => {
    event.preventDefault();
    let url = destination();
    if (!url) {
      form.querySelector("output").textContent = "请核对大屏上的课堂码。";
      code.focus();
      return;
    }
    if (recent && label.querySelector("input").checked) {
      const parts = recent.flatMap(p => [p.lat, p.lon]).map(x => Number(x).toFixed(9));
      url += "#round=" + parts.join(",");
    }
    location.assign(url);
  };
  dialog.querySelector(".oj-close").onclick = () => dialog.close();
  document.addEventListener("click", event => {
    if (!event.target.closest("[data-join-class]")) return;
    event.preventDefault();
    recent = OSBoard.latest();
    label.hidden = !recent;
    form.reset();
    form.querySelector("output").textContent = "";
    dialog.showModal();
    code.focus();
  });
})();
