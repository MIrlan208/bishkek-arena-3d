/* Bishkek Arena v7: логика сайта. Автор концепта: Мирлан Бакиров. */
(function(){
'use strict';
var LANG=I18N.lang,D=I18N.data(window.BA);
var $=function(s,r){return (r||document).querySelector(s);};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
var fN=function(n){return Math.round(n).toLocaleString(I18N.meta.num);};
var fS=function(n){return LANG==='en'?fN(n)+' KGS':fN(n)+T(' сом');};
/* примерная сумма в валюте гостя. Курс НБ КР на 11.11.2026 (Economist.kg): 1 $ = 87,45 сома, 1 ₸ = 0,1954 сома */
var FX={en:{r:87.45,f:function(v){return '≈ $'+fN(v);}},kk:{r:0.1954,f:function(v){return '≈ '+fN(Math.round(v/100)*100)+' ₸';}}}[LANG]||null;
var fX=function(n){return FX&&n>0?FX.f(n/FX.r):'';};
var fxNote=function(n){return FX&&n>0?'<p class="fx">'+fX(n)+'. '+T('Примерно, по курсу Нацбанка КР на 11 ноября 2026. Банк спишет сумму по своему курсу.')+'</p>':'';};
var esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var RM=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
function hash(s){var x=2166136261,i;for(i=0;i<s.length;i++){x^=s.charCodeAt(i);x=Math.imul(x,16777619);}x^=x>>>13;x=Math.imul(x,0x5bd1e995);x^=x>>>15;return (x>>>0)/4294967296;}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}

/* месяцы и дни недели по языкам; неделя начинается с воскресенья, как в Date.getDay() */
var CAL={
 ru:{mon:'янв фев мар апр мая июн июл авг сен окт ноя дек',mong:'января февраля марта апреля мая июня июля августа сентября октября ноября декабря',
     wd:'вс пн вт ср чт пт сб',wdl:'воскресенье понедельник вторник среда четверг пятница суббота'},
 ky:{mon:'янв фев мар апр май июн июл авг сен окт ноя дек',mong:'январь февраль март апрель май июнь июль август сентябрь октябрь ноябрь декабрь',
     wd:'жк дш шш шр бш жм иш',wdl:'жекшемби дүйшөмбү шейшемби шаршемби бейшемби жума ишемби'},
 kk:{mon:'қаң ақп нау сәу мам мау шіл там қыр қаз қар жел',mong:'қаңтар ақпан наурыз сәуір мамыр маусым шілде тамыз қыркүйек қазан қараша желтоқсан',
     wd:'жс дс сс ср бс жм сн',wdl:'жексенбі дүйсенбі сейсенбі сәрсенбі бейсенбі жұма сенбі'},
 en:{mon:'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec',mong:'January February March April May June July August September October November December',
     wd:'Sun Mon Tue Wed Thu Fri Sat',wdl:'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'}
}[LANG];
var MON=CAL.mon.split(' '),MONG=CAL.mong.split(' '),WD=CAL.wd.split(' '),WDL=CAL.wdl.split(' ');
var KIND={concert:T('Концерт'),football:T('Футбол'),show:T('Шоу'),fest:T('Фестиваль')};
var MAXT=6,CAP=D.facts.cap,VENUE=T('Bishkek Arena, с. Орок');
var events=D.events,news=D.news;

var IC={
 arrow:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
 back:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8H3M7 4 3 8l4 4"/></svg>',
 check:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="16" r="13"/><path d="m10 16.5 4 4 8-9"/></svg>'
};

/* ---------- геометрия: реальная раскладка 199 секторов ---------- */
var MAPW=857,MAPH=814,CX=428.5,CY=407,MPU=3.4; /* 3.4 единицы схемы = 1 метр */
var TIERH=[0,6,14,24,34]; /* высоты ярусов над полем, м. ОЦЕНКА: в данных ticket.kg высот нет */
var SIDE={A:{nm:T('Трибуна A'),sub:T('юг'),c:'#FF5364'},B:{nm:T('Трибуна B'),sub:T('восток'),c:'#FFB629'},
          C:{nm:T('Трибуна C'),sub:T('север'),c:'#5B93FF'},D:{nm:T('Трибуна D'),sub:T('запад'),c:'#2ED3A4'}};
var TIERK=[1,1,.8,.62,.48];
function mixHex(hex,k){
  var r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  function m(c,bg){return Math.round(bg+(c-bg)*k);}
  return 'rgb('+m(r,18)+','+m(g,22)+','+m(b,54)+')';
}
var SEC=[],SMAP={},TIERN=[0,0,0,0,0];
(function(){
  var recs=D.SECDATA.split('|').map(function(r){return r.split(',');});
  var sumA=recs.reduce(function(a,p){return a+(+p[5]);},0);
  /* вместимость сектора: доля от 51 252 мест пропорционально площади. Это оценка, точных данных нет */
  var kCap=CAP/sumA;
  recs.forEach(function(p){
    var id=p[0],cx=+p[1],cy=+p[2],bw=+p[3],bh=+p[4],ar=+p[5];
    var tier=+id.charAt(0);
    var inX=cx>180&&cx<680;
    var side=(cy>540&&inX)?'A':((cy<270&&inX)?'C':(cx>CX?'B':'D'));
    var th=Math.atan2(cy-CY,cx-CX);
    var corner=(cx<200||cx>660)&&(cy<300||cy>515);
    var dep=corner?Math.min(bw,bh)*0.92:((side==='A'||side==='C')?bh:bw);
    dep=Math.max(9,dep);
    var len=Math.max(9,Math.min(120,ar/dep));
    var cap=Math.max(20,Math.round(ar*kCap));
    var cols=clamp(Math.round(len*0.42),8,20),rows=clamp(Math.round(cap/cols),5,18);
    var s={id:id,tier:tier,side:side,x:cx,y:cy,w:len,h:dep,area:ar,rot:th*180/Math.PI+90,hgt:TIERH[tier],
           wx:(cx-CX)/MPU,wz:(cy-CY)/MPU,cap:cap,cols:cols,rows:rows};
    s.fill=mixHex(SIDE[side].c,TIERK[tier]);
    SEC.push(s);SMAP[id]=s;TIERN[tier]++;
  });
})();

var PITCH={w:105*MPU,h:68*MPU};
PITCH.x0=CX-PITCH.w/2;PITCH.y0=CY-PITCH.h/2;PITCH.x1=CX+PITCH.w/2;PITCH.y1=CY+PITCH.h/2;
var PRESETS={
 EAST:{nm:T('Сцена у восточной трибуны'),vert:true,stage:{x:541,y:300,w:62,h:214},
   zones:[{id:'Z-GA',nm:'Ground admission',x:256,y:300,w:168,h:214,cap:4000},
          {id:'Z-F1',nm:'Fanzone 1',x:434,y:300,w:103,h:103,cap:1500},
          {id:'Z-F2',nm:'Fanzone 2',x:434,y:411,w:103,h:103,cap:1500}],
   closed:[]}, /* какие секторы за сценой закрыты, в данных ticket.kg не указано */
 NORTH:{nm:T('Сцена у северной трибуны'),vert:false,stage:{x:258,y:296,w:341,h:44},
   zones:[{id:'Z-VL',nm:T('VIP Standing, левый'),x:262,y:346,w:166,h:46,cap:700},
          {id:'Z-VR',nm:T('VIP Standing, правый'),x:432,y:346,w:166,h:46,cap:700},
          {id:'Z-FL',nm:T('Fanzone, левая'),x:262,y:396,w:166,h:48,cap:1100},
          {id:'Z-FR',nm:T('Fanzone, правая'),x:432,y:396,w:166,h:48,cap:1100},
          {id:'Z-DL',nm:T('Танцпол, левый'),x:262,y:448,w:166,h:56,cap:1400},
          {id:'Z-DR',nm:T('Танцпол, правый'),x:432,y:448,w:166,h:56,cap:1400}],
   press:{x:396,y:506,w:66,h:14},closed:[]},
 FOOTBALL:{nm:T('Футбольный матч'),zones:[],stage:null,closed:[]}
};
var FMAP={};
Object.keys(PRESETS).forEach(function(k){(PRESETS[k].zones||[]).forEach(function(z){FMAP[z.id]=z;});});
function isFan(id){return String(id).indexOf('Z-')===0;}
function preset(e){return PRESETS[e.preset]||PRESETS.FOOTBALL;}
function hasStage(e){return !!preset(e).stage;}

/* ---------- категории: карта «сектор → категория» на событие ---------- */
function expand(s){
  var o=[];
  String(s).split(',').forEach(function(p){
    p=p.trim();var m=p.split('-');
    if(m.length===2){for(var i=+m[0];i<=+m[1];i++){if(SMAP[String(i)])o.push(String(i));}}
    else if(SMAP[p])o.push(p);
  });
  return o;
}
function catMap(e){
  if(e._cm)return e._cm;
  var m={};
  (e.cats||[]).forEach(function(c){expand(c.s).forEach(function(id){m[id]=c;});});
  (e.zc||[]).forEach(function(c){m[c.id]=c;});
  preset(e).closed.forEach(function(id){delete m[id];});
  e._cm=m;return m;
}
function catFor(e,id){return catMap(e)[id]||null;}
function onSale(e,id){return !!catFor(e,id);}
function priceOf(e,id){var c=catFor(e,id);return c?c.p:0;}
function catName(e,id){var c=catFor(e,id);return c?c.nm:T('Не в продаже');}
function catsUsed(e){
  var m=catMap(e),seen={},out=[],k;
  for(k in m){if(!seen[m[k].nm]){seen[m[k].nm]=1;out.push(m[k]);}}
  return out.sort(function(a,b){return b.p-a.p;});
}
function minP(e){var c=catsUsed(e);return c.length?c[c.length-1].p:0;}

function focusPt(e){
  var st=preset(e).stage;
  if(!st)return {x:0,z:0};
  return {x:(st.x+st.w/2-CX)/MPU,z:(st.y+st.h/2-CY)/MPU};
}
function metrics(e,id){
  var s=SMAP[id];if(!s)return {dist:0,decl:0,hgt:0};
  /* от середины сектора, по той же чаше, что на схеме и в «Виде с места». Высоты оценочные */
  var p=SeatView.eye(id),f=focusPt(e);
  if(!p)return {dist:0,decl:0,hgt:s.hgt};
  var dx=p.x-f.x,dz=p.z-f.z,flat=Math.sqrt(dx*dx+dz*dz),h=p.step;
  return {dist:Math.round(Math.sqrt(flat*flat+h*h)),decl:Math.round(Math.atan2(h,flat)*180/Math.PI),hgt:Math.round(h)};
}

/* ---------- наличие мест (демо-модель) ---------- */
var sold={},fanSold={};
function capOf(id){return isFan(id)?FMAP[id].cap:SMAP[id].cap;}
function base(e,id){return clamp(e.fill+(hash(e.id+'~'+id)-.5)*.34,0,1);}
function taken(e,id,r,s){
  if(sold[e.id+'|'+id+'|'+r+'|'+s])return true;
  var b=base(e,id);if(b>=.995)return true;
  var rows=SMAP[id].rows;
  return hash(e.id+'~'+id+'~'+r+'~'+s)<Math.min(.97,b+(rows-r)/rows*.07);
}
function freeIn(e,id){
  if(!onSale(e,id))return 0;
  var cap=capOf(id);
  if(isFan(id))return Math.max(0,Math.round(cap*(1-Math.min(0.94,base(e,id))))-(fanSold[e.id+'|'+id]||0));
  var used=0,k,pre=e.id+'|'+id+'|';
  for(k in sold){if(k.indexOf(pre)===0)used++;}
  return Math.max(0,Math.round(cap*(1-base(e,id)))-used);
}
function pctFree(e,id){var c=capOf(id);return c?freeIn(e,id)/c:0;}
/* сводка продаж события по той же модели, что и схема */
function salesOf(e){
  var by={},order=[],m=catMap(e),id,c,cap,fr;
  for(id in m){
    c=m[id];if(!by[c.nm]){by[c.nm]={nm:c.nm,p:c.p,cap:0,sold:0};order.push(by[c.nm]);}
    cap=capOf(id);fr=freeIn(e,id);
    by[c.nm].cap+=cap;by[c.nm].sold+=Math.max(0,cap-fr);
  }
  order.sort(function(a,b){return b.p-a.p;});
  var t={cap:0,sold:0,rev:0};
  order.forEach(function(o){o.rev=o.sold*o.p;t.cap+=o.cap;t.sold+=o.sold;t.rev+=o.rev;});
  return {cats:order,tot:t};
}

/* ---------- состояние ---------- */
var S={route:'home',ev:null,pick:null,cart:[],cartEv:null,best:false,bycost:false,orders:[],last:null,holdUntil:null,
  tickets:{'BA-DEMO42':{used:false}},qt:null,qdone:{},filter:'all',toastT:null,zoom:null,zt:null,facade:'sunset',adminEv:'e1',opened:false,
  a3:{mode:'outside',time:'sunset',show:'east'},v2d:false};
function E(id){for(var i=0;i<events.length;i++)if(events[i].id===id)return events[i];return null;}
function count(){return S.cart.reduce(function(a,i){return a+(i.t==='fan'?i.q:1);},0);}
function total(e){return S.cart.reduce(function(a,i){return a+priceOf(e,i.sec)*(i.t==='fan'?i.q:1);},0);}
function dp(e){var d=new Date(e.d+'T'+e.h+':00');return{dd:d.getDate(),mm:MON[d.getMonth()],mg:MONG[d.getMonth()],wd:WD[d.getDay()],wl:WDL[d.getDay()],
  long:LANG==='en'?WDL[d.getDay()]+', '+d.getDate()+' '+MONG[d.getMonth()]+' '+d.getFullYear():
       LANG==='ky'?d.getFullYear()+'-жылы '+d.getDate()+'-'+MONG[d.getMonth()]+', '+WDL[d.getDay()]:
       LANG==='kk'?d.getFullYear()+' жылғы '+d.getDate()+' '+MONG[d.getMonth()]+', '+WDL[d.getDay()]:
       d.getDate()+' '+MONG[d.getMonth()]+' '+d.getFullYear()+', '+WDL[d.getDay()]};}
function sorted(){return events.slice().sort(function(a,b){return (a.d+a.h)<(b.d+b.h)?-1:1;});}
function upcoming(){var t=new Date().toISOString().slice(0,10),l=sorted().filter(function(x){return x.d>=t;});return l.length?l:sorted();}
function toast(m){var t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(S.toastT);S.toastT=setTimeout(function(){t.hidden=true;},3200);}

/* ---------- сцена на главной: круг раскрывается в полный кадр ---------- */
var Scene=(function(){
  /* Круг-түндүк раскрывается при прокрутке. Раньше это был clip-path: браузер перерисовывал большие фото
     на каждом кадре, и на слабых устройствах прокрутка дёргалась. Теперь круг — элемент с border-radius,
     который масштабируется (scale k), а содержимое внутри — обратным масштабом (1/k). Оба преобразования
     выполняет видеокарта без перерисовки. */
  var scene,stage,iris,irin,sld,marks=[],BW=0,BH=0,BT=0,S0=1,T0=0,W=0,H=0,R=1,r0=0,cy=0,open=1,ticking=false,on=false,last='';
  function measure(){
    if(!stage)return;
    W=stage.clientWidth;H=stage.clientHeight;
    cy=Math.round(H*(W<760?0.43:0.47));
    r0=Math.round(Math.min(W*(W<760?0.40:0.33),H*0.30));
    R=Math.ceil(Math.sqrt(W*W/4+Math.pow(Math.max(cy,H-cy),2))+6);
    stage.style.setProperty('--cy',cy+'px');
    iris=$('.iris',stage);irin=$('.irin',stage);sld=$('.slides',stage);marks=$$('.mark',stage);
    if(iris){iris.style.cssText='left:'+(W/2-R).toFixed(1)+'px;top:'+(cy-R)+'px;width:'+(2*R)+'px;height:'+(2*R)+'px';}
    if(irin){irin.style.cssText='left:'+(R-W/2).toFixed(1)+'px;top:'+(R-cy)+'px;width:'+W+'px;height:'+H+'px;transform-origin:'+(W/2).toFixed(1)+'px '+cy+'px';}
    /* Кадры 1500×1875, Арена около середины по высоте (AY) и занимает ~72% ширины кадра.
       В начале здание целиком помещается в круг, к концу прокрутки кадр закрывает весь экран. */
    if(sld){
      var AY=0.55,sc=Math.max(W/1500,H/1875);BW=1500*sc;BH=1875*sc;
      BT=clamp(cy-AY*BH,H-BH,0);
      S0=Math.min(1,2*r0*0.92/(0.72*BW));T0=cy-(BT+AY*BH);
      sld.style.cssText='left:'+((W-BW)/2).toFixed(1)+'px;top:'+BT.toFixed(1)+'px;width:'+BW.toFixed(1)+'px;height:'+BH.toFixed(1)+'px;transform-origin:50% '+(AY*100)+'%';
    }
    last='';apply();
  }
  function apply(){
    ticking=false;
    if(!stage||!iris)return;
    var top=scene.getBoundingClientRect().top,travel=Math.max(1,scene.offsetHeight-H);
    var p=clamp(-top/(travel*0.84),0,1),e=p*p*(3-2*p);
    var r=(r0+(R-r0)*e)*open,k=Math.max(0.004,r/R);
    var key=k.toFixed(4)+'|'+e.toFixed(4);if(key===last)return;last=key;
    iris.style.transform='scale('+k.toFixed(4)+')';
    iris.style.visibility=r<1?'hidden':'visible';
    irin.style.transform='scale('+(1/k).toFixed(4)+')';
    var ms='translateY(-50%) scale('+(1+e*0.05).toFixed(4)+')';
    for(var i=0;i<marks.length;i++)marks[i].style.transform=ms;
    if(sld){var kk=Math.min(1,e*1.6);sld.style.transform='translateY('+(T0*(1-kk)).toFixed(1)+'px) scale('+(S0+(1-S0)*kk).toFixed(4)+')';}
  }
  function onScroll(){if(!ticking){ticking=true;requestAnimationFrame(apply);}}
  function intro(){
    if(RM||S.opened){open=1;S.opened=true;apply();return;}
    S.opened=true;open=0;apply();
    var t0=null;
    function step(ts){
      if(!stage)return;
      if(!t0)t0=ts;
      var k=Math.min(1,(ts-t0)/1100);open=1-Math.pow(1-k,3);apply();
      if(k<1)requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  /* остальные кадры: после полной загрузки страницы, по одному, с декодированием заранее,
     чтобы смена кадра не вызывала рывок */
  function more(){
    if(RM||!stage)return;
    var rest=$$('.slides img[data-src]',stage),i=0;
    function next(){
      if(!stage)return;
      if(i>=rest.length){stage.classList.add('run');return;}
      var im=rest[i++];im.src=im.getAttribute('data-src');im.removeAttribute('data-src');
      var go=function(){setTimeout(next,150);};
      if(im.decode)im.decode().then(go,go);else im.addEventListener('load',go,{once:true});
    }
    next();
  }
  return {mount:function(){
    scene=$('#scene');stage=$('#stage');if(!scene||!stage)return;
    on=true;measure();intro();
    window.addEventListener('scroll',onScroll,{passive:true});
    window.addEventListener('resize',measure);
    var first=$('.slides img',stage);
    var later=function(){var f=function(){setTimeout(more,1500);};if(document.readyState==='complete')f();else window.addEventListener('load',f,{once:true});};
    if(first&&first.complete)later();else if(first)first.addEventListener('load',later,{once:true});
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){if(on)measure();});
  },unmount:function(){
    if(!on)return;on=false;
    window.removeEventListener('scroll',onScroll);window.removeEventListener('resize',measure);
    scene=stage=sld=iris=irin=null;marks=[];
  }};
})();

/* ---------- фасад: схема в масштабе 280 × 70 м ---------- */
/* ---------- фасад: 3D-модель Арены вместо схемы ----------
   Модель грузится, только когда блок подходит к экрану; до этого виден кадр из той же модели.
   Подсветка: «Закат» — здание на закатном солнце, «Синий» — вечер с синей подсветкой фасада. */
var FAC={sunset:{nm:T('Закат'),sw:'linear-gradient(90deg,#D81B2B,#FFB629,#D81B2B)',t:'sunset'},blue:{nm:T('Синий'),sw:'#3D7BFF',t:'blue'}};
var Fac=(function(){
  var el=null,io=null,api={};
  function go(){
    if(!el)return;
    if(!can3d()){var l=$('.a3d-load',el);if(l){l.hidden=false;l.textContent=T('Ваш браузер не показывает 3D-графику. Фото Арены есть в разделе «Арена».');}return;}
    var me=el;
    load3d().then(function(){
      if(el!==me||!document.body.contains(me))return;
      window.Arena3D.view(me,{mode:'outside',embed:true,time:(FAC[S.facade]||FAC.sunset).t,show:'east',stage:null,crowd:null});
      var cv=window.Arena3D.canvas();
      if(cv){cv.setAttribute('role','img');cv.setAttribute('aria-label',T('3D-модель Bishkek Arena. Тяните или нажимайте стрелки влево и вправо, чтобы повернуть.'));}
      me.classList.add('on');
    },function(){});
  }
  api.draw=function(){if(el&&el.classList.contains('on')&&window.Arena3D)window.Arena3D.set({time:(FAC[S.facade]||FAC.sunset).t});};
  api.mount=function(){
    el=$('#fac3d');if(!el)return;
    if(!('IntersectionObserver' in window)){go();return;}
    io=new IntersectionObserver(function(en){if(en[0].isIntersecting){io.disconnect();io=null;go();}},{rootMargin:'400px 0px'});
    io.observe(el);
  };
  api.unmount=function(){if(io){io.disconnect();io=null;}el=null;};
  return api;
})();
function facadeBlock(){
  var f=D.facts;
  var sw=Object.keys(FAC).map(function(k){
    return '<button class="sw" type="button" data-a="fac" data-k="'+k+'" aria-pressed="'+(S.facade===k)+'"><i style="--c:'+FAC[k].sw+';background:'+FAC[k].sw+'"></i>'+FAC[k].nm+'</button>';
  }).join('');
  return T('<div class="facade"><div><div class="fac3d" id="fac3d" title="Потяните, чтобы повернуть">')+
    T('<img class="a3d-poster" src="media/3d/poster-fac.webp" alt="Bishkek Arena на закате, кадр из 3D-модели" loading="lazy">')+
    '<span class="a3d-load" aria-live="polite" hidden></span></div>'+
    T('<div class="fs"><span class="sm mut">Подсветка фасада:</span>')+sw+T('<a class="more fs-more" href="#3d">Открыть 3D-модель</a></div></div>')+
    '<div><ul class="figs">'+
    '<li><b class="n">'+fN(f.cap)+T('</b><span>мест для зрителей</span></li>')+
    '<li><b class="n">'+f.diam+T(' м</b><span>диаметр здания</span></li>')+
    '<li><b class="n">'+f.height+T(' м</b><span>высота</span></li>')+
    '<li><b class="n">'+f.floors+T('</b><span>этажей в комплексе</span></li>')+
    '<li><b class="n">'+fN(f.area)+T(' м²</b><span>общая площадь</span></li>')+
    '<li><b class="n">≈ '+f.plot+T(' га</b><span>участок</span></li></ul>')+
    T('<p class="src" style="margin-top:12px">3D-модель собрана по фото и видео: решётчатая стена, рёбра кровли сходятся к кольцу над полем. В масштабе диаметр 280 м и высота 70 м. Высота стены, размер кольца и число рёбер оценены по кадрам, чертежей в открытом доступе нет. Цифры: <a href="https://economist.kg/vlast/2026/09/08/bishkek-arena-stoimost-386-mln/" target="_blank" rel="noopener">Economist.kg</a>, <a href="https://weproject.media/articles/detail/v-kyrgyzstane-raskryli-stoimost-stroitelstva-stadiona-bishkek-arena/" target="_blank" rel="noopener">WE Project</a>.</p></div></div>');
}

/* ---------- модель трибун: плавная чаша из 199 секторов ----------
   Каждый сектор лежит на одной общей поверхности: высота зависит только от расстояния до кромки поля,
   поэтому чаша поднимается плавно, без ступенек-коробок. План секторов взят из схемы ticket.kg.
   Профиль подъёма (0.42·d + 0.0052·d², до ~46 м) и контур кромки (112×86 м, радиус углов 20 м) — оценка. */
var Model=(function(){
  var GEO=null,SG={};
  var cv,ctx,raf=null,W=0,H=0,dpr=1,vis=true,io,Q=null,U=null,SP=null,order=null,uorder=null,hovered=null,listHl=null,az=0.55,drag=null,inside=false,last=0,lis=[],cnt={A:0,B:0,C:0,D:0};
  var EL=0.82,DD=560;
  var A=56,B=43,RC=20,AX=A-RC,BZ=B-RC,QA=RC*Math.PI/2,LEN=4*BZ+4*AX+4*QA,HPI=Math.PI/2;
  function toUD(x,z){
    var t;
    if(Math.abs(z)<=BZ&&x>0)return [z+BZ,x-A];
    if(x>AX&&z>BZ){t=Math.atan2(z-BZ,x-AX);return [2*BZ+RC*t,Math.sqrt((x-AX)*(x-AX)+(z-BZ)*(z-BZ))-RC];}
    if(Math.abs(x)<=AX&&z>0)return [2*BZ+QA+(AX-x),z-B];
    if(x<-AX&&z>BZ){t=Math.atan2(z-BZ,x+AX);return [2*BZ+QA+2*AX+RC*(t-HPI),Math.sqrt((x+AX)*(x+AX)+(z-BZ)*(z-BZ))-RC];}
    if(Math.abs(z)<=BZ&&x<0)return [2*BZ+2*QA+2*AX+(BZ-z),-x-A];
    if(x<-AX&&z<-BZ){t=Math.atan2(z+BZ,x+AX);return [4*BZ+2*QA+2*AX+RC*(t+Math.PI),Math.sqrt((x+AX)*(x+AX)+(z+BZ)*(z+BZ))-RC];}
    if(Math.abs(x)<=AX&&z<0)return [4*BZ+3*QA+2*AX+(x+AX),-z-B];
    t=Math.atan2(z+BZ,x-AX);return [4*BZ+3*QA+4*AX+RC*(t+HPI),Math.sqrt((x-AX)*(x-AX)+(z+BZ)*(z+BZ))-RC];
  }
  function fromUD(u,d){
    var t;u=((u%LEN)+LEN)%LEN;
    if(u<2*BZ)return [A+d,-BZ+u];
    u-=2*BZ;if(u<QA){t=u/RC;return [AX+(RC+d)*Math.cos(t),BZ+(RC+d)*Math.sin(t)];}
    u-=QA;if(u<2*AX)return [AX-u,B+d];
    u-=2*AX;if(u<QA){t=HPI+u/RC;return [-AX+(RC+d)*Math.cos(t),BZ+(RC+d)*Math.sin(t)];}
    u-=QA;if(u<2*BZ)return [-A-d,BZ-u];
    u-=2*BZ;if(u<QA){t=Math.PI+u/RC;return [-AX+(RC+d)*Math.cos(t),-BZ+(RC+d)*Math.sin(t)];}
    u-=QA;if(u<2*AX)return [-AX+u,-B-d];
    u-=2*AX;t=3*HPI+u/RC;return [AX+(RC+d)*Math.cos(t),-BZ+(RC+d)*Math.sin(t)];
  }
  function G(d){return d<=0?0:0.42*d+0.0052*d*d;}
  function rgb(hex){return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];}
  function wrap(u,uc){return ((u-uc+LEN*1.5)%LEN)-LEN/2;}
  function mk(p0,p1,p2,p3,col,side,type,kk,out){
    var ax=p1[0]-p0[0],ay=p1[1]-p0[1],azz=p1[2]-p0[2],bx=p3[0]-p0[0],by=p3[1]-p0[1],bz=p3[2]-p0[2];
    var nx=ay*bz-azz*by,ny=azz*bx-ax*bz,nz=ax*by-ay*bx,l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;nx/=l;ny/=l;nz/=l;
    var cx=(p0[0]+p1[0]+p2[0]+p3[0])/4,cy=(p0[1]+p1[1]+p2[1]+p3[1])/4,cz=(p0[2]+p1[2]+p2[2]+p3[2])/4;
    if(type==='w'){if(nx*cx+nz*cz<0){nx=-nx;ny=-ny;nz=-nz;}}else if(ny<0){nx=-nx;ny=-ny;nz=-nz;}
    out.push({v:[p0,p1,p2,p3],c:[cx,cy,cz],n:[nx,ny,nz],col:col,side:side,t:type,k:kk,z:0});
  }
  function pt3(u,d,lift){var q=fromUD(u,d);return [q[0],G(d)+(lift||0),q[1]];}
  function build(){
    Q=[];U=[];SP=[];cnt={A:0,B:0,C:0,D:0};
    var NB=144,raw=[],i,j,k;
    for(i=0;i<NB;i++)raw.push(0);
    var PS=[];
    SEC.forEach(function(s){
      var th=Math.atan2(s.y-CY,s.x-CX),rx=Math.cos(th),ry=Math.sin(th),tx=-ry,ty=rx;
      function w(px,py){return toUD((px-CX)/MPU,(py-CY)/MPU);}
      var c0=w(s.x,s.y),uc=c0[0];
      var d0=Math.max(0,w(s.x-rx*s.h/2,s.y-ry*s.h/2)[1]),d1=w(s.x+rx*s.h/2,s.y+ry*s.h/2)[1];
      var ua=uc+wrap(w(s.x-tx*s.w/2,s.y-ty*s.w/2)[0],uc),ub=uc+wrap(w(s.x+tx*s.w/2,s.y+ty*s.w/2)[0],uc);
      if(ua>ub){var tmp=ua;ua=ub;ub=tmp;}
      if(d1<d0+1.5)d1=d0+1.5;
      ua+=0.35;ub-=0.35;d0+=0.25;d1-=0.25;
      if(s.tier===1&&d0<8)d0=0.6; /* нижняя кромка первого яруса идёт ровной линией вдоль поля */
      if(ub<ua+0.6){var m=(ua+ub)/2;ua=m-0.3;ub=m+0.3;}
      var b0=Math.floor((((ua%LEN)+LEN)%LEN)/LEN*NB),bn=Math.ceil((ub-ua)/LEN*NB)+1,bins=[];
      for(k=0;k<=bn;k++){var bi=(b0+k)%NB;bins.push(bi);if(d1>raw[bi])raw[bi]=d1;}
      PS.push({s:s,ua:ua,ub:ub,d0:d0,d1:d1,bins:bins});
    });
    /* внешний контур чаши: сглаживаем, но не ниже реальных секторов */
    var dm=[],sm=[];
    for(i=0;i<NB;i++)dm.push(Math.max(raw[(i+NB-1)%NB],raw[i],raw[(i+1)%NB]));
    for(i=0;i<NB;i++){var acc=0;for(k=-5;k<=5;k++)acc+=dm[(i+k+NB)%NB];sm.push(Math.max(dm[i],acc/11)+0.9);}
    function smAt(u){var f=(((u%LEN)+LEN)%LEN)/LEN*NB,i0=Math.floor(f)%NB,fr=f-Math.floor(f);return sm[i0]*(1-fr)+sm[(i0+1)%NB]*fr;}
    PS.forEach(function(o){
      var s=o.s,ua=o.ua,ub=o.ub,d0=o.d0,d1=o.d1,top=true;
      o.bins.forEach(function(bi){if(raw[bi]>d1+4)top=false;});
      /* верхние секторы дотягиваются до общей кромки чаши, чтобы край был ровным */
      function dOut(u){return top?smAt(u)-0.9:d1;}
      SG[s.id]={ua:ua,ub:ub,d0:d0,d1:d1,dOut:dOut};
      var nu=clamp(Math.ceil((ub-ua)/7),1,4),nd=clamp(Math.round((d1-d0)/2.6),2,7);
      if(top)nu=Math.max(nu,2);
      var col=rgb(SIDE[s.side].c),tk=[1,1,.93,.86,.8][s.tier];
      cnt[s.side]++;
      function pp(u,f){return pt3(u,d0+(dOut(u)-d0)*f);}
      for(j=0;j<nd;j++)for(i=0;i<nu;i++){
        var u0=ua+(ub-ua)*i/nu,u1=ua+(ub-ua)*(i+1)/nu;
        mk(pp(u0,j/nd),pp(u1,j/nd),pp(u1,(j+1)/nd),pp(u0,(j+1)/nd),col,s.side,'s',tk*(j%2?0.9:1),Q);
      }
      SP.push({side:s.side,p:[pp(ua,0),pp(ub,0),pp(ub,1),pp(ua,1)]});
    });
    var conc=[40,46,92],wallc=[52,58,118];
    for(i=0;i<NB;i++){
      var ua2=i/NB*LEN,ub2=(i+1)/NB*LEN,da=sm[i],db=sm[(i+1)%NB],ND=5;
      for(j=0;j<ND;j++){
        mk(pt3(ua2,da*j/ND,-0.35),pt3(ub2,db*j/ND,-0.35),pt3(ub2,db*(j+1)/ND,-0.35),pt3(ua2,da*(j+1)/ND,-0.35),conc,null,'u',1,U);
      }
      var qa=fromUD(ua2,da),qb=fromUD(ub2,db),ha=G(da)+1.3,hb=G(db)+1.3;
      mk([qa[0],0,qa[1]],[qb[0],0,qb[1]],[qb[0],hb,qb[1]],[qa[0],ha,qa[1]],wallc,null,'w',i%2?0.9:1,Q);
    }
    order=Q.map(function(_,i){return i;});uorder=U.map(function(_,i){return i;});
    GEO={fromUD:fromUD,toUD:toUD,G:G,LEN:LEN,NB:NB,sm:sm,smAt:smAt,secs:SG};
  }
  function size(){
    if(!cv)return;
    dpr=Math.min(window.devicePixelRatio||1,2);
    var r=cv.getBoundingClientRect();W=Math.max(1,r.width);H=Math.max(1,r.height);
    cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);draw();
  }
  function inPoly(p,x,y){
    var i,j,r=false;
    for(i=0,j=p.length-1;i<p.length;j=i++){
      if(((p[i][1]>y)!==(p[j][1]>y))&&(x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0]))r=!r;
    }
    return r;
  }
  var PR=null;
  function cam(){
    var cs=Math.cos(az),sn=Math.sin(az),ce=Math.cos(EL),se=Math.sin(EL),sc=Math.min(W*0.45/122,H*0.43/104),ox=W*0.5,oy=H*0.53;
    var f=function(x,y,z){
      var xr=x*cs-z*sn,zr=x*sn+z*cs,dpp=-y*se+zr*ce+DD,k=sc*DD/dpp;
      return [ox+xr*k,oy-(y*ce+zr*se)*k,dpp];
    };
    f.cs=cs;f.sn=sn;f.ce=ce;f.se=se;return f;
  }
  function path(pts){
    ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
    for(var i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
    ctx.closePath();
  }
  function drawList(list,ord,P,hl){
    var cs=P.cs,sn=P.sn,ce=P.ce,se=P.se,i,q,Lx=-0.32,Ly=0.78,Lz=-0.54;
    for(i=0;i<list.length;i++){q=list[i];q.z=-q.c[1]*se+(q.c[0]*sn+q.c[2]*cs)*ce;}
    ord.sort(function(a,b){return list[b].z-list[a].z;});
    for(i=0;i<ord.length;i++){
      q=list[ord[i]];
      var nxr=q.n[0]*cs-q.n[2]*sn,nzr=q.n[0]*sn+q.n[2]*cs,dot=nxr*Lx+q.n[1]*Ly+nzr*Lz;
      var b=(0.56+0.44*Math.max(0,dot))*q.k,r=Math.round(q.col[0]*b),g=Math.round(q.col[1]*b),bl=Math.round(q.col[2]*b);
      var a=q.v,p0=P(a[0][0],a[0][1],a[0][2]),p1=P(a[1][0],a[1][1],a[1][2]),p2=P(a[2][0],a[2][1],a[2][2]),p3=P(a[3][0],a[3][1],a[3][2]);
      ctx.globalAlpha=(q.t==='s'&&hl&&q.side!==hl)?0.2:1;
      var cstr='rgb('+r+','+g+','+bl+')';
      ctx.beginPath();ctx.moveTo(p0[0],p0[1]);ctx.lineTo(p1[0],p1[1]);ctx.lineTo(p2[0],p2[1]);ctx.lineTo(p3[0],p3[1]);ctx.closePath();
      ctx.fillStyle=cstr;ctx.fill();if(ctx.globalAlpha===1){ctx.strokeStyle=cstr;ctx.lineWidth=0.7;ctx.stroke();}
      if(q.t==='w'){ctx.beginPath();ctx.moveTo(p3[0],p3[1]);ctx.lineTo(p2[0],p2[1]);ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=1.1;ctx.stroke();}
    }
    ctx.globalAlpha=1;
  }
  function draw(){
    if(!cv||!ctx||!Q)return;
    var P=cam(),hl=hovered||listHl,i,k;PR=P;
    ctx.clearRect(0,0,W,H);
    /* площадка вокруг поля и газон */
    var ap=[];for(i=0;i<72;i++){var q=fromUD(i/72*LEN,0.3);ap.push(P(q[0],0,q[1]));}
    path(ap);ctx.fillStyle='#262B5C';ctx.fill();
    path([P(-52.5,0,-34),P(52.5,0,-34),P(52.5,0,34),P(-52.5,0,34)]);ctx.fillStyle='#1E6A45';ctx.fill();
    for(k=0;k<7;k++){var x0=-52.5+k*15;path([P(x0,0,-34),P(x0+7.5,0,-34),P(x0+7.5,0,34),P(x0,0,34)]);ctx.fillStyle='rgba(255,255,255,.06)';ctx.fill();}
    ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=1;
    path([P(-52.5,0,-34),P(52.5,0,-34),P(52.5,0,34),P(-52.5,0,34)]);ctx.stroke();
    path([P(0,0,-34),P(0,0,34)]);ctx.stroke();
    var cc=[];for(i=0;i<28;i++)cc.push(P(Math.cos(i/28*Math.PI*2)*9.15,0,Math.sin(i/28*Math.PI*2)*9.15));
    path(cc);ctx.stroke();
    path([P(-52.5,0,-20.2),P(-36,0,-20.2),P(-36,0,20.2),P(-52.5,0,20.2)]);ctx.stroke();
    path([P(52.5,0,-20.2),P(36,0,-20.2),P(36,0,20.2),P(52.5,0,20.2)]);ctx.stroke();
    drawList(U,uorder,P,null);
    drawList(Q,order,P,hl);
    /* буквы трибун над верхней кромкой */
    var R=[['A',0,112,52],['B',118,0,44],['C',0,-112,52],['D',-118,0,44]];
    ctx.font='700 12px Unbounded, system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    R.forEach(function(r){
      var p=P(r[1],r[3],r[2]);
      ctx.globalAlpha=(hl&&hl!==r[0])?0.35:1;
      ctx.beginPath();ctx.arc(p[0],p[1],13,0,Math.PI*2);ctx.fillStyle=SIDE[r[0]].c;ctx.fill();
      ctx.lineWidth=2;ctx.strokeStyle='#121636';ctx.stroke();
      ctx.fillStyle='#121636';ctx.fillText(r[0],p[0],p[1]+.5);
    });
    ctx.globalAlpha=1;ctx.textAlign='left';ctx.textBaseline='alphabetic';
    if(hl){ctx.font='600 14px Geologica, system-ui, sans-serif';ctx.fillStyle='#fff';ctx.fillText(SIDE[hl].nm+', '+SIDE[hl].sub+': '+cnt[hl]+T(' секторов'),16,H-18);}
    else{ctx.font='400 13px Geologica, system-ui, sans-serif';ctx.fillStyle='rgba(241,242,247,.7)';ctx.fillText(T('Потяните, чтобы повернуть'),16,H-18);}
  }
  function pick(x,y){
    if(!PR||!SP)return null;
    var best=null,bz=1e9,i,s,poly,z;
    for(i=0;i<SP.length;i++){
      s=SP[i];poly=s.p.map(function(v){return PR(v[0],v[1],v[2]);});
      if(inPoly(poly,x,y)){z=(poly[0][2]+poly[2][2])/2;if(z<bz){bz=z;best=s.side;}}
    }
    return best;
  }
  function frame(ts){
    if(!cv||!ctx){raf=null;return;}
    if(!last)last=ts;
    var dt=Math.min(0.05,(ts-last)/1000);last=ts;
    if(!RM&&!drag&&!inside)az+=dt*0.12;
    draw();raf=requestAnimationFrame(frame);
  }
  function start(){if(RM){draw();return;}if(!raf&&vis){last=0;raf=requestAnimationFrame(frame);}}
  function stop(){if(raf){cancelAnimationFrame(raf);raf=null;}}
  function pt(e){var r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
  function onMove(e){
    var p=pt(e);
    if(drag){az=drag.az+(p[0]-drag.x)*0.012;}
    else hovered=pick(p[0],p[1]);
    if(RM)draw();
  }
  function onDown(e){drag={x:pt(e)[0],az:az};try{cv.setPointerCapture(e.pointerId);}catch(x){}}
  function onUp(){drag=null;}
  function onEnter(){inside=true;}
  function onLeave(){inside=false;drag=null;hovered=null;if(RM)draw();}
  function listOn(k){return function(){listHl=k;if(RM)draw();};}
  return {geo:function(){if(!GEO)build();return GEO;},mount:function(){
    cv=$('#model-cv');if(!cv||!cv.getContext)return;ctx=cv.getContext('2d');if(!ctx)return;
    if(!Q)build();size();
    window.addEventListener('resize',size);
    cv.addEventListener('pointermove',onMove);cv.addEventListener('pointerdown',onDown);
    cv.addEventListener('pointerup',onUp);cv.addEventListener('pointercancel',onUp);
    cv.addEventListener('pointerenter',onEnter);cv.addEventListener('pointerleave',onLeave);
    lis=$$('.sidelist li[data-sd]');
    lis.forEach(function(li){
      var k=li.getAttribute('data-sd');li._on=listOn(k);li._off=listOn(null);
      li.addEventListener('mouseenter',li._on);li.addEventListener('mouseleave',li._off);
    });
    if(window.IntersectionObserver){
      io=new IntersectionObserver(function(en){vis=en[0].isIntersecting;if(vis)start();else stop();},{threshold:0});
      io.observe(cv);
    }
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){if(cv)draw();});
    start();
  },unmount:function(){
    stop();if(io){io.disconnect();io=null;}
    window.removeEventListener('resize',size);
    lis.forEach(function(li){li.removeEventListener('mouseenter',li._on);li.removeEventListener('mouseleave',li._off);});
    lis=[];hovered=null;listHl=null;cv=null;ctx=null;
  }};
})();
function modelBlock(){
  var cnt={A:0,B:0,C:0,D:0},tiers={A:{},B:{},C:{},D:{}},i,sd;
  for(i=0;i<SEC.length;i++){sd=SEC[i].side;cnt[sd]++;tiers[sd][SEC[i].tier]=1;}
  var about={A:T('Длинная сторона вдоль поля. Здесь центральные ложи и самые дорогие места.'),
             B:T('Торец арены. На концертах сцену обычно ставят с этой стороны.'),
             C:T('Вторая длинная сторона. Ряд узких лож по всей длине второго яруса.'),
             D:T('Противоположный торец. Отсюда видно всё поле целиком.')};
  var rows=['A','C','B','D'].map(function(k){
    return '<li data-sd="'+k+'"><i style="--c:'+SIDE[k].c+'"></i><div><b>'+SIDE[k].nm+'</b>'+
      '<small>'+SIDE[k].sub+T(', ярусы ')+Object.keys(tiers[k]).sort().join(', ')+'</small>'+
      '<p class="sm mut">'+about[k]+'</p></div><span class="sm dim n">'+cnt[k]+T(' сект.</span></li>');
  }).join('');
  return T('<div class="modelrow"><div class="modelbox"><canvas id="model-cv" role="img" aria-label="Объёмная модель чаши Арены: трибуны плавно поднимаются от поля, 199 секторов на четырёх ярусах"></canvas></div>')+
    '<ul class="sidelist">'+rows+'</ul></div>';
}

/* ---------- вид с места ----------
   Та же чаша, что на схеме трибун (Model.geo): секторы, ряды, крыша с проёмом.
   Камера стоит на уровне глаз сидящего зрителя (1,2 м над ступенью).
   Это модель, а не фото: высоты рядов и крыши оценочные. */
var SeatView=(function(){
  var cv=null,ctx=null,W=0,H=0,dpr=1,F=1,eye=null,yaw=0,pit=0,yaw0=0,pit0=0,drag=null,rq=0;
  var BOWL=null,SC=null,ev=null,sid=null,seat=null,label='';
  var NEAR=0.3,ROW=0.85,SEATW=0.52,EYEH=1.2;
  var fx,fy,fz,rx,rz,ux,uy,uz;
  function ih(a,b,c){
    var x=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,1442695041)|0;
    x=Math.imul(x^(x>>>13),1274126177);x^=x>>>16;return (x>>>0)/4294967296;
  }
  function sh(str){var h=2166136261,i;for(i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h|0;}
  function lerp(a,b,t){return a+(b-a)*t;}
  function rgbs(c,k,a){
    var r=Math.round(clamp(c[0]*k,0,255)),g=Math.round(clamp(c[1]*k,0,255)),b=Math.round(clamp(c[2]*k,0,255));
    return a==null?'rgb('+r+','+g+','+b+')':'rgba('+r+','+g+','+b+','+a+')';
  }
  function mixc(a,b,t){return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];}

  /* ---- неподвижная часть: бетон чаши, стена, крыша, кольцо света, экраны, секторы ---- */
  function buildBowl(){
    var g=Model.geo(),NB=g.NB,LEN=g.LEN,i,j,k;
    function P(u,d,lift){var q=g.fromUD(u,d);return [q[0],g.G(d)+(lift||0),q[1]];}
    var B={g:g,conc:[],wall:[],roof:[],ribs:[],ring:[],screens:[],faces:[],rim:[]};
    var ymax=0;for(i=0;i<NB;i++)ymax=Math.max(ymax,g.G(g.sm[i]));
    var yi=ymax+10.5,di=-4.5;B.yi=yi;B.ymax=ymax;
    var NBV=NB*2;
    for(i=0;i<NBV;i++){
      var ua=i/NBV*LEN,ub=(i+1)/NBV*LEN,da=g.smAt(ua),db=g.smAt(ub),ND=6;
      for(j=0;j<ND;j++)B.conc.push([P(ua,da*j/ND,-.3),P(ub,db*j/ND,-.3),P(ub,db*(j+1)/ND,-.3),P(ua,da*(j+1)/ND,-.3)]);
      var ha=g.G(da),hb=g.G(db),ra=ha+7.5,rb=hb+7.5;
      var qa=g.fromUD(ua,da+.4),qb=g.fromUD(ub,db+.4);
      B.wall.push([[qa[0],ha-.3,qa[1]],[qb[0],hb-.3,qb[1]],[qb[0],rb,qb[1]],[qa[0],ra,qa[1]]]);
      B.rim.push([qa[0],ha+2.2,qa[1]]);
      /* крыша: от верха стены к внутренней кромке над краем поля, чуть поднимается к центру */
      var NR=5;
      for(j=0;j<NR;j++){
        var t0=j/NR,t1=(j+1)/NR;
        var r0=function(u,dd,y0,t){var q=g.fromUD(u,lerp(dd+.4,di,t));return [q[0],lerp(y0,yi,1-(1-t)*(1-t)),q[1]];};
        B.roof.push({v:[r0(ua,da,ra,t0),r0(ub,db,rb,t0),r0(ub,db,rb,t1),r0(ua,da,ra,t1)],t:(t0+t1)/2});
      }
      if(i%3===0){
        var rib=[];for(j=0;j<=NR;j++){var t=j/NR,q2=g.fromUD(ua,lerp(da+.4,di,t));rib.push([q2[0],lerp(ra,yi,1-(1-t)*(1-t))-.6,q2[1]]);}
        B.ribs.push(rib);
      }
      var qr=g.fromUD(ua,di+1.2);B.ring.push([qr[0],yi-2.6,qr[1]]);
    }
    /* четыре экрана под кромкой крыши, по углам */
    [[40,30],[-40,30],[-40,-30],[40,-30]].forEach(function(c){
      var u=g.toUD(c[0],c[1])[0],a=g.fromUD(u-6,di+2),b=g.fromUD(u+6,di+2);
      B.screens.push([[a[0],yi-12,a[1]],[b[0],yi-12,b[1]],[b[0],yi-4.5,b[1]],[a[0],yi-4.5,a[1]]]);
    });
    /* секторы: куски около 3×3 м, внутри ряды через 0,85 м */
    SEC.forEach(function(s){
      var o=g.secs[s.id];if(!o)return;
      var dm=o.dOut((o.ua+o.ub)/2),nu=Math.max(1,Math.ceil((o.ub-o.ua)/3)),nd=Math.max(1,Math.ceil((dm-o.d0)/3));
      var rowsN=Math.max(1,Math.floor((dm-o.d0)/ROW));
      for(j=0;j<nd;j++)for(i=0;i<nu;i++){
        var u0=lerp(o.ua,o.ub,i/nu),u1=lerp(o.ua,o.ub,(i+1)/nu),f0=j/nd,f1=(j+1)/nd;
        var pp=function(u,f){return P(u,o.d0+(o.dOut(u)-o.d0)*f,0);};
        var v=[pp(u0,f0),pp(u1,f0),pp(u1,f1),pp(u0,f1)];
        var rows=[];for(k=Math.ceil(f0*rowsN+1e-6);k<f1*rowsN-1e-6;k++)rows.push((k/rowsN-f0)/(f1-f0));
        B.faces.push({id:s.id,s:s,o:o,v:v,u0:u0,u1:u1,f0:f0,f1:f1,rowsN:rowsN,rows:rows,
          c:[(v[0][0]+v[2][0])/2,(v[0][1]+v[2][1])/2,(v[0][2]+v[2][2])/2]});
      }
    });
    return B;
  }

  /* ---- точка глаза для сектора и, если выбрано, конкретного кресла ---- */
  function eyeFor(id,r,c){
    if(!BOWL)BOWL=buildBowl();
    var g=BOWL.g,o=g.secs[id],s=SMAP[id];if(!o||!s)return null;
    var f=r?(r-.5)/s.rows:.5,u=c?o.ub-(c-.5)/s.cols*(o.ub-o.ua):(o.ua+o.ub)/2;
    u=clamp(u,o.ua+.3,o.ub-.3);
    var d=o.d0+(o.dOut(u)-o.d0)*f,q=g.fromUD(u,d);
    return {x:q[0],y:g.G(d)+EYEH,z:q[1],step:g.G(d),u:u,d:d};
  }

  /* ---- сцена события: цвета, люди, сцена или поле ---- */
  function buildScene(e){
    var g=BOWL.g,stage=hasStage(e),cm=catMap(e),seed=sh(e.id);
    var SEAT=[178,70,46],CROWD=[58,52,70],EMPTY=[96,40,32];
    var CL=[[42,44,66],[60,58,82],[88,70,78],[205,200,214],[30,32,52],[120,98,110],[164,72,62],[70,96,140]];
    var sc={stage:stage,people:{},col:{},ppl:[],e:e};
    BOWL.faces.forEach(function(f){
      var id=f.id,sale=!!cm[id],b=sale?base(e,id):0,o=f.o,s=f.s,arr=[];
      var sid2=sh(id),r,m;
      var r0=Math.ceil(f.f0*f.rowsN-1e-6),r1=Math.ceil(f.f1*f.rowsN-1e-6);
      for(r=r0;r<r1&&r<f.rowsN;r++){
        var ff=(r+.5)/f.rowsN;if(ff<f.f0||ff>=f.f1)continue;
        var pr=Math.min(.97,b+(1-r/f.rowsN)*.07);
        var m0=Math.ceil((f.u0-o.ua)/SEATW),m1=Math.floor((f.u1-o.ua)/SEATW);
        for(m=m0;m<m1;m++){
          if(!sale||ih(seed,sid2+r*977,m)>=pr)continue;
          var u=o.ua+(m+.5)*SEATW,d=o.d0+(o.dOut(u)-o.d0)*ff,q=g.fromUD(u,d),hv=ih(sid2,r,m*31+7);
          arr.push(q[0],g.G(d),q[1],hv);
        }
      }
      sc.people[f.id+'|'+f.u0+'|'+f.f0]=arr;
      f.fill=sale?b:0;
    });
    sc.CL=CL.map(function(c){return c;});sc.SEAT=SEAT;sc.CROWD=CROWD;sc.EMPTY=EMPTY;
    /* стоячие зоны на поле */
    if(stage){
      (preset(e).zones||[]).forEach(function(z){
        if(!cm[z.id])return;
        var x0=(z.x-CX)/MPU,x1=(z.x+z.w-CX)/MPU,z0=(z.y-CY)/MPU,z1=(z.y+z.h-CY)/MPU,area=(x1-x0)*(z1-z0);
        var n=Math.min(2600,Math.round(area*1.6*Math.min(.95,base(e,z.id)+.1))),zs=sh(z.id),i;
        for(i=0;i<n;i++)sc.ppl.push(lerp(x0,x1,ih(zs,i,1)),0,lerp(z0,z1,ih(zs,i,2)),ih(zs,i,3));
      });
      var ST=preset(e).stage,sx0=(ST.x-CX)/MPU,sx1=(ST.x+ST.w-CX)/MPU,sz0=(ST.y-CY)/MPU,sz1=(ST.y+ST.h-CY)/MPU;
      sc.st={x0:Math.min(sx0,sx1),x1:Math.max(sx0,sx1),z0:Math.min(sz0,sz1),z1:Math.max(sz0,sz1)};
      sc.st.deep=(sc.st.x1-sc.st.x0)<(sc.st.z1-sc.st.z0);
    }
    return sc;
  }

  /* ---- камера и проекция с отсечением по ближней плоскости ---- */
  function setCam(){
    var cp=Math.cos(pit);fx=Math.sin(yaw)*cp;fy=Math.sin(pit);fz=Math.cos(yaw)*cp;
    var rl=Math.sqrt(fx*fx+fz*fz)||1;rx=-fz/rl;rz=fx/rl;
    ux=-rz*fy;uy=rz*fx-rx*fz;uz=rx*fy;
  }
  function cam(p){var dx=p[0]-eye.x,dy=p[1]-eye.y,dz=p[2]-eye.z;return [dx*rx+dz*rz,dx*ux+dy*uy+dz*uz,dx*fx+dy*fy+dz*fz];}
  function scr(c){return [W/2+c[0]*F/c[2],H/2-c[1]*F/c[2],c[2]];}
  function proj(p){var c=cam(p);return c[2]>NEAR?scr(c):null;}
  function clipPoly(pts){
    var cs=pts.map(cam),out=[],i,a,b,inA,inB,t,allIn=true,allOut=true;
    for(i=0;i<cs.length;i++){if(cs[i][2]>NEAR)allOut=false;else allIn=false;}
    if(allOut)return null;
    if(allIn)return cs.map(scr);
    for(i=0;i<cs.length;i++){
      a=cs[i];b=cs[(i+1)%cs.length];inA=a[2]>NEAR;inB=b[2]>NEAR;
      if(inA)out.push(scr(a));
      if(inA!==inB){t=(NEAR-a[2])/(b[2]-a[2]);out.push(scr([lerp(a[0],b[0],t),lerp(a[1],b[1],t),NEAR]));}
    }
    return out.length>2?out:null;
  }
  function path(q){ctx.beginPath();ctx.moveTo(q[0][0],q[0][1]);for(var i=1;i<q.length;i++)ctx.lineTo(q[i][0],q[i][1]);ctx.closePath();}
  function poly(pts,fill,stroke,lw){var q=clipPoly(pts);if(!q)return null;path(q);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw||1;ctx.stroke();}return q;}
  function seg(a,b,stroke,lw){
    var ca=cam(a),cb=cam(b),t;
    if(ca[2]<=NEAR&&cb[2]<=NEAR)return;
    if(ca[2]<=NEAR){t=(NEAR-ca[2])/(cb[2]-ca[2]);ca=[lerp(ca[0],cb[0],t),lerp(ca[1],cb[1],t),NEAR];}
    if(cb[2]<=NEAR){t=(NEAR-cb[2])/(ca[2]-cb[2]);cb=[lerp(cb[0],ca[0],t),lerp(cb[1],ca[1],t),NEAR];}
    var p=scr(ca),q=scr(cb);ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();
  }
  function dist(c){var dx=c[0]-eye.x,dy=c[1]-eye.y,dz=c[2]-eye.z;return Math.sqrt(dx*dx+dy*dy+dz*dz);}

  /* ---- рисование ---- */
  function draw(){
    rq=0;if(!cv||!ctx||!SC||!eye)return;
    setCam();
    var e=SC.e,i,j,q,g=BOWL.g,HZ=[21,24,50],stage=SC.stage,lit=stage?1:1.18;
    /* небо в проёме крыши */
    var sky=ctx.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,'#070920');sky.addColorStop(.6,'#151a44');sky.addColorStop(1,'#1d2150');
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    for(i=0;i<70;i++){
      var sa=ih(7,i,1)*Math.PI*2,sr=ih(7,i,2)*36;q=proj([Math.cos(sa)*sr,BOWL.yi+60,Math.sin(sa)*sr*.8]);
      if(q){ctx.fillStyle='rgba(255,255,255,'+(.25+ih(7,i,3)*.5).toFixed(2)+')';ctx.fillRect(q[0],q[1],1.2,1.2);}
    }
    /* пол арены */
    var fl=[];for(i=0;i<96;i++){var w=g.fromUD(i/96*g.LEN,.2);fl.push([w[0],0,w[1]]);}
    poly(fl,stage?'#1b1a34':'#17482f');
    if(!stage){
      poly([[-52.5,0,-34],[52.5,0,-34],[52.5,0,34],[-52.5,0,34]],'#1f6a44');
      for(i=0;i<7;i++){var x0=-52.5+i*15;poly([[x0,0,-34],[x0+7.5,0,-34],[x0+7.5,0,34],[x0,0,34]],'rgba(255,255,255,.05)');}
      var LC='rgba(255,255,255,.62)',lw0=1.3;
      poly([[-52.5,.02,-34],[52.5,.02,-34],[52.5,.02,34],[-52.5,.02,34]],null,LC,lw0);
      seg([0,.02,-34],[0,.02,34],LC,lw0);
      var cc=[];for(i=0;i<36;i++)cc.push([Math.cos(i/36*Math.PI*2)*9.15,.02,Math.sin(i/36*Math.PI*2)*9.15]);poly(cc,null,LC,lw0);
      [-1,1].forEach(function(sg){
        poly([[sg*52.5,.02,-20.2],[sg*36,.02,-20.2],[sg*36,.02,20.2],[sg*52.5,.02,20.2]],null,LC,lw0);
        poly([[sg*52.5,.02,-9.2],[sg*47,.02,-9.2],[sg*47,.02,9.2],[sg*52.5,.02,9.2]],null,LC,lw0);
        var gx=sg*52.5,gb=sg*54.2;
        poly([[gx,0,-3.66],[gx,2.44,-3.66],[gx,2.44,3.66],[gx,0,3.66]],'rgba(255,255,255,.08)','rgba(255,255,255,.9)',1.4);
        poly([[gx,2.44,-3.66],[gb,0,-3.66],[gb,0,3.66],[gx,2.44,3.66]],'rgba(255,255,255,.06)',null);
      });
      var pl=[[-30,-8],[-22,10],[-10,-16],[-4,4],[6,14],[11,-10],[20,2],[28,-14],[34,9],[-48,0],[48,1]];
      /* игроки: голова и форма, две команды */
      pl.forEach(function(p,pi){var a=proj([p[0],1.55,p[1]]),b=proj([p[0],0,p[1]]);if(!a||!b)return;
        var hr2=Math.max(.8,.12*F/a[2]),w2=Math.max(1.4,.46*F/a[2]),hh=Math.max(2,b[1]-a[1]);
        ctx.fillStyle='rgba(0,0,0,.28)';ctx.fillRect(a[0]-w2*.2,b[1]-1,w2*1.6,Math.max(1,hr2*.6));
        ctx.fillStyle=pi%2?'#f2f2fa':'#ffb629';ctx.fillRect(a[0]-w2/2,a[1],w2,hh*.55);
        ctx.fillStyle='#1b1d33';ctx.fillRect(a[0]-w2/2,a[1]+hh*.55,w2,hh*.45);
        ctx.fillStyle='#d9b08c';ctx.beginPath();ctx.arc(a[0],a[1]-hr2*.8,hr2,0,Math.PI*2);ctx.fill();});
    }else{
      var st=SC.st;poly([[st.x0,0,st.z0],[st.x1,0,st.z0],[st.x1,0,st.z1],[st.x0,0,st.z1]],'#120f22');
      drawFloorCrowd();
    }
    /* бетон чаши, задняя стена, огни лож вдоль кромки */
    for(i=0;i<BOWL.conc.length;i++){var cq=BOWL.conc[i];q=clipPoly(cq);if(!q)continue;path(q);ctx.fillStyle=rgbs([62,54,72],lit*(.85+.15*(i%6)/6));ctx.fill();}
    for(i=0;i<BOWL.wall.length;i++){q=clipPoly(BOWL.wall[i]);if(!q)continue;path(q);ctx.fillStyle=i%2?'#1b1c34':'#1e1f39';ctx.fill();}
    for(i=0;i<BOWL.rim.length;i++){q=proj(BOWL.rim[i]);if(!q)continue;var rr=Math.max(.6,.5*F/q[2]);ctx.fillStyle='rgba(255,214,150,.55)';ctx.fillRect(q[0]-rr,q[1]-rr*.5,rr*2,rr);}
    /* секторы и сцена: от дальних к ближним */
    var items=[];
    BOWL.faces.forEach(function(f){items.push({k:0,f:f,d:dist(f.c)});});
    if(stage)stageQuads().forEach(function(s){items.push({k:1,s:s,d:dist(s.c)});});
    items.sort(function(a,b){return b.d-a.d;});
    for(i=0;i<items.length;i++){if(items[i].k)drawStage(items[i].s);else drawFace(items[i].f,items[i].d,lit,HZ);}
    /* крыша, рёбра, кольцо света, экраны */
    for(i=0;i<BOWL.roof.length;i++){
      var rf=BOWL.roof[i];q=clipPoly(rf.v);if(!q)continue;path(q);
      ctx.fillStyle=rgbs([30,31,56],.85+rf.t*.45);ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.6;ctx.stroke();
    }
    for(i=0;i<BOWL.ribs.length;i++){var rb2=BOWL.ribs[i];for(j=0;j<rb2.length-1;j++){
      var dm=dist(rb2[j]);seg(rb2[j],rb2[j+1],'rgba(150,152,190,'+(.55-.3*Math.min(1,dm/200)).toFixed(2)+')',Math.max(.6,Math.min(6,.5*F/dm)));}}
    var RN=BOWL.ring.length;
    for(i=0;i<RN;i++)seg(BOWL.ring[i],BOWL.ring[(i+1)%RN],'rgba(70,72,110,.9)',Math.max(.6,Math.min(5,.35*F/dist(BOWL.ring[i]))));
    for(i=0;i<RN;i+=2){
      q=proj(BOWL.ring[i]);if(!q)continue;var gl=Math.max(1.4,Math.min(26,1.6*F/q[2]));
      ctx.fillStyle='rgba(255,236,196,.08)';ctx.fillRect(q[0]-gl,q[1]-gl*.6,gl*2,gl*1.6);
      ctx.fillStyle='rgba(255,248,230,.95)';ctx.fillRect(q[0]-gl*.2,q[1]-gl*.1,gl*.4,gl*.3);
    }
    BOWL.screens.forEach(function(sv,si){
      q=clipPoly(sv);if(!q)return;path(q);
      var gr=ctx.createLinearGradient(q[0][0],q[0][1],q[2%q.length][0],q[2%q.length][1]);
      gr.addColorStop(0,stage?'#3d5dff':'#2a8a5a');gr.addColorStop(1,stage?'#b8c8ff':'#d8f0e0');
      ctx.fillStyle=gr;ctx.fill();ctx.strokeStyle='#0c0e20';ctx.lineWidth=Math.max(1,.25*F/dist(sv[0]));ctx.stroke();
    });
    if(stage)drawBeams();
    /* подпись */
    ctx.font='500 12px Geologica, system-ui, sans-serif';
    var tw=ctx.measureText(label).width;
    ctx.fillStyle='rgba(8,10,28,.62)';ctx.fillRect(8,8,tw+16,24);
    ctx.fillStyle='rgba(255,255,255,.94)';ctx.fillText(label,16,25);
  }
  function drawFace(f,dd,lit,HZ){
    var q=clipPoly(f.v);if(!q)return;
    var hz=Math.min(.42,dd/320),shade=lit*(1-Math.min(.28,Math.max(0,(f.c[1]-6)/90)));
    var base=f.fill>0?mixc(SC.SEAT,SC.CROWD,Math.min(.8,f.fill*.85)):SC.EMPTY;
    var col=mixc(base,HZ,hz),cs=rgbs(col,shade);
    path(q);ctx.fillStyle=cs;ctx.fill();ctx.strokeStyle=cs;ctx.lineWidth=.6;ctx.stroke();
    /* ряды: тёмные ступени между рядами кресел */
    if(q.length===4&&f.rows.length){
      var lw=.22*F/dd;
      if(lw>.35){
        ctx.strokeStyle='rgba(16,10,22,'+(.5-hz*.6).toFixed(2)+')';ctx.lineWidth=Math.min(lw,14);ctx.beginPath();
        for(var r=0;r<f.rows.length;r++){var t=f.rows[r];
          ctx.moveTo(lerp(q[0][0],q[3][0],t),lerp(q[0][1],q[3][1],t));ctx.lineTo(lerp(q[1][0],q[2][0],t),lerp(q[1][1],q[2][1],t));}
        ctx.stroke();
      }
    }
    /* зрители: отдельными фигурами, только где их видно */
    var arr=SC.people[f.id+'|'+f.u0+'|'+f.f0];if(!arr||!arr.length)return;
    if(.12*F/dd<.5)return;
    var i,CL=SC.CL;
    for(i=0;i<arr.length;i+=4){
      var px=arr[i],py=arr[i+1],pz=arr[i+2],hv=arr[i+3];
      /* ближайших соседей не рисуем: они закрыли бы полкадра */
      var dx=px-eye.x,dz=pz-eye.z;if(dx*dx+dz*dz<4.8)continue;
      var c=cam([px,py+1.12,pz]);if(c[2]<NEAR+.25)continue;
      var s=scr(c),hr=.115*F/c[2];if(hr>34)continue;var ci=Math.floor(hv*CL.length),k=(1-Math.min(.45,c[2]/300))*lit;
      if(s[0]<-60||s[0]>W+60||s[1]<-60||s[1]>H+200)continue;
      if(hr<1.5){ctx.fillStyle=rgbs(CL[ci],k*1.1);ctx.fillRect(s[0]-hr,s[1]-hr,hr*2,hr*3.4);}
      else{
        var bw=hr*3.6,bh=hr*4.6;
        ctx.fillStyle=rgbs(CL[ci],k*.9);
        ctx.beginPath();if(ctx.roundRect)ctx.roundRect(s[0]-bw/2,s[1]+hr*.9,bw,bh,[hr*1.2,hr*1.2,0,0]);else ctx.rect(s[0]-bw/2,s[1]+hr*.9,bw,bh);ctx.fill();
        ctx.fillStyle=rgbs(hv>.5?[54,40,36]:[32,26,26],k*1.15);
        ctx.beginPath();ctx.arc(s[0],s[1],hr,0,Math.PI*2);ctx.fill();
      }
      if(SC.stage&&hv>.965){var lr=Math.max(1,hr*.6);ctx.fillStyle='rgba(255,250,232,.95)';ctx.fillRect(s[0]+hr*.8,s[1]-hr*1.6,lr,lr*1.4);}
    }
  }
  function drawFloorCrowd(){
    var a=SC.ppl,i,CL=SC.CL;
    for(i=0;i<a.length;i+=4){
      var c=cam([a[i],1.6,a[i+2]]);if(c[2]<NEAR+.5)continue;
      var s=scr(c),hr=.12*F/c[2],hv=a[i+3];
      if(s[0]<-20||s[0]>W+20||s[1]<-20||s[1]>H+40)continue;
      ctx.fillStyle=rgbs(CL[Math.floor(hv*CL.length)],.8);
      ctx.fillRect(s[0]-Math.max(.6,hr),s[1]-Math.max(.6,hr),Math.max(1.2,hr*2),Math.max(1.6,hr*5.5));
      if(hv>.95){ctx.fillStyle='rgba(255,250,230,.9)';ctx.fillRect(s[0],s[1]-Math.max(1,hr*2),Math.max(1,hr),Math.max(1,hr));}
    }
  }
  function stageQuads(){
    var st=SC.st,L=[],ox=(st.x0+st.x1)/2,oz=(st.z0+st.z1)/2,DH=2.2,BH=18;
    function add(v,fill,stroke,glow){L.push({v:v,fill:fill,stroke:stroke,glow:glow,c:[(v[0][0]+v[2][0])/2,(v[0][1]+v[2][1])/2,(v[0][2]+v[2][2])/2]});}
    var x0=st.x0,x1=st.x1,z0=st.z0,z1=st.z1;
    add([[x0,DH,z0],[x1,DH,z0],[x1,DH,z1],[x0,DH,z1]],'#2a2140','rgba(255,182,41,.5)');
    if(st.deep){
      var fr=ox>0?x0:x1,bk=ox>0?x1:x0;
      add([[fr,0,z0],[fr,DH,z0],[fr,DH,z1],[fr,0,z1]],'#171328','rgba(255,182,41,.7)');
      add([[bk,DH,z0-2],[bk,BH,z0-2],[bk,BH,z1+2],[bk,DH,z1+2]],'#0b0d24','rgba(255,182,41,.45)');
      var bb=bk+(ox>0?-.3:.3),zm=(z0+z1)/2;
      add([[bb,5,zm-13],[bb,16,zm-13],[bb,16,zm+13],[bb,5,zm+13]],null,null,['#ff5364','#ffb629']);
      add([[bb,6,z0+2],[bb,15,z0+2],[bb,15,z0+9],[bb,6,z0+9]],null,null,['#3d5dff','#9fb4ff']);
      add([[bb,6,z1-9],[bb,15,z1-9],[bb,15,z1-2],[bb,6,z1-2]],null,null,['#3d5dff','#9fb4ff']);
      add([[fr,BH+.5,z0-2],[bk,BH+.5,z0-2],[bk,BH+.5,z1+2],[fr,BH+.5,z1+2]],'#14152c','rgba(255,236,196,.6)');
    }else{
      var fz2=oz>0?z0:z1,bz=oz>0?z1:z0,xm=(x0+x1)/2;
      add([[x0,0,fz2],[x0,DH,fz2],[x1,DH,fz2],[x1,0,fz2]],'#171328','rgba(255,182,41,.7)');
      add([[x0-2,DH,bz],[x0-2,BH,bz],[x1+2,BH,bz],[x1+2,DH,bz]],'#0b0d24','rgba(255,182,41,.45)');
      var bz2=bz+(oz>0?-.3:.3);
      add([[xm-16,5,bz2],[xm-16,16,bz2],[xm+16,16,bz2],[xm+16,5,bz2]],null,null,['#ff5364','#ffb629']);
      add([[x0+3,6,bz2],[x0+3,15,bz2],[x0+12,15,bz2],[x0+12,6,bz2]],null,null,['#3d5dff','#9fb4ff']);
      add([[x1-12,6,bz2],[x1-12,15,bz2],[x1-3,15,bz2],[x1-3,6,bz2]],null,null,['#3d5dff','#9fb4ff']);
      add([[x0-2,BH+.5,fz2],[x1+2,BH+.5,fz2],[x1+2,BH+.5,bz],[x0-2,BH+.5,bz]],'#14152c','rgba(255,236,196,.6)');
    }
    return L;
  }
  function drawStage(s){
    var q=clipPoly(s.v);if(!q)return;path(q);
    if(s.glow){var gr=ctx.createLinearGradient(q[0][0],q[0][1],q[2%q.length][0],q[2%q.length][1]);gr.addColorStop(0,s.glow[0]);gr.addColorStop(1,s.glow[1]);ctx.fillStyle=gr;ctx.fill();}
    else if(s.fill){ctx.fillStyle=s.fill;ctx.fill();}
    if(s.stroke){ctx.strokeStyle=s.stroke;ctx.lineWidth=Math.max(.8,Math.min(3,.2*F/dist(s.c)));ctx.stroke();}
  }
  function drawBeams(){
    var st=SC.st,ox=(st.x0+st.x1)/2,oz=(st.z0+st.z1)/2,i,BC=['rgba(91,147,255,.07)','rgba(255,83,100,.06)','rgba(255,182,41,.07)'];
    var dx=st.deep?(ox>0?-1:1):0,dz=st.deep?0:(oz>0?-1:1);
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(i=0;i<6;i++){
      var a=(i-2.5)*.36,tx=ox+(dx*Math.cos(a)-dz*Math.sin(a))*80,tz=oz+(dx*Math.sin(a)+dz*Math.cos(a))*80;
      var sx=st.deep?ox:lerp(st.x0,st.x1,(i+.5)/6),sz=st.deep?lerp(st.z0,st.z1,(i+.5)/6):oz;
      poly([[sx,18,sz-.8],[sx,18,sz+.8],[tx+5,42,tz+7],[tx-5,42,tz-7]],BC[i%3]);
    }
    ctx.restore();
  }

  /* ---- управление: потянуть, чтобы осмотреться ---- */
  function ask(){if(!rq)rq=requestAnimationFrame(draw);}
  function bind(c){
    c.setAttribute('tabindex','0');
    c.addEventListener('pointerdown',function(ev2){drag={x:ev2.clientX,y:ev2.clientY,yaw:yaw,pit:pit};try{c.setPointerCapture(ev2.pointerId);}catch(x){}});
    c.addEventListener('pointermove',function(ev2){if(!drag)return;
      yaw=clamp(drag.yaw+(ev2.clientX-drag.x)*.0042,yaw0-1.9,yaw0+1.9);
      pit=clamp(drag.pit+(ev2.clientY-drag.y)*.0042,-.75,.6);ask();});
    var up=function(){drag=null;};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
    c.addEventListener('keydown',function(k){
      var m={ArrowLeft:[.12,0],ArrowRight:[-.12,0],ArrowUp:[0,.08],ArrowDown:[0,-.08]}[k.key];
      if(!m)return;k.preventDefault();yaw=clamp(yaw+m[0],yaw0-1.9,yaw0+1.9);pit=clamp(pit+m[1],-.75,.6);ask();});
  }
  function size(){
    dpr=Math.min(window.devicePixelRatio||1,2);
    var rect=cv.getBoundingClientRect();W=Math.max(1,rect.width);H=Math.round(W*.6);
    cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);cv.style.height=H+'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    F=(W/2)/Math.tan(33*Math.PI/180);
  }
  function aim(){
    var t=hasStage(ev)?(function(){var f=focusPt(ev);return [f.x,8,f.z];})():[0,0,0];
    var dx=t[0]-eye.x,dy=t[1]-eye.y,dz=t[2]-eye.z,fl=Math.sqrt(dx*dx+dz*dz);
    yaw0=Math.atan2(dx,dz);pit0=Math.atan2(dy,fl)-.04;yaw=yaw0;pit=pit0;
  }
  /* зрители для 3D-модели: те же места, что в упрощённом виде; на поле плотнее, около 2 человек на м² */
  function crowd(e){
    if(!BOWL)BOWL=buildBowl();
    if(!SC||SC.e!==e)SC=buildScene(e);
    var s=[],f=[],k,i,cm=catMap(e);
    for(k in SC.people){var a=SC.people[k];for(i=0;i<a.length;i++)s.push(a[i]);}
    if(SC.stage)(preset(e).zones||[]).forEach(function(z){
      if(!cm[z.id])return;
      var x0=(z.x-CX)/MPU,x1=(z.x+z.w-CX)/MPU,z0=(z.y-CY)/MPU,z1=(z.y+z.h-CY)/MPU,area=(x1-x0)*(z1-z0);
      var n=Math.min(7000,Math.round(area*2.1*Math.min(.95,base(e,z.id)+.1))),zs=sh(z.id+'3d');
      for(i=0;i<n;i++)f.push(lerp(x0+.4,x1-.4,ih(zs,i,1)),0,lerp(z0+.4,z1-.4,ih(zs,i,2)),ih(zs,i,3));
    });
    return {s:new Float32Array(s),f:new Float32Array(f)};
  }
  return {
    eye:eyeFor,
    crowd:crowd,
    label:function(){return label;},
    show:function(e,id,r,c){
      var el=$('#vfs-cv');if(!el||!el.getContext)return;
      if(el!==cv){cv=el;ctx=cv.getContext('2d');if(!ctx)return;bind(cv);}
      if(!BOWL)BOWL=buildBowl();
      var key=e.id+'|'+id+'|'+(r||0)+'|'+(c||0),same=(ev===e&&sid===id&&seat===key);
      if(!SC||SC.e!==e)SC=buildScene(e);
      ev=e;sid=id;
      if(!same){eye=eyeFor(id,r,c);if(!eye)return;aim();seat=key;}
      label=r?(hasStage(e)?T('Ряд {r}, место {c}, вид на сцену',{r:r,c:c}):T('Ряд {r}, место {c}, вид на поле',{r:r,c:c})):
        (hasStage(e)?T('Середина сектора {id}, вид на сцену',{id:id}):T('Середина сектора {id}, вид на поле',{id:id}));
      size();draw();
    },
    reset:function(){if(!eye)return;yaw=yaw0;pit=pit0;ask();}
  };
})();
function drawView(e,id){
  /* в корзине ряд и место считаются с нуля */
  var it=S.cart.filter(function(i){return i.t==='seat'&&i.sec===id;}).pop();
  SeatView.show(e,id,it?it.r+1:0,it?it.c+1:0);
  seat3d(e,id,it?it.r+1:0,it?it.c+1:0);
}

/* ---------- 3D-модель Арены (js/arena3d.js + media/3d/arena.glb) ----------
   Модель собрана в Blender по фото и видео. Грузится только когда нужна: на странице «Арена в 3D»
   и в «Виде с места». Без WebGL или при ошибке остаётся упрощённый вид. */
var V3={p:null,ready:false,err:false,prog:0,can:null,key:null,cev:null,crowd:null};
function can3d(){
  if(V3.can===null){try{var c=document.createElement('canvas');V3.can=!!(window.WebGLRenderingContext&&(c.getContext('webgl2')||c.getContext('webgl')));}catch(x){V3.can=false;}}
  return V3.can;
}
function load3d(){
  if(V3.p)return V3.p;
  V3.err=false;
  V3.p=new Promise(function(ok,no){
    var s=document.createElement('script');s.src='js/arena3d.js';s.async=true;
    s.onload=function(){
      if(!window.Arena3D){no(new Error('no module'));return;}
      window.Arena3D.load('media/3d/arena-glb.js',function(f){V3.prog=f;prog3d();},1849922).then(function(){V3.ready=true;prog3d();ok();},no);
    };
    s.onerror=function(){no(new Error('script'));};
    document.head.appendChild(s);
  });
  V3.p.catch(function(){V3.p=null;V3.err=true;prog3d();});
  prog3d();
  return V3.p;
}
function prog3d(){
  $$('.a3d-load').forEach(function(el){
    var big=el.getAttribute('data-k')==='page';
    el.textContent=V3.ready?'':(V3.err?(big?T('3D-модель не загрузилась. Обновите страницу или откройте сайт в другом браузере.'):T('3D-модель не загрузилась, показан упрощённый вид')):
      T('Загружаю 3D-модель: {p}%',{p:Math.round(V3.prog*100)}));
    el.hidden=!el.textContent;
  });
}
/* свет и сцена по событию: вечером включены прожекторы, сцена стоит по схеме события */
function ev3d(e){
  var p=preset(e),st=p.stage,hr=+String(e.h).split(':')[0],mo=+String(e.d).slice(5,7);
  var night=hr>=((mo>=4&&mo<=8)?20:18);
  return {time:night?'night':'day',show:st?(e.preset==='EAST'?'east':'north'):'football',
    stage:st?{x0:(st.x-CX)/MPU,x1:(st.x+st.w-CX)/MPU,z0:(st.y-CY)/MPU,z1:(st.y+st.h-CY)/MPU}:null};
}
function seat3d(e,id,r,c){
  var box=$('.vfs-box');if(!box)return;
  if(S.v2d||!can3d()){box.classList.remove('is3d');return;}
  var hold=$('.vfs-3d',box);if(!hold)return;
  function go(){
    if(!document.body.contains(hold)||S.v2d)return;
    var key=e.id+'|'+id+'|'+r+'|'+c;
    if(V3.key===key){window.Arena3D.view(hold,{});}
    else{
      var p=SeatView.eye(id,r,c);if(!p)return;
      var f=focusPt(e),o=ev3d(e);
      if(V3.cev!==e.id){V3.crowd=SeatView.crowd(e);V3.cev=e.id;}
      window.Arena3D.view(hold,{mode:'seat',embed:false,time:o.time,show:o.show,stage:o.stage,eye:{x:p.x,y:p.y,z:p.z},
        look:{x:f.x,y:hasStage(e)?8:0,z:f.z},crowd:V3.crowd,focus:{x:f.x,z:f.z}});
      V3.key=key;
    }
    var cv=window.Arena3D.canvas(),lb=$('.vfs-lbl',box),c2=$('#vfs-cv');
    if(cv&&c2){cv.setAttribute('role','img');cv.setAttribute('aria-label',c2.getAttribute('aria-label'));}
    if(lb)lb.textContent=SeatView.label();
    box.classList.add('is3d');box.classList.remove('loading3d');
  }
  if(V3.ready)go();
  else{box.classList.add('loading3d');load3d().then(go,function(){box.classList.remove('loading3d');});}
}
function rel3d(){V3.key=null;if(V3.ready&&window.Arena3D)window.Arena3D.release();}

/* страница «Арена в 3D» */
function crowd3d(show){
  var pre=show==='football'?'FOOTBALL':'EAST',best=null;
  events.forEach(function(x){if(x.preset===pre&&(!best||x.fill>best.fill))best=x;});
  if(!best)return {c:null,f:{x:0,z:0}};
  if(V3.cev!==best.id){V3.crowd=SeatView.crowd(best);V3.cev=best.id;}
  var f=focusPt(best);return {c:V3.crowd,f:{x:f.x,z:f.z}};
}
function chips3d(k,list){
  return '<div class="seg" role="group" aria-label="'+esc(list[0])+'">'+list[1].map(function(o){
    return '<button type="button" class="chip" data-a="a3d" data-k="'+k+'" data-v="'+o[0]+'" aria-pressed="'+(S.a3[k]===o[0])+'">'+o[1]+'</button>';}).join('')+'</div>';
}
function view3d(){
  var fs=!!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
  return T('<div class="page"><section class="wrap sect tight"><h1>Арена в 3D</h1>')+
    T('<p class="lead" style="margin-top:18px">Модель здания и трибун, собранная по фото и видео. Покрутите её снаружи, загляните внутрь и включите вечернюю подсветку.</p></section>')+
    '<section class="wrap a3d-sec"><div class="a3d-shell" id="a3d-shell"><div class="a3d" id="a3d">'+
    T('<img class="a3d-poster" src="media/3d/poster.webp" alt="Bishkek Arena снаружи, кадр из 3D-модели">')+
    '<span class="a3d-load" data-k="page" aria-live="polite" hidden></span></div>'+
    '<div class="a3d-bar">'+chips3d('mode',[T('Откуда смотреть'),[['outside',T('Снаружи')],['inside',T('Внутри')]]])+
      chips3d('time',[T('Время суток'),[['day',T('День')],['sunset',T('Закат')],['night',T('Вечер')]]])+
      chips3d('show',[T('Что на поле'),[['east',T('Концерт')],['football',T('Футбол')]]])+
      T('<div class="seg"><button type="button" class="chip" data-a="a3d-reset">Сбросить вид</button>')+
      (fs?T('<button type="button" class="chip" data-a="a3d-fs">На весь экран</button>'):'')+'</div></div></div>'+
    T('<p class="dim sm a3d-hint">Тяните, чтобы вращать. Колесо мыши или два пальца, чтобы приблизить.</p>')+
    T('<p style="margin-top:18px"><a class="btn red" href="#events">Выбрать место и посмотреть вид с него</a></p></section>')+
    T('<section class="wrap sect"><div class="sect-h"><h2>Что в модели точно, а что оценка</h2></div><div class="a3d-notes">')+
    T('<div><h3>Точно</h3><p class="mut">Диаметр 280 м и высота 70 м. Раскладка 199 секторов на четырёх ярусах повторяет схему ticket.kg.</p></div>')+
    T('<div><h3>Оценено по кадрам</h3><p class="mut">Число рёбер (96), высоты колонн и решётки, уклон кровли, размер проёма над полем, уровень поля и профиль трибун. Чертежей в открытом доступе нет.</p></div>')+
    T('<div><h3>Пока нет в модели</h3><p class="mut">Мачт освещения, деревьев и окружения, лож, проходов между ярусами, настоящего орнамента фасада.</p></div>')+
    T('<div><h3>Условно</h3><p class="mut">Сцена, экраны и зрители. Зрители расставлены по продажам вымышленного события из афиши.</p></div></div>')+
    T('<p class="src" style="margin-top:16px">Цифры: <a href="https://economist.kg/vlast/2026/09/08/bishkek-arena-stoimost-386-mln/" target="_blank" rel="noopener">Economist.kg</a>, <a href="https://weproject.media/articles/detail/v-kyrgyzstane-raskryli-stoimost-stroitelstva-stadiona-bishkek-arena/" target="_blank" rel="noopener">WE Project</a>. Надпись на фасаде набрана обычным шрифтом, логотип Арены не воспроизводится.</p></section></div>')+foot();
}
function mount3d(){
  var el=$('#a3d');if(!el)return;
  if(!can3d()){var l=$('.a3d-load',el);if(l){l.hidden=false;l.textContent=T('Ваш браузер не показывает 3D-графику. Фото Арены есть в разделе «Арена».');}return;}
  load3d().then(function(){
    if(!document.body.contains(el))return;
    var cr=crowd3d(S.a3.show);
    window.Arena3D.view(el,{mode:S.a3.mode,embed:false,time:S.a3.time,show:S.a3.show,stage:null,crowd:cr.c,focus:cr.f});
    var cv=window.Arena3D.canvas();
    if(cv){cv.setAttribute('role','img');cv.setAttribute('aria-label',T('3D-модель Bishkek Arena. Тяните или нажимайте стрелки влево и вправо, чтобы повернуть.'));}
    el.classList.add('on');
  },function(){});
}

/* ---------- схема ---------- */
var ZCOL='#C23BD6';
function hatch(){return '<defs><pattern id="hx" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" class="hxb"/><line x1="0" y1="0" x2="0" y2="5" class="hxl"/></pattern></defs>';}
function pitchSVG(e){
  var st=preset(e).stage;
  var s='<rect x="'+PITCH.x0.toFixed(1)+'" y="'+PITCH.y0.toFixed(1)+'" width="'+PITCH.w.toFixed(1)+'" height="'+PITCH.h.toFixed(1)+'" rx="4" class="pbg"'+(st?' style="fill:#191C3C"':'')+'/>';
  if(!st){
    s+='<g class="pln"><rect x="'+(PITCH.x0+5).toFixed(1)+'" y="'+(PITCH.y0+5).toFixed(1)+'" width="'+(PITCH.w-10).toFixed(1)+'" height="'+(PITCH.h-10).toFixed(1)+'"/>'+
       '<line x1="'+CX+'" y1="'+(PITCH.y0+5).toFixed(1)+'" x2="'+CX+'" y2="'+(PITCH.y1-5).toFixed(1)+'"/>'+
       '<circle cx="'+CX+'" cy="'+CY+'" r="31"/>'+
       '<rect x="'+(PITCH.x0+5).toFixed(1)+'" y="'+(CY-56).toFixed(1)+'" width="56" height="112"/>'+
       '<rect x="'+(PITCH.x1-61).toFixed(1)+'" y="'+(CY-56).toFixed(1)+'" width="56" height="112"/></g>';
  }
  return s;
}
function fieldSVG(e){
  var pr=preset(e),st=pr.stage,out='';
  if(!st)return '';
  (pr.zones||[]).forEach(function(z){
    var av=freeIn(e,z.id),sale=onSale(e,z.id),gone=sale&&av<=0,cl=['sec','zone'];
    if(!sale||gone)cl.push('out');else if(av<200)cl.push('low');
    if(S.pick===z.id)cl.push('sel');
    var lab=z.nm+(sale?(gone?T(', мест нет'):T(', осталось ')+av):T(', не в продаже'));
    out+='<rect x="'+z.x+'" y="'+z.y+'" width="'+z.w+'" height="'+z.h+'" rx="3" class="'+cl.join(' ')+'"'+
      (sale&&!gone?' style="fill:'+ZCOL+'"':'')+
      ' data-a="sec" data-id="'+z.id+'" tabindex="'+(sale&&!gone?0:-1)+'" role="button" aria-label="'+lab+'"'+((!sale||gone)?' aria-disabled="true"':'')+'/>';
    var vert=z.h>z.w*1.25;
    out+='<text class="zl" x="'+(z.x+z.w/2)+'" y="'+(z.y+z.h/2)+'"'+
      (vert?' transform="rotate(-90 '+(z.x+z.w/2)+' '+(z.y+z.h/2)+')"':'')+'>'+esc(z.nm.split(',')[0])+'</text>';
  });
  if(pr.press)out+='<rect x="'+pr.press.x+'" y="'+pr.press.y+'" width="'+pr.press.w+'" height="'+pr.press.h+'" rx="2" class="press"/>';
  out+='<rect x="'+st.x+'" y="'+st.y+'" width="'+st.w+'" height="'+st.h+'" rx="3" class="stg"/>';
  var sx=st.x+st.w/2,sy=st.y+st.h/2;
  out+='<text class="stt" x="'+sx+'" y="'+sy+'"'+(pr.vert?' transform="rotate(-90 '+sx+' '+sy+')"':'')+T('>СЦЕНА</text>');
  return out;
}
function bestSectors(e){
  var lo=Math.max(1,minP(e));
  return SEC.map(function(s){
    if(!onSale(e,s.id))return null;
    var m=metrics(e,s.id),fr=pctFree(e,s.id);
    if(fr<=0.02)return null;
    return {id:s.id,v:(1/Math.max(28,m.dist))*1400-Math.abs(m.decl-16)*1.1+Math.min(14,fr*22)-priceOf(e,s.id)/lo*1.6};
  }).filter(Boolean).sort(function(a,b){return b.v-a.v;}).slice(0,8).map(function(x){return x.id;});
}
var PRICEC=['#FFE08A','#FFB629','#FF8A4C','#FF5364','#E04FB0','#A66BFF','#5B93FF','#35C3E8','#2ED3A4','#9BE37A'];
function priceColors(e){
  if(e._pc)return e._pc;
  var cs=catsUsed(e),m={},i;
  for(i=0;i<cs.length;i++)m[cs[i].nm]=PRICEC[Math.min(PRICEC.length-1,i)];
  e._pc=m;return m;
}
function fillFor(e,s){
  if(S.bycost){var c=catFor(e,s.id);return c?priceColors(e)[c.nm]:'#2A3063';}
  return s.fill;
}
var VBF=[0,0,MAPW,MAPH];
function vbStr(v){return v.map(function(n){return Math.round(n*10)/10;}).join(' ');}
function sideLabels(){
  return [['A',CX,MAPH-18],['C',CX,18],['B',MAPW-48,CY],['D',48,CY]].map(function(l){
    return '<g class="sideL" transform="translate('+l[1]+','+l[2]+')"><rect x="-38" y="-12" width="76" height="24" rx="12"/><text y="1">'+SIDE[l[0]].nm+'</text></g>';
  }).join('');
}
function mapSVG(e){
  var best=S.best?bestSectors(e):[],bi={};best.forEach(function(x){bi[x]=1;});
  var p='',i,showLab=!S.zoom?26:0;
  for(i=0;i<SEC.length;i++){
    var s=SEC[i],sale=onSale(e,s.id),fr=pctFree(e,s.id),gone=sale&&fr<=0.004,cl=['sec'];
    if(!sale||gone)cl.push('out');else if(fr<.16)cl.push('low');
    if(bi[s.id]&&!gone)cl.push('best');
    if(S.pick===s.id)cl.push('sel');
    var m=metrics(e,s.id);
    var state=!sale?T('не в продаже'):(gone?T('мест нет'):T('свободно ')+Math.round(fr*100)+T(' процентов'));
    p+='<rect x="'+(s.x-s.w/2).toFixed(1)+'" y="'+(s.y-s.h/2).toFixed(1)+'" width="'+s.w.toFixed(1)+'" height="'+s.h.toFixed(1)+'" rx="2.5"'+
      ' transform="rotate('+s.rot.toFixed(1)+' '+s.x+' '+s.y+')" class="'+cl.join(' ')+'"'+
      ((sale&&!gone)?' style="fill:'+fillFor(e,s)+'"':'')+
      ' data-a="sec" data-id="'+s.id+'" tabindex="'+((sale&&!gone)?0:-1)+'" role="button"'+
      T(' aria-label="Сектор ')+s.id+', '+SIDE[s.side].nm+', '+T('{n} ярус',{n:s.tier})+', '+catName(e,s.id)+', '+T('{n} м',{n:m.dist})+', '+state+'"'+
      ((!sale||gone)?' aria-disabled="true"':'')+'/>';
    if(s.w>=showLab&&s.h>=15)p+='<text class="sl'+((!sale||gone)?' out':'')+(s.w<19?' nr':'')+'" x="'+s.x+'" y="'+s.y+'">'+s.id+'</text>';
  }
  var zd=!!S.zoom;
  return '<svg id="mapsvg" class="'+(zd?'z':'')+'" viewBox="'+vbStr(S.zoom||VBF)+T('" role="group" aria-label="Схема Bishkek Arena, ')+SEC.length+T(' секторов">')+
    hatch()+pitchSVG(e)+p+fieldSVG(e)+(zd?'':sideLabels())+'</svg>'+
   T('<div class="zoomui"><button type="button" data-a="zin" aria-label="Приблизить">+</button><button type="button" data-a="zout" aria-label="Отдалить">−</button>')+
   (zd?T('<button type="button" class="wide" data-a="unzoom" aria-label="Показать всю арену">ВСЯ</button>'):'')+'</div>'+
   (zd?T('<span class="panhint">Тяните, чтобы двигать схему</span>'):'');
}
function legend(e){
  var h='';
  if(S.bycost){
    var pc=priceColors(e);
    h=catsUsed(e).map(function(c){return '<span><i style="--c:'+pc[c.nm]+'"></i>'+esc(c.nm)+', '+fS(c.p)+'</span>';}).join('');
  }else{
    h=['A','C','B','D'].map(function(k){return '<span><i style="--c:'+SIDE[k].c+'"></i>'+SIDE[k].nm+', '+SIDE[k].sub+'</span>';}).join('')+
      T('<span>Чем выше ярус, тем темнее цвет</span>');
  }
  return '<div class="legend">'+h+T('<span><i class="o"></i>Нет мест или не в продаже</span></div>');
}
/* тепловая карта продаж для кабинета */
function heatColor(k){
  var st=[[42,48,99],[91,147,255],[255,182,41],[255,83,100]],x=clamp(k,0,1)*3,i=Math.min(2,Math.floor(x));
  return lerpC(st[i],st[i+1],x-i);
}
function heatSVG(e){
  var p='';
  SEC.forEach(function(s){
    var sale=onSale(e,s.id),k=sale?1-pctFree(e,s.id):0;
    p+='<rect x="'+(s.x-s.w/2).toFixed(1)+'" y="'+(s.y-s.h/2).toFixed(1)+'" width="'+s.w.toFixed(1)+'" height="'+s.h.toFixed(1)+'" rx="2.5" transform="rotate('+s.rot.toFixed(1)+' '+s.x+' '+s.y+')"'+
      ' fill="'+(sale?heatColor(k):'#1B2150')+T('" stroke="#121636" stroke-width=".8"><title>Сектор ')+s.id+': '+(sale?T('продано ')+Math.round(k*100)+'%':T('не в продаже'))+'</title></rect>';
  });
  (preset(e).zones||[]).forEach(function(z){
    var sale=onSale(e,z.id),k=sale?1-pctFree(e,z.id):0;
    p+='<rect x="'+z.x+'" y="'+z.y+'" width="'+z.w+'" height="'+z.h+'" rx="3" fill="'+(sale?heatColor(k):'#1B2150')+'" stroke="#121636" stroke-width="1"><title>'+esc(z.nm)+': '+(sale?T('продано ')+Math.round(k*100)+'%':T('не в продаже'))+'</title></rect>';
  });
  var st=preset(e).stage;
  if(st)p+='<rect x="'+st.x+'" y="'+st.y+'" width="'+st.w+'" height="'+st.h+'" rx="3" fill="#fff"/>';
  return '<svg viewBox="0 0 '+MAPW+' '+MAPH+T('" role="img" aria-label="Тепловая карта продаж по секторам">')+pitchSVG(e)+p+'</svg>';
}

/* ---------- зум и перемещение схемы ---------- */
function clampVB(v){
  var w=clamp(v[2],150,MAPW),h=w*MAPH/MAPW;
  return [clamp(v[0],-30,MAPW+30-w),clamp(v[1],-30,MAPH+30-h),w,h];
}
function applyVB(){
  var s=$('#mapsvg');if(!s)return;
  s.setAttribute('viewBox',vbStr(S.zoom||VBF));
  if(S.zoom)s.classList.add('z');else s.classList.remove('z');
}
function centerOn(id,w){
  var o=isFan(id)?FMAP[id]:null,cxp,cyp;
  if(o){cxp=o.x+o.w/2;cyp=o.y+o.h/2;}else{cxp=SMAP[id].x;cyp=SMAP[id].y;}
  var h=w*MAPH/MAPW;
  return clampVB([cxp-w/2,cyp-h/2,w,h]);
}
function animVB(to){
  to=clampVB(to);
  var from=(S.zoom||VBF).slice();
  if(RM||!$('#mapsvg')){S.zoom=to;applyVB();syncZoomUI();return;}
  clearInterval(S.zt);var t=0,st=14;
  S.zt=setInterval(function(){
    t++;var k=t/st,ea=1-Math.pow(1-k,3);
    S.zoom=from.map(function(v,i){return v+(to[i]-v)*ea;});
    applyVB();
    if(t>=st){clearInterval(S.zt);S.zt=null;S.zoom=to;applyVB();syncZoomUI();}
  },16);
}
function syncZoomUI(){var has=!!$('.zoomui [data-a="unzoom"]');if(!!S.zoom!==has)renderMapOnly(true);}
function zoomTo(id){animVB(centerOn(id,320));}
function zoomBy(f){
  var v=(S.zoom||VBF).slice(),w=v[2]*f;
  if(w>=MAPW*0.95){S.zoom=null;renderMapOnly();return;}
  var cx2=v[0]+v[2]/2,cy2=v[1]+v[3]/2,had=!!S.zoom;
  animVB([cx2-w/2,cy2-w*MAPH/MAPW/2,w,w*MAPH/MAPW]);
  if(!had)renderMapOnly(true);
}
function renderMapOnly(keep){
  var e=E(S.ev);if(!e)return;
  var w=$('#mapwrap');if(!w)return;
  w.innerHTML=mapSVG(e);
  if(keep)applyVB();
}
var PAN={on:false,x:0,y:0,vb:null,moved:0,pid:null};
document.addEventListener('pointerdown',function(ev){
  if(!S.zoom)return;
  var sv=ev.target.closest?ev.target.closest('#mapsvg'):null;if(!sv)return;
  PAN.on=true;PAN.pid=ev.pointerId;PAN.x=ev.clientX;PAN.y=ev.clientY;PAN.vb=S.zoom.slice();PAN.moved=0;
  sv.classList.add('drag');
});
document.addEventListener('pointermove',function(ev){
  if(!PAN.on||ev.pointerId!==PAN.pid)return;
  var sv=$('#mapsvg');if(!sv)return;
  var r=sv.getBoundingClientRect(),k=PAN.vb[2]/Math.max(1,r.width);
  var dx=ev.clientX-PAN.x,dy=ev.clientY-PAN.y;
  PAN.moved=Math.max(PAN.moved,Math.abs(dx)+Math.abs(dy));
  clearInterval(S.zt);S.zt=null;
  S.zoom=clampVB([PAN.vb[0]-dx*k,PAN.vb[1]-dy*k,PAN.vb[2],PAN.vb[3]]);
  applyVB();
});
function endPan(){
  if(!PAN.on)return;
  PAN.on=false;PAN.pid=null;
  var sv=$('#mapsvg');if(sv)sv.classList.remove('drag');
  setTimeout(function(){PAN.moved=0;},0);
}
document.addEventListener('pointerup',endPan);
document.addEventListener('pointercancel',endPan);
document.addEventListener('wheel',function(ev){
  var sv=ev.target.closest?ev.target.closest('#mapsvg'):null;if(!sv)return;
  if(!S.zoom&&ev.deltaY>0)return;
  ev.preventDefault();
  var v=(S.zoom||VBF).slice(),f=ev.deltaY>0?1.16:0.86,w=v[2]*f;
  if(w>=MAPW*0.95){if(S.zoom){S.zoom=null;renderMapOnly();}return;}
  w=Math.max(150,w);
  var r=sv.getBoundingClientRect();
  var px=(ev.clientX-r.left)/Math.max(1,r.width),py=(ev.clientY-r.top)/Math.max(1,r.height);
  var ax=v[0]+v[2]*px,ay=v[1]+v[3]*py,had=!!S.zoom;
  clearInterval(S.zt);S.zt=null;
  S.zoom=clampVB([ax-w*px,ay-w*MAPH/MAPW*py,w,w*MAPH/MAPW]);
  if(had)applyVB();else renderMapOnly(true);
},{passive:false});

/* подсказка */
var tipEl=null;
function tipBox(){
  if(!tipEl){tipEl=document.createElement('div');tipEl.className='tip';tipEl.hidden=true;document.body.appendChild(tipEl);}
  return tipEl;
}
function placeTip(ev){
  var t=tipBox();t.hidden=false;
  var h=t.offsetHeight||100,w=220,x=ev.clientX+16,y=ev.clientY+16;
  if(x+w+8>window.innerWidth)x=ev.clientX-w-16;
  if(y+h+8>window.innerHeight)y=Math.max(8,ev.clientY-h-16);
  t.style.left=Math.max(8,x)+'px';t.style.top=Math.max(8,y)+'px';
}
function showSecTip(ev,id){
  var e=E(S.ev);if(!e)return;
  var m=isFan(id)?null:metrics(e,id),fr=pctFree(e,id),sale=onSale(e,id);
  var nm=isFan(id)?FMAP[id].nm:(T('Сектор ')+id);
  var sub=isFan(id)?T('Зона на поле'):(SIDE[SMAP[id].side].nm+', '+T('{n} ярус',{n:SMAP[id].tier}));
  tipBox().innerHTML='<b>'+esc(nm)+'</b><div class="r"><span>'+sub+'</span></div>'+
    '<div class="r"><span>'+esc(catName(e,id))+'</span><b>'+(sale?fS(priceOf(e,id)):T('нет'))+'</b></div>'+
    (m?'<div class="r"><span>'+(hasStage(e)?T('До сцены'):T('До центра поля'))+'</span><b>'+m.dist+T(' м</b></div>')+
       T('<div class="r"><span>Высота, наклон</span><b>')+m.hgt+T(' м, ')+m.decl+'°</b></div>':'')+
    T('<div class="r"><span>Свободно</span><b>')+(!sale?T('не в продаже'):(fr<=0.004?T('нет мест'):Math.round(fr*100)+'%'))+'</b></div>';
  placeTip(ev);
}
function showSeatTip(ev,el){
  var e=E(S.ev);if(!e||!S.pick||isFan(S.pick))return;
  var r=+el.getAttribute('data-r'),c=+el.getAttribute('data-c'),free=!el.disabled;
  tipBox().innerHTML=T('<b>Ряд ')+(r+1)+T(', место ')+(c+1)+'</b>'+
    T('<div class="r"><span>Сектор ')+S.pick+'</span><b>'+esc(catName(e,S.pick))+'</b></div>'+
    '<div class="r"><span>'+(free?T('Свободно'):T('Занято'))+'</span><b>'+(free?fS(priceOf(e,S.pick)):'')+'</b></div>';
  placeTip(ev);
}
function hideTip(){if(tipEl)tipEl.hidden=true;}

/* ---------- панели выбора и заказа ---------- */
function panelPick(e){
  if(!S.pick)return T('<div class="empty"><h3 style="margin-bottom:6px">Выберите сектор на схеме</h3><p class="sm">')+(hasStage(e)?T('Покажем вид с места, расстояние до сцены и свободные кресла.'):T('Покажем вид с места, расстояние до поля и свободные кресла.'))+'</p></div>';
  var id=S.pick,h='';
  if(!onSale(e,id))return '<div class="empty">'+(isFan(id)?esc(FMAP[id].nm):T('Сектор ')+id)+T(' не продаётся на это событие.</div>');
  if(isFan(id)){
    var av=freeIn(e,id),it=S.cart.filter(function(i){return i.t==='fan'&&i.sec===id;})[0],q=it?it.q:0;
    h+='<div class="seat-h"><h3>'+esc(FMAP[id].nm)+'</h3><span class="mut sm">'+fS(priceOf(e,id))+T(', вход без места</span></div>');
    h+=T('<p class="mut sm">Свободно билетов: <b class="n">')+fN(av)+'</b></p>';
    h+=T('<div class="stepper"><button type="button" data-a="f-" aria-label="Меньше билетов">−</button><b class="n" aria-live="polite">')+q+T('</b><button type="button" data-a="f+" aria-label="Больше билетов">+</button></div>');
    h+=T('<p class="dim sm">В этой зоне нет нумерации мест. Билет открывает вход в зону.</p>');
    return h;
  }
  var s=SMAP[id],m=metrics(e,id),fr=pctFree(e,id);
  h+=T('<div class="vfs-h"><h3>Вид с сектора ')+id+'</h3><span class="mut sm">'+esc(catName(e,id))+', '+fS(priceOf(e,id))+'</span></div>';
  h+='<p class="dim sm" style="margin-bottom:10px">'+SIDE[s.side].nm+' ('+SIDE[s.side].sub+'), '+T('{n} ярус, около {cap} мест',{n:s.tier,cap:fN(s.cap)})+'</p>';
  var on3=V3.ready&&!S.v2d&&can3d();
  h+='<div class="vfs-box'+(on3?' is3d':'')+'"><div class="vfs-3d"></div><canvas id="vfs-cv" width="640" height="384" role="img" aria-label="'+esc(hasStage(e)?T('Примерный вид на сцену с сектора {id}. Потяните или нажмите стрелки, чтобы осмотреться',{id:id}):T('Примерный вид на поле с сектора {id}. Потяните или нажмите стрелки, чтобы осмотреться',{id:id}))+'"></canvas>'+
     '<span class="vfs-lbl" aria-hidden="true"></span><span class="a3d-load" aria-live="polite" hidden></span>'+
     (can3d()?'<button type="button" class="vfs-mode" data-a="vfs-mode" aria-pressed="'+(!S.v2d)+'">'+(S.v2d?T('Показать на 3D-модели'):T('Упрощённый вид'))+'</button>':'')+
     '<button type="button" class="vfs-reset" data-a="vfs-reset">'+(hasStage(e)?T('Смотреть на сцену'):T('Смотреть на поле'))+'</button></div>'+
     T('<p class="dim sm vfs-hint">Потяните картинку, чтобы осмотреться. Выберите кресло ниже, и вид покажет его ряд.</p>');
  h+='<div class="stats"><div class="stat"><span>'+(hasStage(e)?T('До сцены'):T('До центра'))+'</span><b>'+m.dist+T(' м</b></div>')+
     T('<div class="stat"><span>Высота</span><b>')+m.hgt+T(' м</b></div>')+
     T('<div class="stat"><span>Наклон</span><b>')+m.decl+'°</b></div>'+
     T('<div class="stat"><span>Свободно</span><b>')+Math.round(fr*100)+'%</b></div></div>';
  var half=Math.ceil(s.cols/2);
  h+=T('<div class="seatwrap"><div class="seat-h"><h3>Кресла</h3><span class="mut sm">Ряды 1–')+s.rows+T(', места 1–')+s.cols+'</span></div>';
  h+='<div class="dirnote">'+(hasStage(e)?T('Сцена в этой стороне'):T('Поле в этой стороне'))+'</div>';
  h+='<div class="grid" style="--c:'+fillFor(e,s)+';grid-template-columns:18px repeat('+half+',minmax(0,1fr)) 8px repeat('+(s.cols-half)+T(',minmax(0,1fr))" role="group" aria-label="Места сектора ')+id+'">';
  var r,c;
  for(r=0;r<s.rows;r++){
    h+='<span class="rl">'+(r+1)+'</span>';
    for(c=0;c<s.cols;c++){
      if(c===half)h+='<span></span>';
      var tk=taken(e,id,r,c),on=S.cart.some(function(i){return i.t==='seat'&&i.sec===id&&i.r===r&&i.c===c;});
      h+='<button type="button" class="seat'+(tk?' tk':'')+(on?' on':'')+'" data-a="seat" data-r="'+r+'" data-c="'+c+'"'+(tk?' disabled':'')+
        T(' aria-label="Ряд ')+(r+1)+T(', место ')+(c+1)+(tk?T(', занято'):'')+'" aria-pressed="'+(on?'true':'false')+'">'+(on?'✓':'')+'</button>';
    }
  }
  h+='</div><p class="dim sm" style="margin-top:10px">'+(s.rows*s.cols<s.cap?T('Показаны ')+(s.rows*s.cols)+T(' мест из примерно ')+fN(s.cap)+'. ':'')+T('Пустая рамка означает, что место занято.</p></div>');
  return h;
}
function desc(i){
  if(i.t==='fan')return FMAP[i.sec].nm+' × '+i.q;
  return T('Сектор ')+i.sec+T(', ряд ')+(i.r+1)+T(', место ')+(i.c+1);
}
function panelCart(e){
  var n=count(),h=T('<h3 style="margin-bottom:12px">Ваш заказ</h3>');
  if(!n)return h+T('<p class="mut sm">Пока пусто. В один заказ помещается до ')+MAXT+T(' билетов.</p>');
  h+='<ul class="items">'+S.cart.map(function(i,k){
    return '<li><span>'+esc(desc(i))+'<br><span class="sm dim">'+esc(catName(e,i.sec))+'</span></span>'+
      '<span class="n" style="white-space:nowrap">'+fS(priceOf(e,i.sec)*(i.t==='fan'?i.q:1))+'<button type="button" class="x" data-a="rm" data-i="'+k+T('" aria-label="Убрать из заказа">✕</button></span></li>');
  }).join('')+'</ul>';
  h+=T('<div class="hold"><span>Места держим за вами</span><b class="holdv">')+holdTxt()+'</b></div>';
  h+=T('<div class="tot"><span class="mut">Билетов: ')+n+'</span><b>'+fS(total(e))+'</b></div>'+fxNote(total(e));
  h+=T('<a class="btn red blk" href="#checkout">Перейти к оплате</a>');
  return h;
}
function syncHold(){if(count()>0){if(!S.holdUntil)S.holdUntil=Date.now()+600000;}else S.holdUntil=null;}
function holdLeft(){return S.holdUntil?Math.round((S.holdUntil-Date.now())/1000):0;}
function holdTxt(){var l=Math.max(0,holdLeft()||600);return Math.floor(l/60)+':'+('0'+(l%60)).slice(-2);}
setInterval(function(){
  if(!S.holdUntil)return;
  if(holdLeft()<=0){
    S.holdUntil=null;S.cart=[];
    toast(T('Время брони истекло, места освобождены'));
    if(S.route==='checkout')location.hash='event-'+S.cartEv;else refresh();
    return;
  }
  var txt=holdTxt();
  $$('.holdv').forEach(function(el){el.textContent=txt;});
},1000);
function refresh(){
  syncHold();
  var e=E(S.ev);if(!e||!$('#mapbox'))return;
  var mb=$('#mapwrap');if(mb)mb.innerHTML=mapSVG(e);
  var lb=$('#legendbox');if(lb)lb.innerHTML=legend(e);
  var pk=$('#pickpanel');if(pk)pk.innerHTML=panelPick(e);
  var ct=$('#cartpanel');if(ct)ct.innerHTML=panelCart(e);
  if(S.pick&&!isFan(S.pick))drawView(e,S.pick);
  bar();
}
function bar(){
  var b=$('#sbar');
  if(S.route==='event'&&S.ev&&count()>0){
    var e=E(S.ev);
    b.innerHTML='<span class="sm">'+count()+T(' бил. <b class="n">')+fS(total(e))+T('</b></span><a class="btn red sm" href="#checkout">К оплате</a>');
    b.hidden=false;
  }else{b.hidden=true;b.innerHTML='';}
}

/* ---------- страницы ---------- */
function foot(){
  return '<footer class="foot"><div class="wrap"><div class="wm2">Bishkek Arena</div><div class="cols3">'+
   T('<div><p style="color:#fff;font-weight:600;margin-bottom:8px">Это концепт сайта</p><p>Не является официальным сайтом Bishkek Arena. Мероприятия в афише, цены, заказы и загрузка секторов вымышлены. Оплата имитируется, деньги не списываются.</p></div>')+
   T('<div><p style="color:#fff;font-weight:600;margin-bottom:8px">Разделы</p><ul><li><a href="#events">Афиша и билеты</a></li><li><a href="#arena">Арена</a></li><li><a href="#visit">Как добраться</a></li><li><a href="#news">Новости</a></li><li><a href="#partners">Организаторам</a></li><li><a href="#admin">Кабинет организатора</a></li></ul></div>')+
   T('<div><p style="color:#fff;font-weight:600;margin-bottom:8px">Откуда данные</p><p>Факты об Арене взяты из публикаций Economist.kg, Kaktus.media, 24.kg и WE Project, ссылки стоят рядом с цифрами. Раскладка 199 секторов повторяет нумерацию и расположение на схеме ticket.kg, контуры нарисованы заново.</p><p style="margin-top:10px">Фото и видео Арены предоставил автор концепта, права на их использование есть.</p><p style="margin-top:10px">Автор концепта: Мирлан Бакиров.</p></div>')+
   '</div></div></footer>';
}
function heroLayer(cls,dup){
  return '<div class="hl '+cls+'"'+(dup?' aria-hidden="true"':'')+'>'+
    T('<div class="heronote">Национальный стадион Кыргызстана</div>')+
    (dup?'<div class="mark"><span>Bishkek</span><span>Arena</span></div>':'<h1 class="mark"><span>Bishkek</span><span>Arena</span></h1>')+
    T('<p class="herop">Самый большой стадион Центральной Азии: ')+fN(CAP)+T(' места для футбола, концертов и больших шоу.</p></div>');
}
function rowEv(x){
  var p=dp(x);
  return '<a class="rowev" href="#event-'+x.id+'"><div class="d"><b class="n">'+p.dd+'</b><span>'+p.mg+', '+p.wl+'</span></div>'+
    '<div class="t"><h3>'+esc(x.t)+'</h3><div class="meta"><span class="tag">'+KIND[x.k]+'</span>'+(x.hot?T('<span class="tag hot">Ажиотаж</span>'):'')+T('<span>Начало в ')+x.h+'</span></div></div>'+
    '<div class="a"><img class="th" src="'+x.img+T('" alt="" loading="lazy"><div class="pr">от<b class="n">')+fS(minP(x))+T('</b></div><span class="btn ink sm">Выбрать места</span></div></a>');
}
var HERO=[['media/v8/hero-sunset.webp',55],['media/v8/hero-night.webp',57],['media/v8/hero-gold.webp',56],['media/v8/hero-sign.webp',53]];
function viewHome(){
  var up=upcoming(),band=up.map(function(x){var p=dp(x);return '<a href="#event-'+x.id+'"><b>'+p.dd+' '+p.mm+'</b>'+esc(x.t)+'</a>';}).join('');
  var nl=news.slice(0,3).map(function(x){var d=new Date(x.d);
    return '<li><time datetime="'+x.d+'">'+d.getDate()+' '+MONG[d.getMonth()]+' '+d.getFullYear()+'</time><a href="#news">'+esc(x.t)+'</a></li>';}).join('');
  return '<section class="scene" id="scene"><div class="stage" id="stage"><div class="lat"></div>'+heroLayer('inkc',false)+
    '<div class="iris"><div class="irin">'+T('<div class="slides" role="img" aria-label="Bishkek Arena с высоты: на закате, ночью с подсветкой фасада">')+HERO.map(function(h,i){
      return '<img class="sl'+i+'" '+(i?'data-src':'src')+'="'+h[0]+'" alt=""'+(i?'':' fetchpriority="high"')+'>';}).join('')+
    '</div><div class="veil"></div>'+heroLayer('light',true)+'</div></div>'+
    T('<div class="herocta"><a class="btn red" href="#events">Афиша и билеты</a><a class="btn wh" href="#arena">Об арене</a></div></div></section>')+
    T('<div class="band" aria-label="Ближайшие события"><div class="run">')+band+band+'</div></div>'+
    T('<section class="wrap sect"><div class="sect-h"><h2>Ближайшие события</h2><a class="more" href="#events">Вся афиша</a></div>')+
    '<div class="rows">'+up.slice(0,3).map(rowEv).join('')+'</div>'+
    T('<p class="src" style="margin-top:14px">События и цены в концепте вымышлены.</p></section>')+
    T('<section class="dusk"><div class="wrap sect"><div class="sect-h"><h2>280 метров в диаметре</h2><p class="mut">Круглая чаша без беговых дорожек: трибуны стоят вплотную к полю. Образ здания взят у юрты.</p></div>')+facadeBlock()+'</div></section>'+
    T('<section class="wrap sect"><div class="sect-h"><h2>Четыре трибуны, 199 секторов</h2><p class="mut">')+TIERN[1]+T(' секторов на первом ярусе, ')+TIERN[2]+T(' на втором, ')+TIERN[3]+T(' на третьем и ')+TIERN[4]+T(' на четвёртом. Четвёртый ярус есть только на длинных сторонах.</p></div>')+modelBlock()+'</section>'+
    '<section class="dusk"><div class="wrap sect"><div class="clip"><figure class="cv cv43"><video muted loop playsinline preload="none" data-poster="media/v8/opening-poster.webp"'+(RM?' controls':' data-auto')+T(' aria-label="Открытие Арены 5 октября: шоу на поле, вид сверху и салют над зданием"><source src="media/v8/opening.mp4" type="video/mp4"></video></figure>')+
    T('<div><h2>Как прошло открытие</h2><p class="mut" style="margin-top:14px;max-width:46ch">Официальное открытие стадиона прошло 5 октября 2026 года. Вход был бесплатным по QR-билетам, на трибунах собралось около 60 тысяч человек. Вечер закончился салютом над Ареной.</p>')+
    T('<ul class="figs" style="margin-top:22px"><li><b class="n">≈60 000</b><span>зрителей на открытии</span></li><li><b class="n">10</b><span>бесплатных автобусных маршрутов</span></li></ul>')+
    T('<p class="src" style="margin-top:12px">Источники: <a href="https://www.zakon.kz/mir/6533949-vse-zamerzli-i-ushli-sotsseti-raznesli-otkrytie-bishkek-areny.html" target="_blank" rel="noopener">Zakon.kz</a>, <a href="https://economist.kg/society/2026/10/01/bishkek-arena-besplatnye-avtobusy/" target="_blank" rel="noopener">Economist.kg</a>.</p></div></div></div></section>')+
    T('<section class="wrap sect"><div class="duo"><div><h2 style="margin-bottom:14px">Как добраться</h2><p class="lead">Арена стоит в селе Орок на юго-западной окраине Бишкека. В дни больших событий мэрия запускала бесплатные автобусы из десяти точек города.</p>')+
    T('<p style="margin-top:20px"><a class="btn ink" href="#visit">Маршруты и вход</a></p></div>')+
    T('<div><h2 style="margin-bottom:14px">Новости</h2><ul class="nl">')+nl+T('</ul><p style="margin-top:16px"><a class="more" href="#news">Все новости</a></p></div></div></section>')+
    T('<section class="redband"><div class="wrap sect"><div class="in"><div><h2>Проводите событие на Арене?</h2><p class="lead" style="margin-top:14px">Своя страница события, схема зала, виртуальная очередь и электронные билеты.</p></div><a class="btn wh" href="#partners">Организаторам</a></div></div></section>')+foot();
}
function viewEvents(){
  var list=sorted().filter(function(x){return S.filter==='all'||x.k===S.filter;});
  var chips=[['all',T('Все')],['concert',T('Концерты')],['football',T('Футбол')],['show',T('Шоу')],['fest',T('Фестивали')]].map(function(c){
    return '<button type="button" class="chip" data-a="flt" data-f="'+c[0]+'" aria-pressed="'+(S.filter===c[0])+'">'+c[1]+'</button>';}).join('');
  var cards=list.map(function(x){
    var p=dp(x);
    return '<a class="evc" href="#event-'+x.id+'"><div class="im"><img src="'+x.img+'" alt="" loading="lazy">'+
      '<div class="dt"><b class="n">'+p.dd+'</b><span>'+p.mm+', '+p.wd+'</span></div>'+
      '<div class="tg"><span class="tag onimg">'+KIND[x.k]+'</span>'+(x.hot?T('<span class="tag hot">Ажиотаж</span>'):'')+'</div></div>'+
      '<h3>'+esc(x.t)+'</h3><div class="meter" aria-hidden="true"><i style="width:'+Math.round(x.fill*100)+'%"></i></div>'+
      '<div class="ft"><span>'+p.dd+' '+p.mg+' '+x.d.slice(0,4)+', '+x.h+T('</span><span>от <b class="n">')+fS(minP(x))+'</b></span></div>'+
      T('<div class="ft"><span>Продано около ')+Math.round(x.fill*100)+'%</span></div></a>';
  }).join('');
  return T('<div class="page"><section class="wrap sect tight"><div class="sect-h"><h1>Афиша</h1><div class="chips">')+chips+'</div></div>'+
    (cards?'<div class="evgrid">'+cards+'</div>':T('<p class="lead">В этой категории пока нет событий. Выберите другую.</p>'))+
    T('<p class="src" style="margin-top:22px">События, цены и загрузка в концепте вымышлены.</p></section></div>')+foot();
}
function stepsHTML(n){
  return '<ol class="steps">'+[T('Событие'),T('Места'),T('Оплата'),T('Билет')].map(function(t,i){
    return '<li class="'+(i+1===n?'on':(i+1<n?'done':''))+'"'+(i+1===n?' aria-current="step"':'')+'>'+t+'</li>';}).join('')+'</ol>';
}
function queueHTML(e){
  return T('<div class="dusk panel queue"><span class="tag am">Виртуальная очередь</span>')+
    T('<p class="mut">Спрос выше обычного. Вы в очереди, страница откроется сама.</p>')+
    T('<div class="qn" id="qn" aria-live="polite">18&nbsp;432</div><p class="mut sm">человек перед вами</p>')+
    '<div class="prog"><i id="qbar"></i></div>'+
    T('<p class="mut sm">Так старт продаж проходит без падения сайта: людей пускают по очереди, а не всех сразу.</p>')+
    T('<button type="button" class="btn gl" data-a="skipq">Пропустить очередь (демо)</button></div>');
}
function viewEvent(e){
  var p=dp(e),body;
  if(e.hot&&!S.qdone[e.id])body=queueHTML(e);
  else body='<div class="maprow"><div class="dusk panel"><div class="maptools"><button type="button" class="chip" data-a="best" aria-pressed="'+S.best+T('">Лучшие места</button>')+
      '<button type="button" class="chip" data-a="bycost" aria-pressed="'+S.bycost+T('">Цвет по цене</button></div>')+
      '<div class="mapbox" id="mapbox"><div id="mapwrap">'+mapSVG(e)+'</div></div><div id="legendbox">'+legend(e)+'</div></div>'+
      '<div class="side"><div class="card vfs" id="pickpanel">'+panelPick(e)+'</div>'+
      '<div class="card" id="cartpanel">'+panelCart(e)+'</div></div></div>';
  return '<div class="page"><section class="wrap sect tight padb"><a class="back" href="#events">'+IC.back+T('Афиша</a>')+stepsHTML(2)+
    '<div class="sect-h"><div><h1 style="font-size:clamp(1.6rem,4.4vw,3rem)">'+esc(e.t)+'</h1>'+
    '<p class="mut" style="margin-top:10px">'+p.long+T(', начало в ')+e.h+'. '+VENUE+'. '+esc(preset(e).nm)+'.</p></div></div>'+body+'</section></div>'+foot();
}
function viewCheckout(e){
  var p=dp(e);
  var items=S.cart.map(function(i){
    return '<li><span class="sm">'+esc(desc(i))+'</span><span class="n sm" style="white-space:nowrap">'+fS(priceOf(e,i.sec)*(i.t==='fan'?i.q:1))+'</span></li>';}).join('');
  return '<div class="page"><section class="wrap sect tight padb"><a class="back" href="#event-'+e.id+'">'+IC.back+T('К выбору мест</a>')+stepsHTML(3)+
    T('<h1 style="font-size:clamp(1.8rem,5vw,3.2rem);margin-bottom:22px">Оплата</h1><div class="cols">')+
    '<form class="card" id="co" novalidate>'+
    T('<div class="fld"><label for="f-n">Имя и фамилия</label><input type="text" id="f-n" autocomplete="name" placeholder="Мирлан Бакиров"></div>')+
    T('<div class="fld"><label for="f-p">Телефон</label><div class="ph"><span>+996</span><input type="tel" id="f-p" inputmode="numeric" autocomplete="tel-national" placeholder="700 123 456"></div></div>')+
    T('<div class="fld"><label for="f-e">Почта (необязательно)</label><input type="email" id="f-e" autocomplete="email" placeholder="name@example.com"></div>')+
    T('<fieldset class="fld"><legend>Способ оплаты</legend><div class="rad">')+
    T('<label><input type="radio" name="pay" id="pay-c" value="c" checked> Банковская карта</label>')+
    T('<label><input type="radio" name="pay" id="pay-el" value="el"> Элкарт</label>')+
    T('<label><input type="radio" name="pay" id="pay-mb" value="mb"> QR из мобильного банка</label></div></fieldset>')+
    '<p class="err" id="co-e" role="alert"></p>'+
    T('<button class="btn red blk" type="submit" id="co-b">Оплатить ')+fS(total(e))+'</button>'+
    T('<p class="dim sm" style="margin-top:12px">Это концепт: оплата имитируется, данные карты не запрашиваются, деньги не списываются.</p></form>')+
    '<aside class="card"><h3 style="font-family:var(--f-b);margin-bottom:6px">'+esc(e.t)+'</h3><p class="mut sm" style="margin-bottom:14px">'+p.long+', '+e.h+'</p>'+
    '<ul class="items">'+items+'</ul>'+
    T('<div class="hold"><span>Места держим за вами</span><b class="holdv">')+holdTxt()+'</b></div>'+
    T('<div class="tot"><span class="mut">Итого</span><b>')+fS(total(e))+'</b></div>'+fxNote(total(e))+'</aside></div></section></div>'+foot();
}
function code(){var A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',c,i;do{c='BA-';for(i=0;i<6;i++)c+=A[Math.floor(Math.random()*A.length)];}while(S.tickets[c]);return c;}
function makeOrder(e,nm,ph){
  var tk=[],sum=total(e);
  S.cart.forEach(function(i){
    if(i.t==='seat'){
      sold[e.id+'|'+i.sec+'|'+i.r+'|'+i.c]=1;
      tk.push({c:code(),w:T('Сектор ')+i.sec+T(', трибуна ')+SMAP[i.sec].side,r:i.r+1,s:i.c+1,p:priceOf(e,i.sec),cat:catName(e,i.sec)});
    }else{
      fanSold[e.id+'|'+i.sec]=(fanSold[e.id+'|'+i.sec]||0)+i.q;
      for(var q=0;q<i.q;q++)tk.push({c:code(),w:FMAP[i.sec].nm,r:null,s:null,p:priceOf(e,i.sec),cat:catName(e,i.sec)});
    }
  });
  tk.forEach(function(t){S.tickets[t.c]={used:false};});
  var o={id:'ORD-'+(2042+S.orders.length),nm:nm,ph:ph,ev:e.id,q:tk.length,sum:sum,tk:tk,ago:T('только что')};
  S.orders.unshift(o);S.last=o;S.cart=[];S.pick=null;S.zoom=null;S.holdUntil=null;
  return o;
}
function viewTicket(){
  var o=S.last,e=E(o.ev),p=dp(e);
  var cards=o.tk.map(function(t){
    return '<article class="tk"><div class="l"><span class="tag" style="justify-self:start">'+esc(t.cat)+'</span>'+
      '<h3>'+esc(e.t)+'</h3><p class="mut sm">'+p.long+', '+e.h+'</p><p class="sm">'+esc(t.w)+'</p>'+
      '<span class="big">'+(t.r?T('Ряд ')+t.r+T(', место ')+t.s:T('Вход в зону на поле'))+'</span>'+
      '<p class="mut sm n">'+fS(t.p)+'</p><p class="dim xs">'+VENUE+'</p></div>'+
      '<div class="r"><div class="qr" data-c="'+t.c+T('" role="img" aria-label="QR-код билета ')+t.c+'"></div><span class="code">'+t.c+'</span></div></article>';
  }).join('');
  return '<div class="page"><section class="wrap sect tight padb">'+stepsHTML(4)+
    '<div class="okb">'+IC.check+T('<div><b>Заказ ')+o.id+T(' оплачен</b>')+
    T('<p class="sm">Демо-оплата. Билетов: ')+o.q+T(', сумма ')+fS(o.sum)+T('. Покажите QR-код на входе.</p></div></div>')+
    '<div class="tks">'+cards+'</div>'+
    T('<div class="chips" style="margin-top:22px"><a class="btn ink" href="#events">Вернуться в афишу</a><a class="btn wh" href="#admin">Проверить билет в кабинете</a></div></section></div>')+foot();
}
function viewArena(){
  var tl=D.timeline.map(function(x){
    return '<li><b>'+x.y+'</b><span class="kt">'+esc(x.t)+'</span><p class="sm mut">'+esc(x.x)+'</p><a class="src" href="'+x.u+'" target="_blank" rel="noopener">'+x.s+'</a></li>';}).join('');
  var gal=[['g-sunset',T('Арена с высоты на закате: белая кровля и красные рёбра фасада'),55],['g-night',T('Ночная подсветка фасада и вывеска Bishkek Arena'),50],
           ['g-oculus',T('Кольцо кровли сверху, внутри видны трибуны'),50],['g-ribs',T('Рёбра кровли и подвесной звук изнутри, подготовка к Играм кочевников'),40],
           ['g-crowd',T('Церемония открытия Игр кочевников с верхнего яруса'),55],['g-roof',T('Кровля на закате, вдали труба ТЭЦ'),55],
           ['g-gold',T('Арена в закатной дымке'),55],['g-flag',T('Почётный караул выносит флаг Кыргызстана'),50],
           ['g-sky',T('Звёздное небо в проекции на кровле, сцена Игр кочевников'),35],['g-muras',T('Арена ночью рядом с манежами Muras United'),45]].map(function(g){
    return '<figure><img src="media/v8/'+g[0]+'.webp" alt="'+g[1]+'" loading="lazy" style="object-position:50% '+g[2]+'%"></figure>';}).join('');
  return T('<div class="page"><section class="wrap sect tight"><h1>Арена</h1>')+
    T('<p class="lead" style="margin-top:18px">Bishkek Arena построили в селе Орок на юго-западной окраине Бишкека. Это национальный футбольный стадион Кыргызстана и самый большой стадион Центральной Азии. Проект начинали как арену на 45 тысяч зрителей, в итоге вместимость выросла до ')+fN(CAP)+T(': международным турнирам высшего уровня нужен стадион минимум на 50 тысяч.</p>')+
    T('<p class="src" style="margin-top:10px">Источники: <a href="https://kaktus.media/doc/544603_kak_idet_stroitelstvo_bishkek_areny_ee_doljny_otkryt_k_31_avgysta._foto_video.html" target="_blank" rel="noopener">Kaktus.media</a>, <a href="https://economist.kg/vlast/2026/10/09/bishkek-arena-stoimost-300-mln/" target="_blank" rel="noopener">Economist.kg</a>.</p>')+
    T('<p style="margin-top:22px"><a class="btn ink" href="#3d">Арена в 3D: снаружи и внутри</a></p></section>')+
    T('<section class="dusk"><div class="wrap sect"><div class="sect-h"><h2>Здание в цифрах</h2><p class="mut">Круглый объём без беговых дорожек, образ взят у кыргызской юрты. Поле соответствует стандартам FIFA и AFC.</p></div>')+facadeBlock()+'</div></section>'+
    T('<section class="wrap sect"><div class="sect-h"><h2>Как устроены трибуны</h2><p class="mut">199 секторов на четырёх ярусах. Цвета совпадают со схемой при покупке билета.</p></div>')+modelBlock()+'</section>'+
    T('<section class="wrap sect tight"><div class="sect-h"><h2>От капсулы до первого концерта</h2></div><ol class="tl">')+tl+'</ol></section>'+
    '<section class="dusk"><div class="wrap sect"><div class="clip clip-v"><figure class="cv cv916"><video muted loop playsinline preload="none" data-poster="media/v8/nomad-poster.webp"'+(RM?' controls':' data-auto')+T(' aria-label="Церемония открытия Игр кочевников: проекции гор на сцене и выезд всадников"><source src="media/v8/nomad.mp4" type="video/mp4"></video></figure>')+
    T('<div><h2>Первое большое шоу</h2><p class="mut" style="margin-top:14px;max-width:46ch">31 августа 2026 года Арена приняла церемонию открытия VI Всемирных игр кочевников. На поле построили горы, на них и на пол проецировали видео, кровлю тоже использовали как экран. Шоу закончилось выступлением 1 500 дронов.</p>')+
    T('<ul class="figs" style="margin-top:22px"><li><b class="n">104</b><span>страны на Играх</span></li><li><b class="n">3 000</b><span>спортсменов</span></li><li><b class="n">1 500</b><span>дронов в финале церемонии</span></li></ul>')+
    T('<p class="src" style="margin-top:12px">Источник: <a href="https://www.sportsvideo.org/2026/09/18/world-nomad-games-raise-the-bar-for-central-asian-sports-broadcasts/" target="_blank" rel="noopener">SVG, 18 сентября 2026</a>. Видео снято с трибун.</p></div></div></div></section>')+
    T('<section class="wrap sect"><div class="sect-h"><h2>Арена в кадре</h2><p class="mut">Съёмка с дрона, с трибун и во время Игр кочевников.</p></div><div class="gal">')+gal+'</div></section>'+foot();
}
function viewVisit(){
  var b=D.buses.map(function(x){return '<li><span>'+x+'</span></li>';}).join('');
  var cmp=T('<svg class="compass" viewBox="0 0 420 320" role="img" aria-label="Расположение трибун: A на юге, B на востоке, C на севере, D на западе">')+
    '<ellipse cx="210" cy="160" rx="170" ry="120" fill="none" stroke="#121636" stroke-width="1.5"/>'+
    '<path d="M95 248A170 120 0 0 0 325 248L288 214A118 76 0 0 1 132 214Z" fill="'+SIDE.A.c+'"/>'+
    '<path d="M325 72A170 120 0 0 0 95 72L132 106A118 76 0 0 1 288 106Z" fill="'+SIDE.C.c+'"/>'+
    '<path d="M331 242A170 120 0 0 0 331 78L294 110A118 76 0 0 1 294 210Z" fill="'+SIDE.B.c+'"/>'+
    '<path d="M89 78A170 120 0 0 0 89 242L126 210A118 76 0 0 1 126 110Z" fill="'+SIDE.D.c+'"/>'+
    '<rect x="150" y="121" width="120" height="78" rx="4" fill="#1E5B3E"/>'+
    '<text x="210" y="240">A</text><text x="210" y="82">C</text><text x="330" y="160">B</text><text x="90" y="160">D</text>'+
    T('<text class="cs" x="210" y="304">юг</text><text class="cs" x="210" y="16">север</text><text class="cs" x="398" y="160">восток</text><text class="cs" x="24" y="160">запад</text></svg>');
  return T('<div class="page"><section class="wrap sect tight"><h1>Как добраться</h1>')+
    T('<p class="lead" style="margin-top:18px">Арена находится в селе Орок, на юго-западной окраине Бишкека. Точное расписание транспорта на конкретное событие публикует мэрия за несколько дней до него.</p>')+
    T('<figure class="wide"><img src="media/v8/w-road.webp" alt="Арена ночью: площадь перед входом, проспект с автобусами и машинами" loading="lazy"></figure></section>')+
    T('<section class="wrap sect tight"><div class="sect-h"><h2>Бесплатные автобусы в дни событий</h2><p class="mut">К официальному открытию 5 октября 2026 года мэрия запустила 10 маршрутов. Автобусы везли зрителей к Арене с 15:00 до 18:00 и развозили обратно после программы. Точки отправления были такими:</p></div>')+
    '<ol class="buses">'+b+'</ol>'+
    T('<p class="src" style="margin-top:12px">Источник: <a href="https://economist.kg/society/2026/10/01/bishkek-arena-besplatnye-avtobusy/" target="_blank" rel="noopener">Economist.kg, 1 октября 2026</a>. На церемонию 31 августа запускали 21 маршрут шаттлов: <a href="https://economist.kg/transport/2026/08/27/shattly-bishkek-arena-31-avgusta/" target="_blank" rel="noopener">Economist.kg, 27 августа 2026</a>. Перед поездкой проверьте актуальное расписание.</p></section>')+
    T('<section class="dusk"><div class="wrap sect"><div class="sect-h"><h2>Если вы приезжаете на событие</h2><p class="mut">Многие едут на концерт из других городов и стран. Коротко о том, что пригодится в Бишкеке.</p></div>')+
    '<div class="trip">'+
      T('<div><h3>Из Казахстана</h3><p>Основной переход на дороге Алматы — Бишкек: «Кордай» с казахстанской стороны и «Ак-Жол» с кыргызской. Автобус из Алматы идёт около четырёх часов, не считая границы.</p><p>Гражданам Казахстана виза не нужна. Въезд по паспорту или удостоверению личности, нужен оригинал. Первые 30 дней регистрироваться не нужно.</p></div>')+
      T('<div><h3>Самолётом</h3><p>Аэропорт «Манас» находится примерно в 23 км к северо-западу от центра Бишкека. Арена стоит на юго-западной окраине города, поэтому из аэропорта удобнее ехать на такси, заказанном через приложение.</p></div>')+
      T('<div><h3>Время</h3><p>Бишкек живёт по UTC+6, на час впереди Казахстана. Время начала в афише и в билете указано местное.</p></div>')+
      T('<div><h3>Деньги</h3><p>Цены на сайте в сомах. Возьмите немного наличных на транспорт и мелкие покупки и заранее проверьте, работает ли ваша карта за границей.</p><p>Рядом с суммой заказа на английском и казахском языках мы показываем примерную сумму в долларах или тенге.</p></div>')+
      T('<div><h3>Связь и карта</h3><p>Сравните роуминг с местной SIM-картой. Скачайте карту города в 2ГИС и сохраните билет в телефоне: у Арены сеть может быть перегружена.</p></div>')+
    '</div>'+
    T('<p class="src" style="margin-top:14px">Источники: <a href="https://www.weproject.media/articles/detail/kontsert-shakiry-v-bishkeke-kak-priekhat-iz-kazakhstana-bez-lishnikh-khlopot/" target="_blank" rel="noopener">WE Project, 7 октября 2026</a>, <a href="https://tonkosti.ru/Аэропорт_Бишкека" target="_blank" rel="noopener">Tonkosti</a>, <a href="https://economist.kg/all/2026/11/10/rubl-prodolzhil-padenie-evro-prevysil-98-somov-kursy-valiut-na-11-noiabria/" target="_blank" rel="noopener">курс НБ КР, Economist.kg</a>. Правила въезда могут меняться, проверьте их перед поездкой.</p></div></section>')+
    T('<section class="wrap sect"><div class="duo"><div><h2 style="margin-bottom:14px">Где ваша трибуна</h2><p class="lead">Буква трибуны и номер сектора указаны в билете. Первая цифра номера сектора означает ярус: 137 находится на первом, 305 на третьем.</p>')+
    T('<ul class="lst"><li>A, юг: длинная сторона с центральными ложами.</li><li>B, восток: торец, у которого чаще ставят сцену.</li><li>C, север: вторая длинная сторона.</li><li>D, запад: противоположный торец.</li></ul>')+
    T('<p class="src" style="margin-top:12px">Стороны света определены по раскладке секторов на схеме ticket.kg.</p></div><div>')+cmp+'</div></div></section>'+
    T('<section class="dusk"><div class="wrap sect"><div class="duo"><div><h2 style="margin-bottom:14px">Вход по QR-коду</h2><p class="mut" style="max-width:52ch">На концерт Шакиры зрителей пускали по электронным билетам с QR-кодом. Сохраните билет в телефоне заранее: у входа сеть может быть перегружена.</p>')+
    T('<p class="src" style="margin-top:12px">Источник: <a href="https://economist.kg/society/2026/09/30/shakira-bishkek-bilety-mesta-pravila/" target="_blank" rel="noopener">Economist.kg</a>.</p></div>')+
    T('<div><h2 style="margin-bottom:14px">Билеты</h2><p class="mut" style="max-width:52ch">Выберите событие в афише, посмотрите вид с сектора и оплатите места. Билет с QR-кодом появится сразу после оплаты.</p><p style="margin-top:20px"><a class="btn red" href="#events">Открыть афишу</a></p></div></div></div></section>')+foot();
}
function viewNews(){
  var cards=news.map(function(x){
    var d=new Date(x.d);
    return '<article><img src="'+x.img+'" alt="" loading="lazy"><time datetime="'+x.d+'">'+d.getDate()+' '+MONG[d.getMonth()]+' '+d.getFullYear()+'</time>'+
      '<h3>'+esc(x.t)+'</h3><p class="mut sm">'+esc(x.x)+'</p>'+
      '<a class="src" href="'+x.u+T('" target="_blank" rel="noopener">Источник: ')+x.s+'</a></article>';}).join('');
  return T('<div class="page"><section class="wrap sect tight"><h1>Новости</h1>')+
    T('<p class="lead" style="margin-top:18px">Главное об Арене по публикациям СМИ. В рабочей версии сюда подключается лента официальных аккаунтов Арены.</p></section>')+
    '<section class="wrap sect tight"><div class="newsgrid">'+cards+'</div>'+
    T('<p class="src" style="margin-top:22px">Фотографии к новостям иллюстративные: это кадры Арены, но не обязательно с того события, о котором новость.</p></section>')+foot();
}
function viewPartners(){
  var f=[[T('Своя страница события'),T('Страница концерта с вашей афишей, ценами и схемой. Запускается за день, без разработки.')],
   [T('Виртуальная очередь'),T('Когда билеты уходят за минуты, люди заходят по очереди. Сайт не падает в самый дорогой момент.')],
   [T('Вид с места'),T('Покупатель видит, что он увидит со своего кресла. Дорогие секторы продаются увереннее, возвратов меньше.')],
   [T('Электронные билеты'),T('QR-билет сразу после оплаты. Повторный вход по тому же коду не проходит.')],
   [T('Кабинет и отчёты'),T('Продажи по категориям, тепловая карта секторов, проверка билетов на входе.')],
   [T('Ваша база покупателей'),T('Контакты остаются у вас, а не у чужой площадки. Следующий концерт продаётся дешевле.')]];
  return T('<div class="page"><section class="wrap sect tight"><h1 style="max-width:16ch">Продавайте билеты на Арену со своей страницы</h1>')+
    T('<p class="lead" style="margin-top:18px">Платформа ставится рядом с вашим билетным оператором, а не вместо него: часть билетов продаётся на вашей странице, остальные остаются там, где продаются сейчас. Интеграция в чужие базы на старте не нужна, всё работает как виджет и ссылка.</p>')+
    T('<div class="chips" style="margin-top:22px"><a class="btn red" href="#event-e1">Пройти путь покупателя</a><a class="btn wh" href="#admin">Открыть кабинет</a></div></section>')+
    '<section class="wrap sect tight"><div class="big3">'+
    '<div class="card"><b>'+fN(CAP)+T('</b><p class="mut sm">мест на четырёх ярусах. На громких событиях один канал продаж не справляется.</p></div>')+
    T('<div class="card"><b>≈100 000</b><p class="mut sm">человек одновременно попытались зайти на портал GovTicket при старте выдачи бесплатных билетов на открытие Арены. Для части посетителей он стал недоступен.</p></div>')+
    T('<div class="card"><b>12–40 тыс.</b><p class="mut sm">сом: диапазон цен на концерт Шакиры 18 октября. Билеты продавал официальный оператор GovTicket.</p></div></div>')+
    T('<p class="src" style="margin-top:12px">Источники: <a href="https://economist.kg/society/2026/09/21/bishkek-arena-10-tysyach-biletov/" target="_blank" rel="noopener">Economist.kg о выдаче билетов</a>, <a href="https://economist.kg/society/2026/09/30/shakira-bishkek-bilety-mesta-pravila/" target="_blank" rel="noopener">Economist.kg о ценах</a>.</p></section>')+
    T('<section class="wrap sect tight"><div class="sect-h"><h2>Что входит</h2></div><div class="feat">')+
    f.map(function(x){return '<div><h3>'+x[0]+'</h3><p class="mut sm">'+x[1]+'</p></div>';}).join('')+'</div></section>'+
    T('<section class="wrap sect tight"><div class="two"><div class="card"><h3>Что уже работает в концепте</h3><ul class="lst sm">')+
    T('<li>Афиша и схема на 199 секторов с реальной нумерацией.</li><li>Вид на сцену или поле с выбранного сектора.</li>')+
    T('<li>Расстояние, высота и угол наклона для каждого сектора.</li><li>Виртуальная очередь на событии с ажиотажем.</li>')+
    T('<li>Бронь мест на 10 минут, QR-билеты, проверка на входе, кабинет.</li><li>Четыре языка: русский, кыргызский, казахский и английский.</li></ul></div>')+
    T('<div class="card"><h3>Что добавляется под ваш проект</h3><ul class="lst sm">')+
    T('<li>Реальные платежи и договор с оператором.</li><li>Защита от ботов на старте продаж.</li>')+
    T('<li>Другие языки по запросу, например китайский или турецкий.</li><li>Ваш логотип, цвета и домен.</li>')+
    T('<li>Приложение контролёра для сканирования на входе.</li></ul></div></div>')+
    T('<div class="card"><h3 style="margin-bottom:6px">Как начать</h3>')+
    T('<p class="mut">Показ концепта, затем разбор вашего события, затем запуск страницы к началу продаж. Работа по договору.</p></div></section>')+foot();
}
function curve(e,tot){
  /* накопительная кривая за 14 дней: форма условная, конечная точка равна продажам по модели */
  var n=14,v=[],acc=0,w=[],i,sum=0;
  for(i=0;i<n;i++){var x=0.4+hash(e.id+'c'+i)*0.9+(i<2?1.6:0)+(i>10?0.7:0);w.push(x);sum+=x;}
  for(i=0;i<n;i++){acc+=w[i]/sum*tot;v.push(acc);}
  var W=640,H=250,L=56,B=30,TP=22,R=14,max=Math.max(1,tot)*1.08,s='',pts=[],t;
  function X(i){return L+i*(W-L-R)/(n-1);}function Y(val){return H-B-val/max*(H-TP-B);}
  for(t=0;t<=4;t++){var gv=max/4*t,y=Y(gv);s+='<line class="gl" x1="'+L+'" x2="'+(W-R)+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'"/><text x="'+(L-8)+'" y="'+(y+4).toFixed(1)+'" text-anchor="end">'+fN(gv/1000)+'</text>';}
  s+='<text x="'+L+T('" y="12">тыс. билетов</text>');
  for(i=0;i<n;i++)pts.push(X(i).toFixed(1)+' '+Y(v[i]).toFixed(1));
  s+='<path class="ar" d="M'+X(0)+' '+Y(0)+'L'+pts.join('L')+'L'+X(n-1)+' '+Y(0)+'Z"/><path class="ln" d="M'+pts.join('L')+'"/>';
  for(i=0;i<n;i+=3){var d=new Date();d.setDate(d.getDate()-(n-1-i));s+='<text x="'+X(i).toFixed(1)+'" y="'+(H-9)+'" text-anchor="middle">'+('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'</text>';}
  s+='<circle class="pt" cx="'+X(n-1).toFixed(1)+'" cy="'+Y(tot).toFixed(1)+'" r="5"/><text class="v" x="'+(X(n-1)-10).toFixed(1)+'" y="'+(Y(tot)-10).toFixed(1)+'" text-anchor="end">'+fN(tot)+'</text>';
  return '<svg class="chart" viewBox="0 0 '+W+' '+H+T('" role="img" aria-label="Накопительные продажи билетов за 14 дней" style="width:100%;height:auto">')+s+'</svg>';
}
function viewAdmin(){
  var e=E(S.adminEv)||events[0],sl=salesOf(e),t=sl.tot;
  var mine=S.orders.filter(function(o){return o.ev===e.id;});
  var chips=sorted().map(function(x){return '<button type="button" class="chip" data-a="adm" data-id="'+x.id+'" aria-pressed="'+(x.id===e.id)+'">'+esc(x.t)+'</button>';}).join('');
  var cats=sl.cats.map(function(c){
    var pc=c.cap?Math.round(c.sold/c.cap*100):0;
    return '<div class="r"><span>'+esc(c.nm)+' <span class="dim">'+fS(c.p)+'</span></span><span class="n">'+fN(c.sold)+T(' из ')+fN(c.cap)+', '+pc+'%</span><div class="meter"><i style="width:'+pc+'%"></i></div></div>';}).join('');
  var all=S.orders.map(function(o){return{id:o.id,nm:o.nm,ev:o.ev,q:o.q,sum:o.sum,ago:o.ago};}).concat(D.seedOrd).slice(0,8);
  var ord=all.map(function(o){var x=E(o.ev);return '<tr><td class="n">'+o.id+'</td><td>'+esc(o.nm)+'</td><td>'+esc(x?x.t:'')+'</td><td class="n">'+o.q+'</td><td class="n">'+fS(o.sum)+'</td><td class="n dim">'+o.ago+'</td></tr>';}).join('');
  var minD=new Date().toISOString().slice(0,10);
  return T('<div class="page"><section class="wrap sect tight padb"><h1>Кабинет</h1>')+
    T('<p class="lead" style="margin:16px 0 20px">Цифры считаются по той же модели загрузки, что и схема у покупателя. Заказы, оформленные вами в концепте, попадают сюда сразу.</p>')+
    T('<div class="chips" style="margin-bottom:18px" role="group" aria-label="Событие">')+chips+'</div>'+
    T('<div class="kpis"><div class="card kpi"><span>Продано билетов</span><b>')+fN(t.sold)+'</b></div>'+
    T('<div class="card kpi"><span>Выручка</span><b>')+fS(t.rev)+'</b></div>'+
    T('<div class="card kpi"><span>Заполнение</span><b>')+(t.cap?Math.round(t.sold/t.cap*100):0)+'%</b></div>'+
    T('<div class="card kpi"><span>Средняя цена билета</span><b>')+fS(t.sold?t.rev/t.sold:0)+'</b></div>'+
    T('<div class="card kpi"><span>Ваших заказов на событие</span><b>')+mine.length+'</b></div></div>'+
    T('<div class="two"><div class="card"><h3 style="margin-bottom:12px">Продажи за 14 дней</h3>')+curve(e,t.sold)+T('<p class="src" style="margin-top:6px">Форма кривой условная, итог равен текущим продажам.</p></div>')+
    T('<div class="card"><h3 style="margin-bottom:14px">По категориям</h3><div class="catbars">')+cats+'</div></div></div>'+
    T('<div class="two"><div class="card heat"><h3 style="margin-bottom:12px">Тепловая карта секторов</h3>')+heatSVG(e)+T('<div class="heatleg"><span>пусто</span><i></i><span>продано</span></div></div>')+
    T('<div class="card"><h3 style="margin-bottom:8px">Проверка билета на входе</h3>')+
    T('<p class="mut sm">Контролёр вводит код или сканирует QR. Попробуйте <span class="code">BA-DEMO42</span> или код из своего билета, затем повторите: второй проход не разрешается.</p>')+
    T('<form id="scan" style="display:flex;gap:8px;margin-top:14px"><label class="sr" for="scan-i">Код билета</label>')+
    '<input type="text" id="scan-i" placeholder="BA-XXXXXX" autocapitalize="characters" autocomplete="off">'+
    T('<button class="btn ink" type="submit">Проверить</button></form><div id="scan-r" role="status" aria-live="polite"></div>')+
    T('<h3 style="margin:26px 0 10px">Новое событие</h3><form id="ne" novalidate>')+
    T('<div class="fld"><label for="ne-t">Название</label><input type="text" id="ne-t" placeholder="Например, Концерт на Арене"></div>')+
    T('<div class="row2"><div class="fld"><label for="ne-k">Тип</label><select id="ne-k"><option value="concert">Концерт</option><option value="football">Футбол</option><option value="show">Шоу</option><option value="fest">Фестиваль</option></select></div>')+
    T('<div class="fld"><label for="ne-p">Цена 4 яруса, сом</label><input type="number" id="ne-p" min="100" step="50" value="1500"></div></div>')+
    T('<div class="row2"><div class="fld"><label for="ne-d">Дата</label><input type="date" id="ne-d" min="')+minD+'"></div>'+
    T('<div class="fld"><label for="ne-h">Время</label><input type="time" id="ne-h" value="20:00"></div></div>')+
    T('<div class="fld"><label for="ne-s">Схема поля</label><select id="ne-s">')+
    T('<option value="NORTH">Концерт: сцена у северной трибуны</option><option value="EAST">Концерт: сцена у восточной трибуны</option><option value="FOOTBALL">Футбол: поле без сцены</option></select></div>')+
    T('<p class="err" id="ne-e" role="alert"></p><button class="btn red" type="submit">Открыть продажу</button></form></div></div>')+
    T('<div class="card"><h3 style="margin-bottom:10px">Последние заказы</h3><div class="ovf"><table class="tbl"><thead><tr><th>Номер</th><th>Покупатель</th><th>Событие</th><th>Бил.</th><th>Сумма</th><th>Когда</th></tr></thead><tbody>')+ord+'</tbody></table></div></div>'+
    '</section></div>'+foot();
}

/* ---------- очередь ---------- */
function stopQ(){if(S.qt){clearInterval(S.qt);S.qt=null;}}
function runQ(e){
  var n=18432,tot=n;
  S.qt=setInterval(function(){
    var el=$('#qn'),bb=$('#qbar');
    if(!el){stopQ();return;}
    n-=Math.round(520+Math.random()*980);
    if(n<=0){stopQ();S.qdone[e.id]=true;render();return;}
    el.textContent=fN(n);if(bb)bb.style.width=((tot-n)/tot*100)+'%';
  },170);
}

/* ---------- отрисовка и маршруты ---------- */
function render(){
  stopQ();Scene.unmount();Model.unmount();Fac.unmount();hideTip();rel3d();
  var e=S.ev?E(S.ev):null,h;
  if(S.route==='home')h=viewHome();
  else if(S.route==='events')h=viewEvents();
  else if(S.route==='event')h=viewEvent(e);
  else if(S.route==='checkout')h=viewCheckout(E(S.cartEv));
  else if(S.route==='ticket')h=viewTicket();
  else if(S.route==='arena')h=viewArena();
  else if(S.route==='visit')h=viewVisit();
  else if(S.route==='news')h=viewNews();
  else if(S.route==='partners')h=viewPartners();
  else if(S.route==='3d')h=view3d();
  else h=viewAdmin();
  $('#app').innerHTML=h;
  var cur=(S.route==='event'||S.route==='checkout'||S.route==='ticket')?'events':S.route;
  $$('.nav a,.menu > a').forEach(function(a){if(a.getAttribute('href')==='#'+cur)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  bar();
  if(S.route==='home'){Scene.mount();Model.mount();Fac.mount();}
  if(S.route==='arena'){Model.mount();Fac.mount();}
  if(S.route==='3d')mount3d();
  if(S.route==='event'&&e){
    if(e.hot&&!S.qdone[e.id])runQ(e);
    else if(S.pick&&!isFan(S.pick))drawView(e,S.pick);
  }
  if(S.route==='ticket')needQR(function(){
    $$('.qr').forEach(function(el){
      try{var q=window.qrcode(0,'M');q.addData(el.getAttribute('data-c'));q.make();el.innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});}
      catch(x){el.textContent=el.getAttribute('data-c');}
    });
  });
  lazyMedia();
}
/* ролики и их постеры грузим, только когда до них докрутили: главная открывается без 10 МБ видео */
var vio=null;
function lazyMedia(){
  var vs=$$('video[data-poster]');if(!vs.length)return;
  if(!('IntersectionObserver' in window)){vs.forEach(function(v){v.poster=v.getAttribute('data-poster');if(v.hasAttribute('data-auto')){v.autoplay=true;v.preload='auto';}});return;}
  if(!vio)vio=new IntersectionObserver(function(es){es.forEach(function(en){
    var v=en.target;
    if(en.isIntersecting){
      if(!v.poster)v.poster=v.getAttribute('data-poster');
      if(v.hasAttribute('data-auto')&&en.intersectionRatio>0){v.preload='auto';var p=v.play();if(p&&p.catch)p.catch(function(){});}
    }else if(v.hasAttribute('data-auto')&&!v.paused)v.pause();
  });},{rootMargin:'300px 0px'});
  vs.forEach(function(v){vio.observe(v);});
}
var QR=null;
function needQR(cb){
  if(window.qrcode){cb();return;}
  if(!QR){QR=[];var s=document.createElement('script');s.src='js/qrcode.js';s.onload=function(){var q=QR;QR=null;q.forEach(function(f){f();});};document.head.appendChild(s);}
  QR.push(cb);
}
var ROUTES=['home','events','arena','3d','visit','news','partners','admin','checkout','ticket'];
function route(){
  var h=location.hash.slice(1),r='home';
  closeMenu();
  if(h.indexOf('event-')===0){
    var id=h.slice(6);
    if(!E(id)){location.hash='events';return;}
    if(S.ev!==id){S.pick=null;S.zoom=null;S.best=false;if(S.cartEv!==id){S.cart=[];S.holdUntil=null;}}
    S.ev=id;S.cartEv=id;r='event';
  }else if(ROUTES.indexOf(h)>-1)r=h;
  if(r==='checkout'&&(!S.cart.length||!E(S.cartEv))){location.hash=S.cartEv&&E(S.cartEv)?'event-'+S.cartEv:'events';return;}
  if(r==='ticket'&&!S.last){location.hash='events';return;}
  S.route=r;render();window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);

/* меню */
function closeMenu(){var m=$('#menu'),b=$('#burger');if(m&&!m.hidden){m.hidden=true;b.setAttribute('aria-expanded','false');b.textContent=T('Меню');}}
$('#burger').addEventListener('click',function(){
  var m=$('#menu'),open=m.hidden;m.hidden=!open;this.setAttribute('aria-expanded',String(open));this.textContent=open?T('Закрыть'):T('Меню');
});
$('#menu').addEventListener('click',function(ev){if(ev.target.closest('a'))closeMenu();});
document.addEventListener('keydown',function(ev){if(ev.key==='Escape')closeMenu();});

/* ---------- действия ---------- */
function choose(id){
  var e=E(S.ev);if(!e)return;
  if(freeIn(e,id)<=0){toast(isFan(id)?T('В этой зоне билетов нет'):T('В секторе ')+id+T(' мест нет'));return;}
  S.pick=id;zoomTo(id);refresh();
  var p=$('#pickpanel');
  if(p&&window.innerWidth<1001)p.scrollIntoView({behavior:RM?'auto':'smooth',block:'start'});
}
document.addEventListener('click',function(ev){
  var t=ev.target.closest?ev.target.closest('[data-a]'):null;if(!t)return;
  var a=t.getAttribute('data-a'),e=E(S.ev);
  if(a==='sec'){if(PAN.moved>6)return;choose(t.getAttribute('data-id'));}
  else if(a==='bycost'){S.bycost=!S.bycost;renderMapOnly(true);var lg=$('#legendbox');if(lg)lg.innerHTML=legend(e);t.setAttribute('aria-pressed',S.bycost);
    if(S.pick&&!isFan(S.pick)){var pk=$('#pickpanel');if(pk){pk.innerHTML=panelPick(e);drawView(e,S.pick);}}}
  else if(a==='best'){
    S.best=!S.best;t.setAttribute('aria-pressed',S.best);renderMapOnly(true);
    if(S.best)toast(T('Пунктиром обведены секторы с лучшим видом за свои деньги'));
  }
  else if(a==='vfs-reset'){if($('.vfs-box.is3d')&&window.Arena3D)window.Arena3D.reset();else SeatView.reset();}
  else if(a==='vfs-mode'){S.v2d=!S.v2d;V3.key=null;if(S.v2d)rel3d();var pk2=$('#pickpanel');if(pk2&&e){pk2.innerHTML=panelPick(e);drawView(e,S.pick);}}
  else if(a==='a3d'){
    var k3=t.getAttribute('data-k'),v3=t.getAttribute('data-v');S.a3[k3]=v3;
    $$('[data-a="a3d"][data-k="'+k3+'"]').forEach(function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-v')===v3));});
    if(V3.ready&&$('#a3d.on')){
      if(k3==='show'){var cr3=crowd3d(v3);window.Arena3D.view($('#a3d'),{show:v3,crowd:cr3.c,focus:cr3.f});}
      else{var o3={};o3[k3]=v3;window.Arena3D.set(o3);}
    }
  }
  else if(a==='a3d-reset'){if(V3.ready&&$('#a3d.on'))window.Arena3D.reset();}
  else if(a==='a3d-fs'){
    var sh3=$('#a3d-shell');if(!sh3)return;
    var fe=document.fullscreenElement||document.webkitFullscreenElement;
    if(fe){(document.exitFullscreen||document.webkitExitFullscreen).call(document);}
    else{var rq=sh3.requestFullscreen||sh3.webkitRequestFullscreen;if(rq)rq.call(sh3);}
  }
  else if(a==='zin'){zoomBy(0.62);}
  else if(a==='zout'){zoomBy(1.6);}
  else if(a==='unzoom'){clearInterval(S.zt);S.zt=null;S.zoom=null;renderMapOnly();}
  else if(a==='seat'){
    var r=+t.getAttribute('data-r'),c=+t.getAttribute('data-c'),id2=S.pick,k=-1;
    S.cart.forEach(function(i,j){if(i.t==='seat'&&i.sec===id2&&i.r===r&&i.c===c)k=j;});
    if(k>-1)S.cart.splice(k,1);
    else if(count()>=MAXT){toast(T('В один заказ помещается не больше ')+MAXT+T(' билетов'));return;}
    else S.cart.push({t:'seat',sec:id2,r:r,c:c});
    refresh();
  }
  else if(a==='f+'){
    var av=freeIn(e,S.pick),it=S.cart.filter(function(i){return i.t==='fan'&&i.sec===S.pick;})[0];
    if(count()>=MAXT){toast(T('В один заказ помещается не больше ')+MAXT+T(' билетов'));return;}
    if(it){if(it.q>=av){toast(T('Больше билетов в эту зону нет'));return;}it.q++;}else S.cart.push({t:'fan',sec:S.pick,q:1});
    refresh();
  }
  else if(a==='f-'){
    var i2=S.cart.filter(function(i){return i.t==='fan'&&i.sec===S.pick;})[0];
    if(i2){i2.q--;if(i2.q<=0)S.cart.splice(S.cart.indexOf(i2),1);}
    refresh();
  }
  else if(a==='rm'){S.cart.splice(+t.getAttribute('data-i'),1);refresh();}
  else if(a==='flt'){S.filter=t.getAttribute('data-f');render();}
  else if(a==='skipq'){stopQ();S.qdone[S.ev]=true;render();}
  else if(a==='adm'){S.adminEv=t.getAttribute('data-id');var y=window.scrollY;render();window.scrollTo(0,y);}
  else if(a==='fac'){
    S.facade=t.getAttribute('data-k');
    Fac.draw();
    $$('[data-a="fac"]').forEach(function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-k')===S.facade));});
  }
});
document.addEventListener('keydown',function(ev){
  var t=ev.target;
  if((ev.key==='Enter'||ev.key===' ')&&t&&t.getAttribute&&t.getAttribute('data-a')==='sec'){ev.preventDefault();choose(t.getAttribute('data-id'));}
});
document.addEventListener('mousemove',function(ev){
  if(S.route!=='event'||!S.ev||PAN.on){hideTip();return;}
  var t=ev.target,a=t&&t.getAttribute?t.getAttribute('data-a'):null;
  if(a==='sec')showSecTip(ev,t.getAttribute('data-id'));
  else if(a==='seat')showSeatTip(ev,t);
  else hideTip();
});
document.addEventListener('mouseleave',hideTip);
window.addEventListener('scroll',hideTip,{passive:true});
document.addEventListener('submit',function(ev){
  var f=ev.target;
  if(f.id==='co'){
    ev.preventDefault();
    var nm=$('#f-n').value.trim(),ph=$('#f-p').value.replace(/\D/g,''),er=$('#co-e');
    if(nm.length<2){er.textContent=T('Введите имя и фамилию.');$('#f-n').focus();return;}
    if(ph.length!==9){er.textContent=T('Телефон: 9 цифр после +996, например 700 123 456.');$('#f-p').focus();return;}
    er.textContent='';
    var b=$('#co-b');b.disabled=true;b.textContent=T('Обрабатываем оплату…');
    var e2=E(S.cartEv);
    setTimeout(function(){if(S.route!=='checkout')return;makeOrder(e2,nm,'+996'+ph);location.hash='ticket';},1000);
  }
  else if(f.id==='scan'){
    ev.preventDefault();
    var c=$('#scan-i').value.trim().toUpperCase(),r=$('#scan-r'),t=S.tickets[c];
    if(!c){r.className='scan b';r.textContent=T('Введите код билета, например BA-DEMO42.');return;}
    if(!t){r.className='scan b';r.textContent=T('Билет не найден. Проверьте код.');}
    else if(t.used){r.className='scan w';r.textContent=T('Билет уже использован. Повторный вход не разрешён.');}
    else{t.used=true;r.className='scan ok';r.textContent=T('Билет действителен. Проходите.');}
  }
  else if(f.id==='ne'){
    ev.preventDefault();
    var tt=$('#ne-t').value.trim(),dd=$('#ne-d').value,hh=$('#ne-h').value||'20:00',bp=Math.round(+$('#ne-p').value/50)*50,er2=$('#ne-e');
    if(tt.length<3){er2.textContent=T('Введите название события, минимум 3 символа.');$('#ne-t').focus();return;}
    if(!dd){er2.textContent=T('Выберите дату события.');$('#ne-d').focus();return;}
    if(!(bp>=100)){er2.textContent=T('Цена должна быть не меньше 100 сом.');$('#ne-p').focus();return;}
    var pre=$('#ne-s').value,rr=function(x){return Math.round(x/50)*50;};
    var nev={id:'n'+(events.length+1),t:tt,k:$('#ne-k').value,d:dd,h:hh,fill:.04,hot:false,preset:pre,img:'media/v8/ev-day.webp',
      cats:[{nm:T('VIP ложи'),p:rr(bp*7),s:'155-172'},{nm:T('1 ярус'),p:rr(bp*4),s:'101-154'},{nm:T('2 ярус'),p:rr(bp*2.6),s:'201-275'},{nm:T('3 ярус'),p:rr(bp*1.6),s:'301-338'},{nm:T('4 ярус'),p:bp,s:'404-410,423-429'}]};
    if(pre!=='FOOTBALL'){
      nev.zc=(PRESETS[pre].zones||[]).map(function(z){
        var mul=/^Z-V/.test(z.id)?5:(/^Z-(F|GA)/.test(z.id)?3.4:2.8); /* по id, а не по названию: названия переводятся */
        return {id:z.id,nm:z.nm.split(',')[0],p:rr(bp*mul)};
      });
    }
    events.push(nev);S.filter='all';
    toast(T('Продажа открыта: «')+tt+T('» появилось в афише'));location.hash='events';
  }
});
var rzT=null;
window.addEventListener('resize',function(){
  clearTimeout(rzT);rzT=setTimeout(function(){
    if(S.route==='event'&&S.ev&&S.pick&&!isFan(S.pick)){var e=E(S.ev);if(e)drawView(e,S.pick);}
  },120);
});

/* ---------- языки: статичный текст страницы и переключатель ---------- */
function i18nStatic(){
  document.title=T('Bishkek Arena, концепт сайта');
  $$('.top .nav a, #burger, .top .btn, #menu a, #menu small, .wm').forEach(function(el){el.textContent=T(el.textContent.trim());});
  var br=$('.brand');if(br)br.setAttribute('aria-label',T('Bishkek Arena, на главную'));
  var nv=$('.top .nav');if(nv)nv.setAttribute('aria-label',T('Разделы'));
  var cur=I18N.meta;
  function items(cls){return I18N.langs.map(function(l){
    return '<li><a href="?lang='+l.id+location.hash+'" class="'+cls+'" data-lang="'+l.id+'" lang="'+l.html+'" hreflang="'+l.html+'"'+(l.id===cur.id?' aria-current="true"':'')+'>'+
      '<b>'+l.short+'</b><span>'+l.name+'</span></a></li>';}).join('');}
  var box=document.createElement('div');box.className='langs';
  box.innerHTML='<button type="button" class="langbtn" id="langbtn" aria-expanded="false" aria-controls="langlist" aria-label="'+esc(T('Язык сайта'))+': '+cur.name+'">'+
    '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="6.5"/><path d="M1.5 8h13M8 1.5c2 2 2.8 4 2.8 6.5S10 12.5 8 14.5M8 1.5C6 3.5 5.2 5.5 5.2 8S6 12.5 8 14.5"/></svg>'+
    '<span>'+cur.short+'</span></button><ul class="langlist" id="langlist" hidden>'+items('lg')+'</ul>';
  var top=$('.top'),bur=$('#burger');top.insertBefore(box,bur);
  var mm=document.createElement('ul');mm.className='langrow';mm.setAttribute('aria-label',T('Язык сайта'));mm.innerHTML=items('lg');
  var menu=$('#menu');menu.insertBefore(mm,menu.firstChild);
  var btn=$('#langbtn'),lst=$('#langlist');
  function shut(){lst.hidden=true;btn.setAttribute('aria-expanded','false');}
  btn.addEventListener('click',function(ev){ev.stopPropagation();var o=lst.hidden;lst.hidden=!o;btn.setAttribute('aria-expanded',String(o));if(o){var a=lst.querySelector('[aria-current]')||lst.querySelector('a');if(a)a.focus();}});
  document.addEventListener('click',function(ev){if(!box.contains(ev.target))shut();});
  box.addEventListener('keydown',function(ev){
    if(ev.key==='Escape'){shut();btn.focus();}
    if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){var a=$$('a',lst),i=a.indexOf(document.activeElement);if(i<0)return;ev.preventDefault();a[(i+(ev.key==='ArrowDown'?1:a.length-1))%a.length].focus();}
  });
  $$('a[data-lang]').forEach(function(a){a.addEventListener('click',function(ev){ev.preventDefault();I18N.set(a.getAttribute('data-lang'));});});
}
i18nStatic();
route();
})();
