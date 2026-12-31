/* 管理画面で更新した内容(Supabase)を読み込んでから、app.js を起動します。
   つながらないときは、前回の内容 → data.js のサンプル、の順で表示します。 */
(function(){
  var SB=CONFIG.sb||{}, KEY='enu_remote_v1', KEYS=['news','schedule','archive','songs','works','videos'];
  function rpc(fn,body,ms){
    var ctl=window.AbortController?new AbortController():null, t=ctl&&ms?setTimeout(function(){ctl.abort()},ms):0;
    return fetch(SB.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:{'apikey':SB.key,'Content-Type':'application/json'},body:JSON.stringify(body||{}),signal:ctl?ctl.signal:undefined})
      .then(function(r){clearTimeout(t);return r.json().catch(function(){return null}).then(function(d){if(!r.ok){var e=new Error('http');e.status=r.status;e.msg=d&&d.message;throw e}return d})},function(e){clearTimeout(t);throw e});
  }
  /* 送信(匿名メッセージ・お問い合わせ・曲リクエスト)。Promise: 'ok' | 'demo' | reject */
  window.enuSend=function(kind,p){
    if(!SB.url)return Promise.resolve('demo');
    return rpc('enu_send',{p_kind:kind,p_name:p.name||null,p_contact:p.contact||null,p_body:p.body},8000)
      .then(function(){return 'ok'},function(e){if(e&&(e.status===404||e.status===400&&/function|schema/i.test(e.msg||'')))return 'demo';throw e});
  };
  /* 手書きメッセージ。Promise: 'ok' | 'demo' | reject(e.msg) */
  window.enuSendDraw=function(image){
    if(!SB.url)return Promise.resolve('demo');
    return rpc('enu_send_draw',{p_image:image},15000).then(function(){return 'ok'},function(e){if(e&&e.status===404)return 'demo';throw e});
  };

  /* UTAEMO「HPに反映する」連携。反映前(404)は null → これまでの曲リストのまま。
     通信できないときは、この端末に残っている前回の反映分を使います */
  var UT=CONFIG.utaemo||'', UKEY='enu_utaemo_v1', MARK={signature:'s',favorite:'f',learning:'l'};
  function utMap(j){
    if(!j||j.schemaVersion!==1||!Array.isArray(j.songs))return null;
    var str=function(v){return typeof v==='string'?v:''};
    return j.songs.filter(function(x){return x&&str(x.t)}).map(function(x){
      var gs=Array.isArray(x.genres)?x.genres.filter(str):[];
      var m=Array.isArray(x.m)?Object.keys(MARK).filter(function(k){return x.m.indexOf(k)>-1}).map(function(k){return MARK[k]}).join(''):'';
      return {t:x.t,a:str(x.a),g:gs[0]||'',gs:gs,m:m,y:str(x.y),ty:str(x.ty)};
    });
  }
  function utCached(){try{return utMap(JSON.parse(localStorage.getItem(UKEY)||'null'))}catch(e){return null}}
  function utLoad(){
    if(!UT)return Promise.resolve(null);
    var ctl=window.AbortController?new AbortController():null, t=ctl?setTimeout(function(){ctl.abort()},4000):0;
    return fetch(UT,{cache:'no-cache',credentials:'omit',signal:ctl?ctl.signal:undefined}).then(function(r){
      clearTimeout(t);
      if(r.status===404){try{localStorage.removeItem(UKEY)}catch(e){}return null}
      if(!r.ok)throw new Error('feed');
      return r.json().then(function(j){
        var m=utMap(j);if(!m)throw new Error('format');
        try{localStorage.setItem(UKEY,JSON.stringify(j))}catch(e){}
        return m;
      });
    }).catch(function(){clearTimeout(t);return utCached()});
  }
  /* 更新ページの「隠す」と同じ目印(曲名+アーティスト) */
  function songKey(s){var h=5381,v=(s.t+'\u0001'+s.a).replace(/[\s\u3000]/g,'').toLowerCase();for(var i=0;i<v.length;i++)h=((h<<5)+h+v.charCodeAt(i))|0;return (h>>>0).toString(36)}

  function apply(o,ut){
    window.ENU_LIVE={};
    if(ut){
      var hide=o&&Array.isArray(o.songhide)?o.songhide:[];
      DATA.songs=ut.filter(function(s){return hide.indexOf(songKey(s))<0});ENU_LIVE.songs=1;
    }
    if(!o||typeof o!=='object')return;
    KEYS.forEach(function(k){if(k==='songs'&&ut)return;if(Array.isArray(o[k])){DATA[k]=o[k];ENU_LIVE[k]=1}});
    if(o.profile&&typeof o.profile==='object'){DATA.profile=o.profile}
  }
  function start(){
    var s=document.createElement('script');s.src='app.js';document.body.appendChild(s);
  }
  var cached=null;try{cached=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
  var fired=false, got, gotUt;
  function go(){if(fired)return;fired=true;clearTimeout(timer);apply(got===undefined?cached:got,gotUt===undefined?utCached():gotUt);start()}
  function ready(){if(got!==undefined&&gotUt!==undefined)go()}
  var timer=setTimeout(go,1500);   // 遅いときは前回の内容で先に表示
  utLoad().then(function(u){gotUt=u;ready()});
  if(!SB.url){got=null;ready();return}
  rpc('enu_get',{},4000).then(function(o){
    try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}
    got=o;ready();
  },function(){got=cached;ready()});
})();
