/* Bishkek Arena: языки сайта. Русский — исходный, словари en/ky/kk лежат в js/lang/.
   Язык берётся из ?lang=, затем из сохранённого выбора, затем из языка браузера.
   Смена языка перезагружает страницу, чтобы перерисовать всё сразу, включая холсты. */
(function(){
  var LANGS=[
    {id:'ru',short:'RU',name:'Русский',html:'ru',num:'ru-RU'},
    {id:'ky',short:'KG',name:'Кыргызча',html:'ky',num:'ru-RU'},
    {id:'kk',short:'KZ',name:'Қазақша',html:'kk',num:'ru-RU'},
    {id:'en',short:'EN',name:'English',html:'en',num:'en-US'}
  ];
  var ids=LANGS.map(function(l){return l.id;});
  function store(v){try{if(v)localStorage.setItem('ba-lang',v);return localStorage.getItem('ba-lang');}catch(e){return null;}}
  function pick(){
    var q=(location.search.match(/[?&]lang=(ru|ky|kk|en)\b/)||[])[1];
    if(q){store(q);return q;}
    var s=store();if(s&&ids.indexOf(s)>-1)return s;
    var n=navigator.languages||[navigator.language||''],i,c;
    for(i=0;i<n.length;i++){
      c=String(n[i]).slice(0,2).toLowerCase();
      if(ids.indexOf(c)>-1)return c;
      /* соседи, которые обычно читают по-русски */
      if(['uz','tg','tk','az','hy','be','uk'].indexOf(c)>-1)return 'ru';
    }
    return 'en';
  }
  var lang=pick(),meta=LANGS[ids.indexOf(lang)];
  var DICT={},missing={};
  function T(ru,vars){
    var s=ru;
    if(lang!=='ru'){var d=DICT[lang];if(d&&Object.prototype.hasOwnProperty.call(d,ru))s=d[ru];else missing[ru]=1;}
    if(vars)s=s.replace(/\{(\w+)\}/g,function(m,k){return vars[k]!=null?vars[k]:m;});
    return s;
  }
  /* перевод данных: все строки с кириллицей во вложенных объектах */
  var CY=/[А-Яа-яЁё]/;
  function data(o){
    if(lang==='ru')return o;
    if(typeof o==='string')return CY.test(o)?T(o):o;
    if(Array.isArray(o))return o.map(data);
    if(o&&typeof o==='object'){var r={},k;for(k in o)if(Object.prototype.hasOwnProperty.call(o,k))r[k]=(k==='SECDATA'?o[k]:data(o[k]));return r;}
    return o;
  }
  window.I18N={lang:lang,meta:meta,langs:LANGS,T:T,data:data,missing:missing,
    add:function(id,d){DICT[id]=d;},
    set:function(id){if(ids.indexOf(id)<0||id===lang)return;store(id);
      if(/[?&]lang=/.test(location.search)){
        var q=location.search.replace(/([?&])lang=[a-z]+&?/,'$1').replace(/[?&]$/,'');
        location.replace(location.pathname+q+location.hash);
      }else location.reload();}};
  window.T=T;
  document.documentElement.lang=meta.html;
  /* словарь грузим сразу, пока страница ещё разбирается: так он готов до data.js и app.js */
  if(lang!=='ru')document.write('<script src="js/lang/'+lang+'.js"><\/script>');
})();
