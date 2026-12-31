// 每组的第一张作为拍立得封面，其他照片在手记里按需加载。
const renderJournal = (() => {
  const entries = [
    {
      name:'快手', label:'KUAISHOU', photos:['ks1', 'ks3', 'ks2'], tint:'#3059c8',
      question:'怎样让创作者愿意再发一条？',
      desc:'我在快手做王者荣耀创作者运营，从五五开黑节的投稿活动，到日常打卡和沉默作者召回，关注作者第一次投稿之后，还会不会回来。',
      facts:['投稿激励','每日打卡','作者召回'], action:'翻开运营复盘', note:'有些时候，少填一个链接，比多写一句活动文案更有用。',
      pages:[
        ['节点活动','一场投稿活动，作者要走几步？','五五开黑节期间，我参与起草活动方案，跟进 H5 页面和资源配置，也负责榜单与结算。','看到征稿通知、读懂规则、完成投稿、拿到奖励，每个环节都有可能让作者停下来。做下一次活动时，我会先自己走完整条路径。'],
        ['每日打卡','能不能少做一步？','早期活动需要作者提交作品链接。后来团队改用每日发文打卡，作者不必再复制链接、回到群里填报。','我会把参与人数和人均发文次数放在一起看，区分更多人开始参与，和同一批人发得更勤。'],
        ['作者召回','回来的作者，之后还在发吗？','在长线激励项目中，我们关注近 30 天没有发文的作者，也鼓励仍在创作的作者提高发布频次。','我会分别跟踪两类作者。对前者，先看是否重新发布作品。对后者，继续看发文频次和作品的播放表现。']
      ]
    },
    {
      name:'滴滴国际',label:'DIDI · MX',photos:['mx3', 'mx1', 'mx2'], tint:'#b64618',
      question:'免配送费的门槛，要不要再高一点？',
      desc:'在墨西哥商超外卖业务中，我按已有用户分组配置优惠券，复盘四轮实验，和搭档一起决定下一轮给谁发、发多少。',
      facts:['4 轮调券实验','16 周历史数据','3 轮分层推送'],action:'试试调券实验',note:'看到转化率上涨时，我现在会先问一句，和谁比？',
      pages:[
        ['提高门槛','省下补贴，会少多少单？','我对比不同消费档位的用户。提高免配门槛后，有的组转化上升，有的组下降。下一轮，我们按分组继续调整门槛。','把所有人的订单加在一起看，很容易错过不同人群的反应。'],
        ['追加满减','多给一张券，值得吗？','在老客实验里，我对比基础留存券、增加免配、再叠加满减三组表现，重点看最后一层补贴的作用。','只看转化率不够。我还要算多花的补贴换来了多少新增订单。'],
        ['暂停发券','没有券，用户还会下单吗？','我独立负责一组长时间没有消费记录的用户实验，配置发券组和停发组，比较两组总订单。','已有优惠作对照，回答的是调券的影响。停发作对照，才更接近回答保留补贴的价值。']
      ]
    },
    {
      name:'AviaGames',label:'AVIA GAMES',photos:['avia2', 'avia1', 'avia4', 'avia3'],tint:'#6742ac',
      question:'玩家玩完了，为什么没分享？',
      desc:'做美国手游增长时，我沿着玩家的每一步操作找流失点。从试玩、分享，到好友打开链接，我把发现的问题拆成能上线验证的改动。',
      facts:['H5 试玩','分享漏斗','回流分析'],action:'选择游戏卡带',note:'玩家点了分享按钮，和朋友真的收到一条消息，中间还隔着好几步。',
      pages:[
        ['01 试玩','从创作者的链接，到第一局游戏','我为 Solitaire Clash 的圣诞活动独立完成 H5 需求文档和交互原型，梳理了试玩、领奖、验证和进入应用的路径。','试玩负责让人愿意留下，领奖和验证还要让团队能判断哪些人是有效新客。'],
        ['02 分享','分享面板打开了，消息发出去了吗？','在 Mahjong Rumble 活动中，我发现玩家进入分享面板后仍有流失。我分别拆解奖励梯度、对局结算和分享时机，跟进研发热更新。','我继续追踪好友打开链接后的转化，提出手机号验证和应用内承接方案。后两项是迭代建议。'],
        ['03 回流','回来的玩家值得继续投放吗？','我按连续 3 天和 7 天未活跃分层，比较 Solitaire Clash 玩家后续一周的回流、渠道来源和用户价值，参与再营销复投讨论。','渠道记录到的回流中，有一部分玩家可能本来就会回来。决定预算前，还要验证广告带来的增量。']
      ]
    },
    {
      name:'ToyMatrix',label:'TOYMATRIX',photos:['toy1'],tint:'#90641c',
      question:'一家玩具厂，怎样迈出出海第一步？',
      desc:'我带队为澄海、义乌的中小玩具厂设计 ToyMatrix，把市场机会、品牌内容、合规检查和交付材料串成一条 AI 工作流。',
      facts:['项目队长','4 步工作流','全国一等奖'],action:'体验工作流',note:'把一款玩具介绍给海外买家，写好一段文案只是开头。',
      pages:[
        ['选市场','01 / 谁会买这款玩具？','以一套拼搭积木为例，先整理产品材质、玩法和目标人群，再选一个具体场景。','示例输出　亲子共同搭建的周末游戏，重点展示合作过程。'],
        ['写内容','02 / 怎么把玩法讲清楚？','用上一步选定的场景撰写商品页，给出能直接拍摄的内容提纲。','示例输出　先分工，再拼搭。一个人搭塔，另一个人来造桥。'],
        ['做检查','03 / 哪些信息还不能发布？','把文案中的年龄、材质和安全承诺逐项对照已有资料，标记缺失项，交由人员核验。','示例输出　适用年龄和小零件警示待核实，暂不发布。'],
        ['交材料','04 / 运营同事拿到什么？','将已确认的商品信息、文案草稿和待核验问题整理到同一份交付清单。','示例输出　商品信息表、拍摄提纲、待核实事项。']
      ]
    }
  ];
  const $ = id => document.getElementById(id);
  const dialog = $('journal'), body = $('journal-body');
  const slides = [...document.querySelectorAll('.station-card')];
  const extra = [
    ['作者打卡','REC ●','DAY 01'],['免配券','MX · 04','DELIVERY'],['分享卡带','PLAY ▸','VOL. 02'],['出海流程','AI ✦','01 → 04']
  ];
  const captions = {
    ks1:'快手标志前的合影',ks3:'生日活动拍照打卡',ks2:'工牌上的小猫挂件',
    mx3:'捧着花的纪念照',mx1:'工位上的咖啡和小扇子',mx2:'礼盒里的橙色玩偶',
    avia2:'圣诞树和姜饼屋',avia1:'礼盒搭成的圣诞树',avia4:'圣诞小精灵与甜点',avia3:'圣诞下午茶',
    toy1:'三创赛现场留影'
  };
  const asset = path => typeof localPics === 'undefined' ? path : localPics[path];
  const pic = (id, small=false) => asset('photos/'+id+(small?'-sm':'')+'.webp');
  function photo(e,i) {
    const id=e.photos[0];
    return `<span class="snap-art pose-${i}"><img class="real" alt="${captions[id]}" src="${pic(id,true)}" decoding="async"></span>`;
  }
  function openPage(e,content) {
    dialog.style.setProperty('--inknote',e.tint);
    body.innerHTML=content;
    if (!dialog.open) dialog.showModal();
    else dialog.querySelector('form button').focus();
    dialog.scrollTop=0;
  }
  function memory(i){
    const e=entries[i], photos=e.photos;
    openPage(e,`<div class="memo">
      <div class="memo-art">
        <button class="frame-view" aria-live="polite" aria-label="放大照片"><img alt=""></button>
      </div>
      <div class="memo-copy"><small>YAMI’S JOURNAL　/　0${i+1}</small>
        <h2 id="journal-title">${e.name}手记</h2><p>${e.note}</p>
        <div class="film">${photos.length>1?photos.map(id=>`<button aria-label="${captions[id]}"><img src="${pic(id,true)}" alt=""></button>`).join(''):''}</div>
        <button class="text-link">翻到项目页 ↗</button>
      </div></div>`);
    const memo=body.querySelector('.memo'), frame=memo.querySelector('.frame-view');
    const thumbs=[...memo.querySelectorAll('.film button')];
    let current=0, turn=0;
    function show(n){
      const id=photos[n], seq=++turn;
      current=n;
      const image=frame.firstElementChild;
      image.src=pic(id,true);
      image.alt=captions[id];
      thumbs.forEach((t,j)=>t.setAttribute('aria-pressed',String(j===n)));
      const hd=new Image();
      hd.src=pic(id);
      hd.decode().then(()=>{if(seq===turn && frame.isConnected)image.src=hd.src}).catch(()=>{});
    }
    let swiped=false;
    frame.onclick=ev=>{
      if(swiped && ev.detail) return;
      const large=memo.classList.toggle('enlarged');
      frame.setAttribute('aria-label',large?'收起照片':'放大照片');
      dialog.scrollTop=0;
    };
    thumbs.forEach((t,n)=>t.onclick=()=>show(n));
    let start;
    frame.onpointerdown=ev=>{swiped=false;start=ev.clientX;frame.setPointerCapture(ev.pointerId);};
    frame.onpointercancel=()=>{start=null};
    frame.onpointerup=ev=>{
      if(start==null || Math.abs(ev.clientX-start)<35 || photos.length===1)return;
      show((current+(ev.clientX<start?1:-1)+photos.length)%photos.length);
      swiped=true;
    };
    memo.onkeydown=ev=>{
      if(ev.key==='ArrowLeft'||ev.key==='ArrowRight'){
        ev.preventDefault();
        show((current+(ev.key==='ArrowLeft'?-1:1)+photos.length)%photos.length);
      }
    };
    memo.querySelector('.text-link').onclick=()=>detail(i);
    show(0);
  }
  function detail(i,tab=i===2?1:0) {
    const e=entries[i];
    openPage(e,`<small>FIELD NOTES　/　0${i+1}　·　${e.label}</small><h2 id="journal-title">${['创作者的投稿路径','给 1,000 人发券','游戏增长卡带','一套积木的出海旅程'][i]}</h2>
      <div class="choices">${e.pages.map(([name])=>`<button>${name}</button>`).join('')}</div><div id="chapter" aria-live="polite"></div>`);
    const tabs=[...body.querySelectorAll('.choices button')];
    function choose(n){
      tabs.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(j===n)));
      const [,title,story,lesson]=e.pages[n];
      let example='';
      if(i===1){
        const [orders,cost]=[[182,1120],[212,1880],[165,0]][n];
        example=`<div class="simulation"><small>教学模拟 · 非业务数据　/　每组 1,000 人</small>${[['订单量',orders,190,240,' 单'],['补贴额',cost,1520,2000,' 比索']].map(([name,v,base,max,unit])=>`<div class="bar">${name}<span><i style="width:${v/max*100}%"></i><b style="left:${base/max*100}%"></b></span><strong>${v+unit}</strong></div>`).join('')}<p>竖线代表原方案，190 单、补贴 1,520 比索。<br>${['少 8 单，节省 400 比索。每少一单，省下 50 比索。','多 22 单，多花 360 比索。每多一单，约花 16.4 比索。','少 25 单，节省 1,520 比索。仍有 165 单自然成交。'][n]}</p></div>`;
      }
      if(i===3) example='<small>流程演示 · 使用虚构玩具案例</small>';
      $('chapter').innerHTML=`${example}<h3>${title}</h3><p>${story}</p><blockquote>${lesson}</blockquote>`;
    }
    tabs.forEach((btn,j)=>btn.onclick=()=>choose(j)); choose(tab);
  }
  dialog.onclick=ev=>{if(ev.target===dialog)dialog.close()};
  entries.forEach((e,i)=>{
    const slide=slides[i], [tag,code,serial]=extra[i];
    slide.insertAdjacentHTML('beforeend',`<button class="snap" aria-label="翻开${e.name}手记">${photo(e,i)}</button>
      <button class="ephemera" aria-label="打开${tag}"><small>${code}</small><strong>${tag}</strong><span>${serial}</span></button>
      <span class="spark-pair" aria-hidden="true">✦</span>`);
    slide.querySelector('.snap').onclick=()=>memory(i);
    const ticket=slide.querySelector('.ephemera');
    ticket.onclick=()=>detail(i,i===0?1:undefined);
    if(i===2){
      ticket.draggable=true;
      ticket.ondragstart=ev=>ev.dataTransfer.setData('text/plain','share-game');
      const game=$('avia-handheld-stage');
      game.ondragover=ev=>ev.preventDefault();
      game.ondrop=ev=>{ev.preventDefault(); if(ev.dataTransfer.getData('text/plain')==='share-game')detail(2)};
    }
  });
  // 生活页以三张人像分别进入相应手记。
  const life = ['猫咪','Yami','运动'];
  const album=$('cat-gallery-wrap');
  album.insertAdjacentHTML('beforeend','<div id="life-strip" hidden></div>');
  function albumMode(n){
    $('cat-coverflow-view').hidden=!!n;
    $('life-strip').hidden=!n;
    $('cat-deck-meta').textContent=['18 FRAMES · DRAG ⇄','YAMI · 03 MOMENTS','OFF DUTY'][n];
    document.querySelectorAll('#actions .life-btn').forEach((el,k)=>el.setAttribute('aria-pressed',String(n===k)));
    if(!n)return;
    $('life-strip').innerHTML= n===1 ? [0,1,3].map(i=>`<button aria-label="${entries[i].name}手记">${photo(entries[i],i)}</button>`).join('') :
      ['badminton-racket','climbing-shoe','tennis-racket'].map((name,i)=>`<span><img src="${asset("sprites/sport-"+name+".webp")}" alt="${['羽毛球','攀岩','网球'][i]}"></span>`).join('');
    $('life-strip').querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>memory([0,1,3][i]));
  }
  return i=>{
    const e=entries[i];
    const actions=$('actions');
    actions.replaceChildren();
    $('experience').style.setProperty('--inknote',e?.tint||'#80402d');
    $('question').textContent=e?.question||'工作之外，我喜欢收集这些瞬间。';
    $('olivera-desc').textContent=e?.desc||'这里有我收藏的 18 张猫咪照片、实习和比赛时的留影，还有运动包里的小物件。';
    $('evidence').hidden=!e;
    $('evidence').innerHTML=e?e.facts.map(t=>`<span>${t}</span>`).join(''):'';
    if(e){
      const read=document.createElement('button'),memo=document.createElement('button');
      read.textContent=e.action+' ↗'; memo.textContent=i===3?'比赛手记':'实习手记';
      read.onclick=()=>detail(i); memo.onclick=()=>memory(i);actions.append(read,memo);
    }else{
      $('olivera-company').textContent='生活存档';$('olivera-role').textContent='35mm 胶片相册';
      life.forEach((t,k)=>{const btn=document.createElement('button');btn.textContent=t;btn.className='life-btn';btn.onclick=()=>albumMode(k);actions.append(btn)});
      albumMode(0);
    }
  };
})();
