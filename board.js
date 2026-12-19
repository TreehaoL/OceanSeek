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
  let latest=null;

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
    latest={score:round.score,points:shots.map(({lat,lon})=>({lat,lon}))};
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
    <section id="oh-personal">
      <div id="oh-best" hidden></div>
      <p id="oh-info"></p>
      <table hidden>
        <thead><tr><th>完成时间</th><th>本局分数</th><th>最远离岸</th></tr></thead>
        <tbody></tbody>
      </table>
    </section>
    <section id="ob-class" hidden>
      <p>同一浏览器只保留最高分，同分并列。</p>
      <form id="ob-form" hidden>
        <label for="ob-name"></label>
        <div><input id="ob-name" maxlength="12" required autocomplete="off" placeholder="昵称，最多 12 字">
        <button type="submit">提交分数</button></div>
        <p>提交时发送本局三个落点，榜上显示昵称、分数和最远离岸距离。</p>
      </form>
      <div class="ob-tools"><output id="ob-status" role="status"></output><button id="ob-refresh">刷新</button></div>
      <table id="ob-table" hidden>
        <thead><tr><th>名次</th><th>昵称</th><th>分数</th><th>离岸距离</th></tr></thead>
        <tbody></tbody>
      </table>
      <button type="button" id="ob-remove" hidden>撤回我的上榜记录</button>
    </section>
    <div class="ob-tools" id="ob-links">
      <button id="ob-switch"></button><a href="./screen.html" target="_blank" rel="noopener">打开投屏页 ↗</a>
    </div>`;
  document.body.append(dialog);
  const summary=dialog.querySelector("#oh-best"), table=dialog.querySelector("table");
  const list=table.tBodies[0],info=dialog.querySelector("#oh-info");
  function showPersonal(){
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
  }

  const el=id=>dialog.querySelector("#"+id);
  const form=el("ob-form"),name=el("ob-name"),ranks=el("ob-table"),status=el("ob-status");
  const refresh=el("ob-refresh"),submit=form.querySelector("button");
  el("ob-links").hidden=!OSBoard.enabled;
  dialog.querySelector("a").hidden=OSBoard.local;
  let busy=false, savedToken, submitted=null;
  const remove=el("ob-remove");
  const prefix="OceanSeek.board."+(OSBoard.local?"lan.":"online.");
  try{
    name.value=localStorage.getItem(prefix+"name")||"";
    remove.hidden=!name.value;
  }catch{}
  function player(){
    if(savedToken)return savedToken;
    try{savedToken=localStorage.getItem(prefix+"player")}catch{}
    if(!/^[a-f0-9]{64}$/.test(savedToken)){
      const bytes=crypto.getRandomValues(new Uint8Array(32));
      savedToken=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
      try{localStorage.setItem(prefix+"player",savedToken)}catch{}
    }
    return savedToken;
  }
  function updateForm(){
    form.hidden=!latest;
    if(latest)form.querySelector("label").textContent="最近一局 "+latest.score+" 分 · 输入昵称上榜";
    submit.disabled=busy||submitted===latest;
    submit.textContent=submitted&&submitted===latest?"已提交":"提交分数";
    refresh.disabled=busy;
    remove.disabled=busy;
    name.disabled=submit.disabled;
  }
  async function sync(round,withdraw=false){
    if(busy)return;
    const nickname=name.value.trim();
    if(round&&!nickname){status.textContent="请先填写昵称。";name.focus();return}
    busy=true;
    updateForm();
    status.textContent=withdraw?"正在撤回…":round?"正在复算离岸距离…":"正在读榜…";
    try{
      const data=withdraw?await OSBoard.request("DELETE",{token:player()}):
        round?await OSBoard.request("POST",{name:nickname,points:round.points,token:player()}):
        await OSBoard.request();
      if(withdraw){
        submitted=null;
        remove.hidden=true;
        try{localStorage.removeItem(prefix+"name")}catch{}
      }else if(round){
        submitted=round;
        remove.hidden=false;
        try{localStorage.setItem(prefix+"name",nickname)}catch{}
      }
      OSBoard.render(ranks.tBodies[0],data.entries);
      ranks.hidden=!data.total;
      let note=data.total?data.total+" 人上榜"+(data.total>200?" · 显示前 200 人":""):"还没人上榜，完成一局后可提交。";
      if(round&&data.me)note="已上榜 · 第 "+data.me.rank+" 名 · 最佳 "+data.me.score+" 分";
      if(withdraw)note="已撤回，个人历史已保留。";
      status.textContent=note;
    }catch(error){
      status.textContent=/[\u4e00-\u9fff]/.test(error.message)?error.message:
        withdraw?"撤回未确认，请重试。":round?"提交未确认，可重试。个人历史已保留。":"读榜失败，请刷新重试。";
    }finally{busy=false;updateForm()}
  }
  form.onsubmit=e=>{e.preventDefault();if(latest&&latest!==submitted)sync(latest)};
  refresh.onclick=()=>sync();
  remove.onclick=()=>{
    if(confirm("撤回这个浏览器在课堂榜上的最高分？个人历史会保留。"))sync(null,true);
  };
  el("ob-switch").onclick=()=>open(false,el("ob-class").hidden?"board":"history");
  function open(push=true,key="history"){
    const board=OSBoard.enabled&&key==="board";
    const hash=board?"#board":"#history";
    el("oh-personal").hidden=board;
    el("ob-class").hidden=!board;
    el("oh-title").textContent=board?"课堂排行榜":"历史分数";
    el("ob-switch").textContent=board?"查看个人历史":"查看课堂榜";
    if(board){updateForm();sync()}
    else showPersonal();
    dialog.scrollTop=0;
    try{
      if(push&&!dialog.open)history.pushState({oceanHistory:true},"",hash);
      else history.replaceState(history.state,"",hash);
    }catch{}
    if(!dialog.open)dialog.showModal();
  }
  function close(){
    if(dialog.open)dialog.close();
  }
  dialog.querySelector("button").onclick=close;
  dialog.addEventListener("close",()=>{
    if(dialog.open||!["#history","#board"].includes(location.hash))return;
    if(history.state?.oceanHistory)history.back();
    else history.replaceState(null,"","#explore");
  });
  read();
  window.OSHistory={save,open,close,get best(){return best}};
})();
