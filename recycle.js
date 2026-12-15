(() => {
  "use strict";
  const items = [
    {name:"塑料瓶", unit:"只", rate:"2 角 / 只", cents:20, count:5},
    {name:"旧渔网", unit:"公斤", rate:"5 元 / 公斤", cents:500, count:1}
  ];
  const dialog = document.createElement("dialog");
  dialog.id = "os-recycle";
  dialog.setAttribute("aria-labelledby","os-recycle-title");
  dialog.innerHTML = `
    <div class="rc-location">浙江台州　·　大陈岛</div>
    <h2 id="os-recycle-title">台州回收点</h2>
    <p>把捡来的瓶子和旧渔网送到“小蓝之家”，算算这趟能卖多少钱。</p>
    <div class="rc-items">${items.map((item,i)=>`
      <div class="rc-row" role="group" aria-label="${item.name}">
        <div>${item.name}<small>${item.rate}</small></div>
        <button type="button" data-index="${i}" data-step="-1" aria-label="${item.name}减少一${item.unit}">−</button>
        <span class="rc-count"><b></b>${item.unit}</span>
        <button type="button" data-index="${i}" data-step="1" aria-label="${item.name}增加一${item.unit}">+</button>
      </div>`).join("")}</div>
    <div class="rc-total">回收收入 <output aria-live="polite" aria-atomic="true"></output></div>
    <p class="rc-note">按<a href="https://lw.news.cn/20250616/74b220c9d82d42b7b820d26c464df886/c.html" target="_blank" rel="noopener noreferrer">《瞭望》2025 年报道</a>中的当地回收价估算。回收的塑料加工后卖给厂家，部分收益回到收集者手里。</p>
    <button type="button" class="rc-return">返回寻海</button>`;
  const rows = dialog.querySelectorAll(".rc-row");
  const amount = dialog.querySelector("output");
  function update() {
    let sum = 0;
    items.forEach(({count,cents},i)=>{
      rows[i].querySelector("b").textContent = count;
      rows[i].querySelector('[data-step="-1"]').disabled = count === 0;
      rows[i].querySelector('[data-step="1"]').disabled = count === 999;
      sum += count*cents;
    });
    amount.value = (sum/100).toFixed(2)+" 元";
  }
  function returnToMap() {
    if (!dialog.open && location.hash === "#recycle") {
      history.replaceState(history.state,"","#explore");
    }
  }
  function close() {
    if (dialog.open) dialog.close();
    returnToMap();
  }
  dialog.querySelector(".rc-return").onclick = close;
  dialog.querySelector(".rc-items").onclick = event=>{
    const button = event.target.closest("button[data-step]");
    if (!button || button.disabled) return;
    items[button.dataset.index].count += Number(button.dataset.step);
    update();
  };
  dialog.addEventListener("close",returnToMap);
  dialog.addEventListener("click",event=>{
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX<box.left || event.clientX>box.right ||
        event.clientY<box.top || event.clientY>box.bottom) close();
  });
  function open() {
    if (dialog.open) return;
    if (!dialog.isConnected) document.body.append(dialog);
    update();
    dialog.showModal();
  }
  window.OSRecycle = {open,close};
})();
