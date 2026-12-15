(() => {
  "use strict";
  const classroom=document.documentElement.hasAttribute("data-classroom");
  const prefix="OceanSeek.board.";
  const kmText=km=>Math.round(km).toLocaleString("en-US")+" km";
  const score=km=>Math.min(1000,Math.round(1000*km/2688.22));
  const validName=name=>typeof name==="string"&&name.length<=12&&
    /^[A-Za-z0-9\u4e00-\u9fff_-]+(?: [A-Za-z0-9\u4e00-\u9fff_-]+)*$/.test(name);
  const integer=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
  const validEntry=e=>e&&integer(e.rank,1)&&validName(e.name)&&integer(e.km)&&
    integer(e.score)&&e.score<=1000;
  const validPoints=points=>Array.isArray(points)&&points.length===3&&points.every(p=>p&&
    Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180);
  const validRound=r=>r&&integer(r.time,1)&&r.time<8640000000000000&&validPoints(r.points)&&
    Number.isFinite(r.km)&&r.km>=0&&r.km<3000&&r.score===score(r.km);
  let temporary=false;
  function load(key,fallback){
    try{
      const data=localStorage.getItem(prefix+key);
      return data?JSON.parse(data):fallback;
    }catch{return fallback}
  }
  function store(key,value){
    try{localStorage.setItem(prefix+key,JSON.stringify(value))}
    catch{temporary=true}
  }
  function token(){
    const key=prefix+"token";
    try{
      let id=localStorage.getItem(key);
      if(!/^[0-9a-f]{64}$/.test(id)){
        const bytes=crypto.getRandomValues(new Uint8Array(32));
        id=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
        localStorage.setItem(key,id);
      }
      return id;
    }catch{throw new Error("请允许浏览器保存匿名编号，再提交分数。")}
  }
  let rounds=[],me=null,selected=null,tab="rank",pending=null,board=null;
  const offline=new Map();
  function syncLocal(){
    if(temporary)return;
    const history=load("rounds",[]), mine=classroom&&load("me",null);
    rounds=Array.isArray(history)?history.filter(validRound).slice(0,20):[];
    me=validEntry(mine)?mine:null;
  }
  function save(shots){
    const points=shots.map(({lat,lon})=>({lat,lon}));
    const km=Math.max(...shots.map(p=>p.shore.km));
    const round={time:Date.now(),points,km,score:score(km),sent:false};
    if(!validRound(round))return null;
    syncLocal();
    rounds=[round,...rounds].slice(0,20);
    store("rounds",rounds);
    return round;
  }
  function latest(){
    syncLocal();
    return rounds[0]?.points.map(({lat,lon})=>({lat,lon}))||null;
  }
  function measure(points){
    if(!validPoints(points))return null;
    const shots=points.map(({lat,lon})=>({lat,lon,shore:OSGeo.query(lat,lon)}));
    return shots.some(p=>p.shore.land||!Number.isFinite(p.shore.km))?null:shots;
  }
  function importRound(points){
    if(pending?.post)return false;
    const shots=measure(points);
    const round=shots&&save(shots);
    if(!round)return false;
    open("submit",round);
    return true;
  }

  const dialog=document.createElement("dialog");
  dialog.id="os-board";
  dialog.setAttribute("aria-labelledby","ob-title");
  dialog.innerHTML=`
    <div class="ob-top">
      <h2 id="ob-title">寻海分数榜</h2>
      <button type="button" id="ob-close">返回游戏 <span aria-hidden="true">×</span></button>
    </div>
    <div class="ob-tabs">
      <button type="button" id="ob-rank-tab">${classroom?"课堂榜":"本机榜"}</button>
      <button type="button" id="ob-history-tab">我的分数</button>
      ${classroom?'<button type="button" id="ob-refresh">刷新</button>':
        '<button type="button" data-join-class>加入课堂</button>'}
    </div>
    <div id="ob-local" hidden>浏览器存储不可用，记录仅在本页保留。</div>
    <div id="ob-message" role="status" aria-live="polite" hidden></div>
    <div id="ob-person" hidden></div>
    <section id="ob-submit" hidden>
      <p class="ob-caption">选中的一局</p>
      <div id="ob-result"></div>
      <form id="ob-form" novalidate>
        <label for="ob-name">上榜昵称</label>
        <input id="ob-name" maxlength="12" autocomplete="off" spellcheck="false" required
          placeholder="输入昵称" aria-describedby="ob-name-rule">
        <p id="ob-name-rule">1–12 个汉字、字母、数字、下划线或短横线，词间可留一个空格。</p>
        ${classroom?
          '<p>确认后把昵称、三个落点和匿名编号发给课堂电脑。</p><p>同一浏览器取最高分，昵称以最近一次提交为准。</p>':
          '<p>本机榜仅此浏览器可见，同名保留最高分。</p>'}
        <div class="ob-send-row">
          <button id="ob-send" type="submit"></button>
          <button id="ob-copy" type="button">复制分数</button>
        </div>
        <p id="ob-copy-status" role="status" hidden></p>
        <textarea id="ob-share" rows="3" readonly hidden aria-label="可手动复制的分数码"></textarea>
      </form>
    </section>
    <section id="ob-rank">
      <p id="ob-count"></p>
      <table hidden>
        <thead><tr><th>名次</th><th>昵称</th><th>分数</th><th>最佳离岸</th></tr></thead>
        <tbody id="ob-entries"></tbody>
      </table>
      <details id="ob-import">
        <summary>汇总分数</summary>
        <p>在“我的分数”选一局，填昵称后点“复制分数”，发到班群。把多人的消息一起粘贴到这里。</p>
        <textarea id="ob-chat" rows="3" maxlength="100000" autocomplete="off" spellcheck="false"
          aria-label="粘贴分数码或班群消息" placeholder="粘贴一条或多条分数码"></textarea>
        <p>本机只读取分数码，按落点重新计分，同名取最高分。聊天内容不保存，汇总结果仅留在此浏览器。</p>
        <div class="ob-send-row">
          <button type="button" id="ob-merge">合并到本机榜</button>
          <button type="button" id="ob-clear" hidden>清空本机榜</button>
        </div>
        <p id="ob-merged" role="status"></p>
        <table hidden>
          <caption id="ob-offline-count">本机榜</caption>
          <thead><tr><th>名次</th><th>昵称</th><th>分数</th><th>最佳离岸</th></tr></thead>
          <tbody id="ob-offline"></tbody>
        </table>
      </details>
    </section>
    <section id="ob-history" hidden>
      <p>此浏览器保留最近 20 局。${classroom?"选择一局，确认后才会上榜。":"选择一局，可保存到本机榜或复制分数。"}</p>
      <div id="ob-logs"></div>
    </section>
    <p id="ob-rules">每局取三次落点中最远的一次。离岸约 2,688 公里得满分 1,000 分，同分并列。</p>`;
  document.body.append(dialog);
  const $=id=>dialog.querySelector("#ob-"+id);
  if(!classroom)$("entries").closest("table").before($("import"));
  const element=(tag,text)=>{
    const node=document.createElement(tag);
    node.textContent=text;
    return node;
  };
  function message(text="",error=false){
    $("message").textContent=text;
    $("message").hidden=!text;
    $("message").classList.toggle("ob-error",error);
  }
  function personal(fresh=false){
    $("person").hidden=!me;
    if(!me)return;
    $("person").replaceChildren(
      element("div",me.name+" · 最高 "+me.score+" 分 · "+kmText(me.km)),
      element("strong",(fresh?"":"上次提交时 ")+"第 "+me.rank+" 名")
    );
  }
  function ranking(){
    if(!classroom)return offlineTable();
    const table=$("entries").closest("table");
    table.hidden=!board?.entries.length;
    $("entries").replaceChildren();
    $("count").textContent=!board?"":board.total?
      "共 "+board.total+" 人上榜"+(board.total>board.entries.length?"，显示前 "+board.entries.length+" 条":""):
      "还没有人上榜。完成三次选点，就能提交分数。";
    if(board)rows($("entries"),board.entries);
  }
  function rows(target,entries){
    target.replaceChildren();
    for(const item of entries){
      const row=document.createElement("tr");
      for(const value of [item.rank,item.name,item.score,kmText(item.km)]){
        row.append(element("td",value));
      }
      target.append(row);
    }
  }
  function loadOffline(){
    if(temporary)return;
    const list=load("offline",[]);
    offline.clear();
    if(Array.isArray(list))for(const item of list){
      if(validEntry(item))offline.set(item.name,item);
    }
  }
  function offlineTable(saveChanges=false){
    if(!saveChanges)loadOffline();
    const list=[...offline.values()].sort((a,b)=>b.score-a.score||b.km-a.km||a.name.localeCompare(b.name));
    list.forEach((item,i)=>{
      item.rank=i&&list[i-1].score===item.score?list[i-1].rank:i+1;
    });
    if(saveChanges)store("offline",list);
    const target=$(classroom?"offline":"entries");
    rows(target,list);
    if(classroom)$("offline-count").textContent="本机榜 · "+list.length+" 人";
    else $("count").textContent=list.length?"本机共 "+list.length+" 人，同名保留最高分。":
      "完成一局后，可以把分数存到本机榜。";
    target.closest("table").hidden=$("clear").hidden=!list.length;
    $("clear").textContent="清空本机榜";
    $("local").hidden=!temporary;
  }
  function addBest(name,points){
    const shots=measure(points);
    if(!shots)return false;
    const km=Math.max(...shots.map(p=>p.shore.km));
    const item={name,score:score(km),km:Math.round(km)};
    const best=offline.get(name);
    if(!best||best.score<item.score||(best.score===item.score&&best.km<item.km))offline.set(name,item);
    return true;
  }
  function saveLocal(name,round){
    loadOffline();
    if(!validRound(round)||!addBest(name,round.points)){
      message("请从我的分数里重新选择一局。",true);
      return;
    }
    store("nickname",name);
    offlineTable(true);
    show("rank");
    const best=offline.get(name);
    message(name+" · 最高 "+best.score+" 分 · 本机第 "+best.rank+" 名");
  }
  function merge(){
    message();
    loadOffline();
    const text=$("chat").value;
    $("chat").value="";
    let count=0;
    // Only parse the versioned code. Recompute the result from the original
    // coordinates, never from the score or the sender shown in a chat log.
    for(const [,name,coords] of text.matchAll(/\[OS1\|([^\]\r\n|]{1,12})\|([\deE.,+|\-]{1,168})\]/g)){
      if(!validName(name))continue;
      const pairs=coords.split("|");
      if(pairs.length!==3||pairs.some(s=>!/^[-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?,[-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?$/i.test(s)))continue;
      const points=pairs.map(pair=>{
        const [lat,lon]=pair.split(",").map(Number);
        return {lat,lon};
      });
      if(addBest(name,points))count++;
    }
    offlineTable(true);
    $("merged").textContent=count?"已复算 "+count+" 条分数码。":"未找到有效的分数码，请粘贴含 [OS1|…] 的完整消息。";
  }
  function copyFeedback(text=""){
    $("copy-status").hidden=!text;
    $("copy-status").textContent=text;
    $("share").hidden=true;
    $("share").value="";
  }
  async function copyResult(){
    const round=selected,name=$("name").value;
    if(!validName(name)||!validRound(round)){
      $("name").setAttribute("aria-invalid","true");
      $("name").focus();
      copyFeedback("请先填好昵称。");
      return;
    }
    store("nickname",name);
    const coords=round.points.map(({lat,lon})=>lat+","+lon).join("|");
    const text="寻海 · "+name+" · "+round.score+" 分 · 最远 "+kmText(round.km)+"\n[OS1|"+name+"|"+coords+"]";
    try{
      await navigator.clipboard.writeText(text);
      if(selected===round)copyFeedback("已复制昵称、分数和三个游戏落点，可以发到班群。");
    }catch{
      if(selected!==round)return;
      copyFeedback("请长按或按 Ctrl+C 复制下方内容。");
      $("share").value=text;
      $("share").hidden=false;
      $("share").focus();
      $("share").select();
    }
  }
  function logs(){
    const list=$("logs");
    list.replaceChildren();
    if(!rounds.length){
      list.append(element("p","还没有完成的对局。回到游戏，确认三个海上落点就会自动保存。"));
      return;
    }
    const fmt=new Intl.DateTimeFormat("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false});
    for(const round of rounds){
      const row=document.createElement("div");
      const detail=element("div",round.score+" 分 · "+kmText(round.km));
      const status=classroom?(round.sent?" · 已提交":" · 仅本机"):"";
      detail.append(element("small",fmt.format(round.time)+status));
      const button=element("button",classroom?(round.sent?"重新提交":"提交分数"):"保存分数");
      button.onclick=()=>show("submit",round);
      row.append(detail,button);
      list.append(row);
    }
  }
  function busy(){
    const sending=pending?.post===true;
    $("send").disabled=$("name").disabled=$("rank-tab").disabled=$("history-tab").disabled=sending;
    if(classroom)$("refresh").disabled=!!pending;
    $("send").textContent=classroom?(sending?"正在提交…":"确认上榜"):"保存到本机榜";
  }
  function cancelRead(){
    if(pending&&!pending.post){
      pending.abort.abort();
      pending=null;
    }
  }
  function show(page,round=null){
    if(pending?.post)return;
    cancelRead();
    tab=page;
    selected=round;
    for(const key of ["rank","history","submit"])$(key).hidden=key!==page;
    $("rank-tab").setAttribute("aria-pressed",page==="rank");
    $("history-tab").setAttribute("aria-pressed",page!=="rank");
    if(classroom)$("refresh").hidden=page!=="rank";
    $("local").hidden=!temporary;
    dialog.scrollTop=0;
    message();
    copyFeedback();
    $("import").open=false;
    $("chat").value="";
    $("merged").textContent="";
    busy();
    personal();
    if(page==="history")logs();
    if(page==="rank")ranking();
    if(page==="submit"){
      $("result").textContent=round.score+" 分 · 最远 "+kmText(round.km);
      const lastName=load("nickname","");
      $("name").value=validName(lastName)?lastName:(me?.name||"");
      $("name").removeAttribute("aria-invalid");
    }
  }
  async function request(post=false,quiet=false){
    if(pending)return;
    const round=selected, name=$("name").value;
    if(post&&!validName(name)){
      message("请按下方规则填写昵称。",true);
      $("name").setAttribute("aria-invalid","true");
      $("name").focus();
      return;
    }
    if(!classroom){
      if(post)saveLocal(name,round);
      return;
    }
    const job={post,abort:new AbortController()};
    pending=job;
    busy();
    if(!quiet)message(post?"正在提交分数…":"正在更新排行榜…");
    const timer=setTimeout(()=>job.abort.abort(),10000);
    try{
      const options={credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:job.abort.signal};
      if(post){
        if(!validRound(round))throw new Error("请从我的分数里重新选择一局。");
        const points=round.points.map(({lat,lon})=>({lat,lon}));
        options.method="POST";
        options.headers={"Content-Type":"application/json"};
        options.body=JSON.stringify({token:token(),name,points});
      }
      const response=await fetch(location.origin+"/api/board",options);
      const data=await response.json().catch(()=>null);
      if(pending!==job)return;
      if(!response.ok||data?.error){
        throw new Error(typeof data?.error==="string"?data.error.slice(0,160):"排行榜服务暂时不可用。");
      }
      if(!integer(data?.total)||!Array.isArray(data.entries)||!data.entries.every(validEntry)||
         (post&&!validEntry(data.me)))throw new Error("排行榜返回的数据格式有误。");
      board=data;
      if(post){
        syncLocal();
        me=data.me;
        store("me",me);
        store("nickname",name);
        const saved=rounds.find(r=>r.time===round.time);
        if(saved)saved.sent=true;
        store("rounds",rounds);
        pending=null;
        show("rank");
        personal(true);
        message("已提交。榜上保留你在此浏览器的最高分。");
      }else{
        const current=me&&board.entries.find(e=>e.name===me.name&&e.score===me.score&&e.km===me.km);
        if(current){
          me=current;
          store("me",me);
        }
        personal(!!current);
        ranking();
        message();
      }
    }catch(error){
      if(pending!==job)return;
      const reason=job.abort.signal.aborted?"请求超时。":
        error instanceof TypeError?"暂时连不上排行榜。":error.message;
      message(reason+(post?" 本局已留在本机，可重试或复制分数发到班群。":
        (board?" 显示上次结果。":"")+" 可刷新重试，或用下方“汇总分数”生成本机榜。"),true);
    }finally{
      clearTimeout(timer);
      if(pending===job)pending=null;
      busy();
    }
  }
  function open(page="rank",round=null,push=true){
    syncLocal();
    if(!pending?.post)show(page,round);
    if(!dialog.open){
      try{
        if(push)history.pushState({oceanBoard:true},"","#board");
        else history.replaceState(null,"","#board");
      }catch{}
      dialog.showModal();
    }
    if(classroom&&tab==="rank")request();
  }
  function close(){
    if(dialog.open)dialog.close();
  }
  dialog.addEventListener("close",()=>{
    if(dialog.open)return;
    cancelRead();
    $("chat").value="";
    copyFeedback();
    if(location.hash!=="#board")return;
    if(history.state?.oceanBoard)history.back();
    else history.replaceState(null,"","#explore");
  });
  $("close").onclick=close;
  $("rank-tab").onclick=()=>{show("rank");if(classroom)request()};
  $("history-tab").onclick=()=>{syncLocal();show("history")};
  if(classroom){
    $("refresh").onclick=()=>request();
    setInterval(()=>{
      if(dialog.open&&tab==="rank"&&!document.hidden&&!$("import").open)request(false,true);
    },8000);
  }
  $("name").oninput=()=>{
    $("name").removeAttribute("aria-invalid");
    copyFeedback();
    if(validName($("name").value))store("nickname",$("name").value);
  };
  $("copy").onclick=copyResult;
  $("import").ontoggle=()=>{
    if($("import").open)offlineTable();
    else $("chat").value="";
  };
  $("merge").onclick=merge;
  $("clear").onclick=()=>{
    if(!confirm("清空本机榜？个人记录会保留。"))return;
    message();
    offline.clear();
    offlineTable(true);
    $("merged").textContent="本机榜已清空。";
  };
  $("form").onsubmit=e=>{e.preventDefault();request(true)};
  window.OSBoard = {classroom,save,open,close,latest,importRound};
})();
