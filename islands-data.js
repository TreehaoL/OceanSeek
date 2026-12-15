(() => {
  "use strict";
  const noaa="https://www.ncei.noaa.gov/archive/archive-management-system/OAS/bin/prd/jquery/accession/details/275967";
  // Coordinates come from the game's gazetteer. Radius only matches nearby shores to a name.
  window.OSIslandData = [
    {
      name:"迪西环礁", en:"Ducie Atoll", country:"英国海外领地 · 皮特凯恩群岛", radius:5,
      issue:"环礁上没有常住居民。研究人员检查了 16 只海鸟雏鸟，在其中 11 只的胃里发现了塑料。",
      source:"海鸟调查 · 2024", url:"https://pubmed.ncbi.nlm.nih.gov/38857556/"
    },{
      name:"莫图努伊岛", en:"Motu Nui", country:"智利 · 复活节岛西南侧", radius:1.5,
      issue:"2015 年，研究人员在离岛约 6 公里的海面上取样。三个采样点都检出了微塑料。",
      source:"NOAA 近海采样记录", url:noaa
    },{
      name:"马赫岛", en:"Maher Island", country:"南极洲 · 玛丽伯德地外海", radius:10,
      issue:"塑料还会冻进海冰里。研究人员在南极多处海域钻取了 19 根海冰冰芯，每一根里都有微塑料。",
      source:"南极海冰研究", url:"https://www.oaepublish.com/articles/wecn.2024.66"
    },{
      name:"皮特凯恩岛", en:"Pitcairn Island", country:"英国海外领地 · 皮特凯恩群岛", radius:5,
      issue:"塑料瓶和瓶盖在海里常常分开漂。2019 年，调查人员在这座岛的岸边就找到了 81 个散落的瓶盖。",
      source:"海滩瓶类调查", url:"https://www.sciencedirect.com/science/article/abs/pii/S0025326X23011864"
    },{
      name:"亨德森岛", en:"Henderson Island", country:"英国海外领地 · 皮特凯恩群岛", radius:15,
      issue:"这座无人岛没有码头。2024 年，清理队从岛上运走了约 9 吨塑料垃圾，其中一部分在五年前就已经装袋。",
      source:"Plastic Odyssey 清理记录", url:"https://henderson.plasticodyssey.org/"
    },{
      name:"复活节岛", en:"Rapa Nui", country:"智利 · 东南太平洋", radius:19,
      issue:"岛外海面上有一道道平滑的水带。2018 和 2019 年的调查发现，水带里的塑料颗粒比外面更密集。",
      source:"复活节岛水带研究", url:"https://www.frontiersin.org/journals/marine-science/articles/10.3389/fmars.2021.688224/full"
    },{
      name:"萨拉戈麦斯岛", en:"Salas y Gómez", country:"智利 · 东南太平洋", radius:3,
      issue:"2015 年，研究船在岛周围 20 公里内留下了 18 条海面采样记录，每一条都检出了微塑料。",
      source:"NOAA 近海采样记录", url:noaa
    },{
      name:"夏威夷岛", en:"Hawaiʻi", country:"美国 · 夏威夷群岛", radius:88,
      issue:"海流把浮游动物和塑料碎片聚到一起。在小鱼觅食的水带里，研究人员发现约每百条仔鱼中有九条吃过塑料。",
      source:"NOAA 仔鱼照片与研究", url:"https://www.fisheries.noaa.gov/feature-story/prey-size-plastics-are-invading-larval-fish-nurseries"
    },{
      name:"加拉帕戈斯群岛", en:"Galápagos", country:"厄瓜多尔 · 东太平洋", radius:149,
      issue:"群岛东部的圣克里斯托瓦尔岛上，研究人员检查了藤壶、海胆等无脊椎动物，超过一半的样本体内发现了塑料。",
      source:"埃克塞特大学研究", url:"https://greenfutures.exeter.ac.uk/article/plastic-in-galapagos-seawater-beaches-and-animals/"
    }
  ];
})();
