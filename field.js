(() => {
  "use strict";
  const noaa="https://www.fisheries.noaa.gov/feature-story/prey-size-plastics-are-invading-larval-fish-nurseries";
  const art=(alt,content)=>'<svg class="fn-art" role="img" aria-label="'+alt+'" viewBox="0 0 330 114">'+content+'</svg>';
  const artLabel=(x,y,text)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle">'+text+'</text>';

  const boat=art("示意图：渔船带着废旧渔网回到港口",[
    '<circle cx="247" cy="36" r="20" fill="#efae6b" stroke="none"/>',
    '<path fill="#134158" stroke="none" d="M0 67l22-11 14 4 18-12 27 19h108l30-15 23 6 18-11 15 4 20-11 35 16v22H0Z"/>',
    '<path stroke="#5b8ba3" stroke-width="1" d="M0 74h330M0 82h64m184 0h41m-17 7h58M8 96h50m25 7h35m105-4h33m-69 8h17m-55-5h20"/>',
    '<path d="M61 37q6-5 11 1 3-7 10-6m-42 13q4-3 8 0 2-5 8-4M175 72V12h-7m7 6 36 50m-36-48-29 30m32-23h7"/>',
    '<path fill="#17475a" d="M98 72V46h49v26m-55-26h60m-40-1v-7h20v7m-9-7V18h5"/>',
    '<path fill="#081e32" d="M100 59h46M118 47v12m13-12v12M76 73l6-10 16 11m44-6h17v7"/>',
    '<path stroke="#ffbc78" fill="#78563c" d="M166 75q-1-10 11-11 9-10 18-3 15-1 18 14Z"/>',
    '<path stroke="#ffcf9e" stroke-width="1" d="m171 74 13-14m-2 14 13-13m-1 13 10-11m-25 0 11 12m0-15 14 15"/>',
    '<path fill="#216371" d="M54 66q77 14 178 4l-14 24H80Q61 82 54 66Z"/>',
    '<path stroke="#a1f5e7" d="M67 82q68 9 158 1m-166 11h181"/><path stroke="#6c9eb0" d="M287 100V57m14 43V57m-23 9h52m-52 6h52"/>'
  ].join(""));

  const filters=art("三种网孔，依次为 500、100、30 微米。研究分析中间一层截留的颗粒。",
    [500,100,30].map((n,i)=>{
      const x=57+108*i,step=[14,7,3][i],color=i===1?"#ffbc78":"#82bccc";
      return '<defs><pattern id="fn-m'+i+'" width="'+step+'" height="'+step+'" patternUnits="userSpaceOnUse">'+
        '<path stroke="'+color+'" stroke-width="1" d="M0 '+step+'V0h'+step+'"/></pattern></defs>'+
        '<circle cx="'+x+'" cy="43" r="32" fill="url(#fn-m'+i+')" stroke="'+color+'"/>'+
        '<circle cx="'+x+'" cy="43" r="35" stroke="'+color+'"/>'+
        artLabel(x,101,n+" μm");
    }).join("")+
    '<g fill="#ffbc78" stroke="none"><path d="M145 32l8-5 5 7-8 3zm27 21 9-6 2 11-8 2z"/><circle cx="158" cy="61" r="4"/></g>');

  const tray=art("示意图：浅盘中斑点小鱼身边漂着塑料碎片和细丝",[
    '<rect x="10" y="4" width="310" height="106" rx="16" fill="#0c3249" stroke="#517b93"/>',
    '<rect x="15" y="9" width="300" height="96" rx="12" stroke="#3c6278"/>',
    '<g stroke="#5394a4" stroke-width=".9"><path d="M34 26q19 15 22 1t20-3M226 85q-8-19 8-14t18 12M56 89q-7 6-17 1m237-50q13 5 18-4"/>',
    '<circle cx="260" cy="50" r="4"/><circle cx="78" cy="79" r="3"/><circle cx="117" cy="22" r="4"/><circle cx="71" cy="43" r="2"/></g>',
    '<g fill="#ffbc78" stroke="none"><path d="M40 59l7-4 3 11-10-2zm178-33 13-5 2 8-8 3zm63 49 9-6 6 7-6 6-10-1zm-139 9 7-2 1 7-5 3z"/><circle cx="248" cy="94" r="3"/></g>',
    '<path stroke="#ffbc78" d="M98 93q9-15 16-3t13-5M254 26q10 13 24-5"/>',
    '<g transform="rotate(-7 160 55)"><path fill="#1b6476" d="M190 53q27-21 30-15 4 15-2 34-5 3-28-11M126 44l22-25 8 17 17-12 8 20M145 66l13 16 23-14"/>',
    '<path fill="#61b8b5" d="M92 56q25-27 55-22 29 2 52 20v7q-36 17-62 10-30-4-45-15Z"/>',
    '<circle cx="118" cy="50" r="7" fill="#041929"/><circle cx="116" cy="48" r="1.6" fill="#fff" stroke="none"/>',
    '<path stroke="#124054" d="M127 44q8 11-2 17m12-8 17-5-5 12Z"/>',
    '<path stroke="#124054" stroke-width="5" stroke-dasharray=".3 10" d="M140 41l30 6m-10 7 26 4m-51 5 34 2"/></g>'
  ].join(""));

  const phone=art("示意图：一款手机壳使用约 8.4 克海洋塑料，相当于五个瓶盖的重量。",
    '<g transform="rotate(-12 63 57)"><rect x="36" y="10" width="54" height="95" rx="10" fill="#125365"/>'+
    '<rect x="41" y="15" width="22" height="23" rx="6" fill="#062338"/><circle cx="48" cy="22" r="4"/>'+
    '<circle cx="56" cy="30" r="4"/><path d="M44 67q5-6 10-1t10-1 12 1m-29 8q5-6 10-1t10-1 12 1"/></g>'+
    '<path stroke="#557f94" stroke-dasharray="3 5" d="M104 57h34"/>'+
    '<text class="fn-weight" x="224" y="50" text-anchor="middle">8.4 g</text>'+
    [0,1,2,3,4].map(i=>'<g transform="translate('+(159+33*i)+',79)" stroke="#ffbc78">'+
      '<ellipse rx="13" ry="11" fill="#84542e"/><ellipse cy="-5" rx="13" ry="10" fill="#704735"/>'+
      '<path stroke-width="1" d="M-8 4v4m5-3v5m6-5v5m5-6v4"/></g>').join(""));

  const snippet=[
    '<pre aria-label="卢卡泰拉公开的 C 程序节选"><code><span>if</span> (randDist &gt; nemoDist) {',
    '    ptNemo = ptRand;',
    '    nemoDist = randDist;',
    '    <i>/* … */</i>',
    '}</code></pre>'
  ].join("\n");

  const graph='<div class="fn-chart" role="img" aria-label="仔鱼摄入塑料的比例。汇聚带 8.6%，附近水域 3.7%。">'+
    '<div>汇聚带<span><i style="width:86%"></i></span><b>8.6%</b></div>'+
    '<div>附近水域<span><i style="width:37%"></i></span><b>3.7%</b></div>'+
    '<div aria-hidden="true"><span><small>0</small><small>5%</small><small>10%</small></span></div></div>';

  const pages={
    port:{
      place:"浙江台州 · 黄礁岛",title:"黄志伟回港的那一袋",
      media:boat,
      body:[
        "渔船靠岸后，船老大黄志伟把鱼送到鱼市，又拎着一大袋东西去了“小蓝之家”。",
        "袋里装着破渔网、泡沫塑料、瓶子和塑料袋。有些是船上用过的，有些是他捕鱼时从海里捞起来的。",
        "回收点的工作人员把渔民带回来的塑料分类打包，再送往再生工厂。"
      ],
      next:["recycle","去大陈岛的回收点算一算"],
      links:[["新华社 · 黄志伟的故事和渔港实拍","https://www.news.cn/world/2023-10/30/c_1129948504.htm"]]
    },
    code:{
      place:"计算笔记 · 卢卡泰拉",title:"一套光盘和尼莫点",
      intro:"1992 年，卢卡泰拉从世界数字地图 DCW 光盘中读出海岸线坐标，用自己开发的 Hipparchus 程序库算出了尼莫点。这几行出自他后来公开的 C 程序。",
      media:snippet,
      body:[
        "第一行判断新点离岸是否更远。左边是这次试出的值，右边是之前的最高值。程序用弦长的平方比较远近。",
        "新点胜出，第二行就用它替换原来的最佳点，第三行更新最高值。游戏里三次取最高分，思路相同。"
      ],
      next:["algorithm","看寻海如何分格搜索"],
      links:[["Hrvoje Lukatela 本人访谈","https://www.lukatela.com/hrvoje/geomedia.html"],
        ["尼莫点的计算说明","https://geofaber.github.io/pointNemo/index.html"],
        ["C 程序原文","https://geofaber.github.io/pointNemo/pointNemoProximityVertices.c"]]
    },
    filter:{
      place:"环球帆船赛 · 海水采样",title:"船上的三层滤网",
      intro:"船员制淡水时，从进水管分出一小股海水，让它流过不锈钢滤网。船上的仪器同时记录位置和过滤的水量。",
      media:filters,caption:"三种网孔大小示意，黄色标出研究用的那一层。",
      body:[
        "长赛段上，船员通常两天换一次滤网。船在航行，地图上的一个点代表一段取水航程的平均位置。",
        "滤网送到德国基尔的实验室后，研究人员洗下颗粒，用拉曼光谱辨认材料，统计了 0.1 至 0.5 毫米的微塑料。"
      ],
      next:["samples","看离尼莫点最近的那份水样"],
      links:[["帆船赛报告 · 第 64 页实拍（PDF）","https://d10n410n1bycop.cloudfront.net/files/m118337_sustainability-progress-update-volvo-ocean-race-lr.pdf#page=64"],
        ["Tanhua 等 · 采样和检测方法","https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0243203"]]
    },
    photo:{
      place:"夏威夷岛 · 摄影师与作品",title:"浅盘里的小鱼",
      media:tray,caption:"小鱼和漂浮物示意",
      feature:["查看 NOAA 刊出的原照",noaa],
      body:[
        "摄影师 David Liittschwager 跟着研究人员出海，在夏威夷岛近海用细网采样。回到实验室，他把样本铺在浅盘里，近距离拍下小鱼、浮游生物和塑料碎片。",
        "原照里那条带斑点的小鱼长约 5 厘米。研究人员根据体长推算，它出生才 50 天左右。",
        "他早年还拍过另一组夏威夷海洋微小生物特写。下面这套 12 幅作品在 2008 年获得世界新闻摄影奖。"
      ],
      next:["fish","看仔鱼胃里发现的塑料"],
      links:[["荷赛获奖组图 · 12 幅海洋生物特写","https://www.worldpressphoto.org/collection/photo-contest/2008/david-liittschwager/1"],
        ["《国家地理》· 拍摄过程","https://www.nationalgeographic.com/environment/article/photos-reveal-plastic-plankton-in-ocean"],
        ["《国家地理》· 小鱼的故事","https://www.nationalgeographic.com/magazine/article/microplastics-impact-on-fish-shown-in-pictures"],
        ["摄影师的其他作品","https://thephotosociety.org/member/david-liittschwager/"],
        ["史密森学会 · 野外拍摄视频","https://naturalhistory.si.edu/education/teaching-resources/life-science/biocubes-exploring-biodiversity/biocubes-action"]]
    },
    fish:{
      place:"夏威夷岛 · 仔鱼觅食区",title:"仔鱼胃里的碎片和细丝",
      intro:"海流交汇的地方，海面会出现一条条光滑的水带。浮游动物聚在这里，吸引仔鱼来觅食，和食物差不多大的塑料也漂了过来。",
      media:graph,caption:"两处样本中摄入塑料的仔鱼比例",
      feature:["查看飞鱼和鳞鲀的解剖照片",noaa],
      body:[
        "研究人员一共解剖了 658 条仔鱼，在其中 42 条体内发现了塑料。",
        "把两处的样本分开看，汇聚带里的比例是 8.6%，相当于每 100 条里约有 9 条。附近水域的比例是 3.7%。"
      ],
      next:["photo","看摄影师如何拍下觅食区"],
      links:[["NOAA · 研究摘要和论文","https://repository.library.noaa.gov/view/noaa/24366"],
        ["Gove 等 · 论文全文","https://pmc.ncbi.nlm.nih.gov/articles/PMC6883795/"]]
    },
    trace:{
      place:"浙江台州 · 蓝色循环",title:"手机壳里的 8.4 克",
      media:phone,
      body:[
        "2022 年，《台州晚报》记者扫了一款手机壳上的二维码。页面显示，里面用了约 8.4 克回收的海洋塑料，约等于五个瓶盖的重量。",
        "继续往回查，能看到五位收集者的合影。他们在大陈岛的滩边捡起这批塑料。谁负责运输、在哪儿存放、交给哪家工厂再生，都有记录。",
        "再生塑料卖出去以后，一部分收益会分给一线收集者。"
      ],
      next:["recycle","算算旧渔网和瓶子的回收价"],
      links:[["《台州晚报》· 扫码记录","https://zjnews.zjol.com.cn/zjnews/202207/t20220704_24469534.shtml"],
        ["浙江在线 · 五个瓶盖的换算","https://cs.zjol.com.cn/kzl/202207/t20220711_24504156.shtml"],
        ["联合国环境规划署 · 蓝色循环","https://www.unep.org/championsofearth/zh-hans/laureates/2023/lansexunhuan"]]
    }
  };

  const groups=[
    ["从渔港出发",["explore","玩一局寻海"],["port","渔船回港"],["size","微塑料大小"],["currents","洋流模拟"]],
    ["寻找尼莫点",["code","一套光盘"],["algorithm","分格算法"],["prune","排除一整格"],["divide","一格分成四格"],["demo","52 秒演示"],["nemo","尼莫点和三座岛"]],
    ["追踪海水样本",["distribution","微塑料分布"],["log","帆船航线"],["filter","船上的滤网"],["samples","最近的水样"],["count","四份样本浓度"]],
    ["从小鱼到渔港",["photo","摄影师与作品"],["fish","仔鱼胃里的塑料"],["recycle","小蓝之家"],["trace","手机壳溯源"],["circle","回看远海观测"]]
  ];
  function directory(){
    let n=0;
    const item=([target,label])=>'<a href="#'+target+'"><span>'+String(++n).padStart(2,"0")+'</span>'+label+'</a>';
    return '<h2 id="fn-title">寻海目录</h2><div class="fn-shortcuts">'+
      '<a href="#history">历史分数</a><a href="#pearl">珠江口</a></div>'+
      '<div class="fn-groups">'+groups.map(([name,...items])=>'<section><h3>'+name+'</h3><div>'+
        items.map(item).join("")+'</div></section>').join("")+'</div>';
  }
  function external([label,url]){
    return '<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+label+' <span aria-hidden="true">↗</span></a>';
  }
  function article(page){
    const [target,action]=page.next;
    const links='<div class="fn-links">'+page.links.map(external).join("")+'</div>';
    const next='<a class="fn-next" href="#'+target+'">'+action+' <span aria-hidden="true">→</span></a>';
    return '<h2 id="fn-title">'+page.title+'</h2>'+
      (page.intro?'<p>'+page.intro+'</p>':"")+
      '<figure>'+page.media+(page.caption||page.feature?'<figcaption>'+
        (page.caption?'<span>'+page.caption+'</span>':"")+(page.feature?external(page.feature):"")+'</figcaption>':"")+'</figure>'+
      page.body.map(text=>'<p>'+text+'</p>').join("")+
      (page===pages.photo?links+next:next+links);
  }

  const oceanViews=[
    ["太平洋全景",0,0,1,"白色流线是海面以下 600 米以内的洋流。再往下，水越深，流线的蓝色就越深。"],
    ["日本以东",.38,.275,2.1,"黑潮沿日本南岸流向东北，离岸后转向东。顺着这条亮带看，主流两侧有许多打转的涡旋。"],
    ["澳洲东岸",.615,.747,2.15,"东澳大利亚暖流沿着海岸往南，把温暖的海水带向塔斯曼海。离开海岸后，有些海水会打着旋流走。"]
  ];
  function mountCurrents(){
    content.innerHTML=`<div class="flow-scene">
      <div class="flow-player">
        <div class="flow-globe"><video muted loop playsinline preload="none" poster="./globe/poster.jpg"
          aria-label="NASA 太平洋洋流模拟，白色流线较浅，蓝色流线较深"></video></div>
        <div class="flow-transport"><button id="flow-toggle" type="button">播放</button>
          <input id="flow-seek" aria-label="洋流动画进度" type="range" value="0" min="0" max="1000" step="1">
          <button id="flow-rate" type="button" aria-label="切换播放速度">1×</button></div>
      </div>
      <div class="flow-copy">
        <h2 id="fn-title">太平洋洋流</h2>
        <div class="flow-views">${oceanViews.map(([label],i)=>'<button data-view="'+i+'" type="button">'+label+'</button>').join("")}</div>
        <p id="flow-read" aria-live="polite"></p>
        <a class="flow-next" href="#distribution">对照微塑料分布 <span aria-hidden="true">→</span></a>
        <p class="flow-credit">NASA 科学可视化工作室 · ECCO-2 模型<br>
          <a href="https://svs.gsfc.nasa.gov/5479/" target="_blank" rel="noopener noreferrer">Greg Shirah 和 Horace Mitchell 制作，节选 ↗</a></p>
      </div></div>`;
    const video=content.querySelector("video"),buttons=content.querySelectorAll("[data-view]");
    const toggle=content.querySelector("#flow-toggle"),seek=content.querySelector("#flow-seek"),rate=content.querySelector("#flow-rate");
    function select(i){
      const [,x,y,scale,description]=oceanViews[i];
      const offset=v=>scale===1?0:(.5-v)*scale*100;
      video.style.transform="translate("+offset(x)+"%,"+offset(y)+"%) scale("+scale+")";
      buttons.forEach((b,k)=>b.setAttribute("aria-pressed",String(k===i)));
      content.querySelector("#flow-read").textContent=description;
    }
    buttons.forEach((b,i)=>b.onclick=()=>select(i));
    select(0);
    video.muted=true;
    video.src="./globe/current.mp4";
    const play=()=>{
      if(video.error)video.load();
      video.play().catch(()=>{if(video.paused)toggle.textContent=video.error?"重试":"播放"});
    };
    toggle.onclick=()=>video.paused?play():video.pause();
    video.onwaiting=()=>{toggle.textContent="缓冲中"};
    video.onplaying=()=>{toggle.textContent="暂停"};
    video.onpause=()=>{toggle.textContent="播放"};
    video.onerror=()=>{toggle.textContent="重试"};
    video.ontimeupdate=()=>{if(video.duration)seek.value=Math.round(1000*video.currentTime/video.duration)};
    seek.oninput=()=>{
      if(!video.duration){play();return}
      video.pause();
      video.currentTime=video.duration*Number(seek.value)/1000;
    };
    rate.onclick=()=>{
      const next=video.playbackRate===1 ? .5 : video.playbackRate===.5 ? .25 : 1;
      video.playbackRate=next;
      rate.textContent=next+"×";
    };
    if(!matchMedia("(prefers-reduced-motion:reduce)").matches&&!navigator.connection?.saveData)play();
  }
  function unloadCurrents(){
    const v=content.querySelector("video");
    if(v){v.pause();v.removeAttribute("src");v.load();content.replaceChildren()}
  }
  const dialog=document.createElement("dialog");
  dialog.id="os-field";
  dialog.setAttribute("aria-labelledby","fn-title");
  dialog.innerHTML='<div class="fn-top"><span></span><a href="#guide">目录</a>'+
    '<button aria-label="关闭，回到寻海">×</button></div><div class="fn-content"></div>';
  document.body.append(dialog);
  const bar=dialog.firstElementChild,content=dialog.lastElementChild;
  const has=key=>key==="guide"||key==="currents"||Object.prototype.hasOwnProperty.call(pages,key);
  function open(key){
    if(!has(key)||dialog.open&&dialog.dataset.page===key)return;
    unloadCurrents();
    const guide=key==="guide";
    dialog.dataset.page=key;
    bar.firstElementChild.textContent=guide?"海洋与人类可持续发展":key==="currents"?"洋流模拟":pages[key].place;
    bar.querySelector("a").hidden=guide;
    if(key==="currents")mountCurrents();
    else content.innerHTML=guide?directory():article(pages[key]);
    if(!dialog.open)dialog.showModal();
    const title=content.querySelector("h2");
    title.tabIndex=-1;
    title.focus({preventScroll:true});
    dialog.scrollTop=0;
  }
  function close(){
    if(dialog.open)dialog.close();
  }
  dialog.querySelector("button").onclick=close;
  document.getElementById("currents-link").onclick=()=>{location.hash="currents"};
  dialog.addEventListener("close",()=>{
    if(dialog.open)return;
    unloadCurrents();
    const url=new URL(location.href);
    const key=url.hash.slice(1)||url.searchParams.get("p");
    if(key===dialog.dataset.page){
      url.searchParams.delete("p");
      url.hash="explore";
      history.replaceState(null,"",url);
    }
  });
  window.OSField={has,open,close};
  // Let a QR-linked story display while the globe's data is still loading.
  open(location.hash.slice(1)||new URL(location.href).searchParams.get("p"));
})();
