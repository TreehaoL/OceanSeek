(() => {
  "use strict";
  const roundsKey="OceanSeek.board.rounds", bestKey="OceanSeek.best";
  const score=km=>Math.min(1000,Math.round(1000*km/2688.22));
  const validKm=km=>Number.isFinite(km)&&km>=0&&km<3000;
  const distance=km=>Math.round(km).toLocaleString("en-US")+" km";
  const dates=new Intl.DateTimeFormat("zh-CN",{
    month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false
  });
  let rounds=[],best=null,temporary=false;

  function read(){
    if(temporary)return;
    try{
      const km=Number(localStorage.getItem(bestKey));
      let saved=[];
      try{saved=JSON.parse(localStorage.getItem(roundsKey))}catch{}
      rounds=Array.isArray(saved)?saved.filter(r=>r&&validKm(r.km)&&
        Number.isSafeInteger(r.time)&&r.time>0&&r.time<8640000000000000)
        .slice(0,20).map(({time,km})=>({time,km,score:score(km)})):[];
      const max=Math.max(validKm(km)?km:0,...rounds.map(r=>r.km));
      best=max>0||rounds.length?{km:max,score:score(max)}:null;
    }catch{temporary=true}
  }
  function save(shots){
    if(shots.length!==3)return null;
    const km=Math.max(...shots.map(p=>p.shore.km));
    if(!validKm(km))return null;
    read();
    const round={time:Date.now(),km,score:score(km)};
    rounds=[round,...rounds].slice(0,20);
    if(!best||best.km<km)best={km,score:round.score};
    try{
      localStorage.setItem(roundsKey,JSON.stringify(rounds));
      localStorage.setItem(bestKey,String(best.km));
    }catch{temporary=true}
    return round;
  }

  const dialog=document.createElement("dialog");
  dialog.id="os-history";
  dialog.setAttribute("aria-labelledby","oh-title");
  dialog.innerHTML=`
    <div class="oh-top">
      <h2 id="oh-title">历史分数</h2>
      <button type="button">返回游戏 <span aria-hidden="true">×</span></button>
    </div>
    <div id="oh-best" hidden></div>
    <p id="oh-info"></p>
    <table hidden>
      <thead><tr><th>完成时间</th><th>本局分数</th><th>最远离岸</th></tr></thead>
      <tbody></tbody>
    </table>`;
  document.body.append(dialog);
  const summary=dialog.querySelector("#oh-best"), table=dialog.querySelector("table");
  const list=table.tBodies[0],info=dialog.querySelector("#oh-info");
  function open(push=true){
    read();
    summary.hidden=!best;
    if(best)summary.textContent="个人最佳　"+best.score+" 分 · "+distance(best.km);
    info.textContent=temporary?"浏览器存储不可用，记录仅在本页保留。":
      rounds.length?"当前浏览器保留最近 20 局，按完成时间排列。":"每局在海上选三个点，完成后自动记录分数。";
    list.replaceChildren();
    table.hidden=!rounds.length;
    for(const r of rounds){
      const row=list.insertRow();
      row.insertCell().textContent=dates.format(r.time);
      row.insertCell().textContent=r.score;
      row.insertCell().textContent=distance(r.km);
    }
    dialog.scrollTop=0;
    try{
      if(push&&!dialog.open)history.pushState({oceanHistory:true},"","#history");
      else history.replaceState(null,"","#history");
    }catch{}
    if(!dialog.open)dialog.showModal();
  }
  function close(){
    if(dialog.open)dialog.close();
  }
  dialog.querySelector("button").onclick=close;
  dialog.addEventListener("close",()=>{
    if(dialog.open||location.hash!=="#history")return;
    if(history.state?.oceanHistory)history.back();
    else history.replaceState(null,"","#explore");
  });
  read();
  window.OSHistory={save,open,close,get best(){return best}};
})();
