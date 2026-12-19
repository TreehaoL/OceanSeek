(() => {
  "use strict";
  const local=!!document.querySelector('meta[name="oceanseek-lan"]');
  const api=local?location.origin:location.origin==="https://treehaol.github.io"?"https://119.8.51.219":"";

  async function request(method="GET",data){
    if(!api)throw Error("课堂榜未启用");
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),10000);
    try{
      const response=await fetch(api+"/api/board",{
        method,credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",cache:"no-store",
        signal:controller.signal,headers:data?{"Content-Type":"application/json"}:undefined,
        body:data?JSON.stringify(data):undefined
      });
      if(response.status===429)throw Error("提交较多，请稍后再试。");
      const result=await response.json();
      if(!response.ok)throw Error(result.error||"课堂榜暂时无法连接。");
      if(!Array.isArray(result.entries)||!Number.isInteger(result.total))throw Error("榜单数据异常");
      return result;
    }finally{clearTimeout(timer)}
  }

  function render(body,entries){
    const rows=document.createDocumentFragment();
    for(const item of entries){
      const tr=document.createElement("tr");
      if(item.rank===1)tr.className="top";
      for(const value of [item.rank,item.name,item.score,item.km.toLocaleString("zh-CN")+" km"])
        tr.insertCell().textContent=value;
      rows.append(tr);
    }
    body.replaceChildren(rows);
  }

  window.OSBoard={enabled:!!api,local,request,render};
})();
