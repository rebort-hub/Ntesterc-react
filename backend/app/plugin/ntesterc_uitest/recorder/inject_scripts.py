# -*- coding: utf-8 -*-
"""页面注入脚本：定位器构建 + 操作录制（服务端/Agent CDP 共用）。"""

LOCATOR_JS = r"""
function textOf(el){ return ((el.innerText||el.textContent||'')+'').replace(/\s+/g,' ').trim(); }
function cssPath(el){
  if(!el || el.nodeType!==1) return '';
  if(el.id) return '#'+el.id;
  var path=[];
  while(el && el.nodeType===1 && path.length<6){
    var sel=el.tagName.toLowerCase();
    if(el.name) sel+='[name="'+el.name+'"]';
    else if(el.className && typeof el.className==='string'){
      var c=el.className.trim().split(/\s+/)[0];
      if(c) sel+='.'+c;
    }
    var parent=el.parentNode;
    if(parent){
      var same=Array.prototype.filter.call(parent.children,function(x){return x.tagName===el.tagName;});
      if(same.length>1) sel+=':nth-of-type('+(same.indexOf(el)+1)+')';
    }
    path.unshift(sel);
    el=el.parentNode;
  }
  return path.join(' > ');
}
function roleOf(el){
  var r=el.getAttribute && el.getAttribute('role');
  if(r) return r;
  var tag=el.tagName.toLowerCase(), type=(el.type||'').toLowerCase();
  if(tag==='button') return 'button';
  if(tag==='a') return el.hasAttribute('href')?'link':'';
  if(tag==='select') return 'combobox';
  if(tag==='textarea') return 'textbox';
  if(tag==='input'){
    if(type==='checkbox') return 'checkbox';
    if(type==='radio') return 'radio';
    if(type==='submit'||type==='button'||type==='reset') return 'button';
    if(type==='search') return 'searchbox';
    if(!type||type==='text'||type==='password'||type==='email'||type==='tel'||type==='url') return 'textbox';
    return '';
  }
  if(/^h[1-6]$/.test(tag)) return 'heading';
  if(tag==='img') return 'img';
  return '';
}
function accName(el){
  var n=(el.getAttribute && (el.getAttribute('aria-label')||''))||'';
  if(!n && el.labels && el.labels.length) n=textOf(el.labels[0]);
  if(!n && el.getAttribute) n=el.getAttribute('placeholder')||el.getAttribute('title')||'';
  if(!n && el.tagName==='INPUT' && /^(submit|button|reset)$/i.test(el.type||'')) n=el.value||'';
  if(!n){ var t=textOf(el); if(t && t.length<=50) n=t; }
  return (n||'').replace(/\s+/g,' ').trim().slice(0,80);
}
function labelOf(el){
  if(el.labels && el.labels.length) return textOf(el.labels[0]).slice(0,80);
  return '';
}
function buildLocators(el){
  var out=[], seen={};
  function add(by, selector, extra){
    selector=(selector==null?'':''+selector).trim();
    if(!selector) return;
    var key=by+'|'+selector;
    if(seen[key]) return;
    seen[key]=1;
    var o={by:by, selector:selector};
    if(extra) for(var k in extra) o[k]=extra[k];
    out.push(o);
  }
  var role=roleOf(el), name=accName(el);
  if(role && name) add('role', role, {role_name:name});
  var lb=labelOf(el); if(lb) add('label', lb);
  var tid=el.getAttribute && el.getAttribute('data-testid'); if(tid) add('testid', tid);
  var ph=el.getAttribute && el.getAttribute('placeholder'); if(ph) add('placeholder', ph);
  if(el.id) add('id', el.id);
  if(el.name) add('name', el.name);
  if(role==='link'){ var lt=textOf(el); if(lt) add('text', lt.slice(0,50)); }
  add('css', cssPath(el));
  return out;
}
function locatorFields(el){
  var locs=buildLocators(el);
  if(!locs.length) locs=[{by:'css', selector:cssPath(el)}];
  var p=locs[0], o={by:p.by, selector:p.selector};
  if(p.role_name) o.role_name=p.role_name;
  if(locs.length>1) o.candidates=locs.slice(1);
  return o;
}
function interactive(el){
  var d=0;
  while(el && el.nodeType===1 && d<4){
    var tag=el.tagName.toLowerCase();
    if(tag==='a'||tag==='button'||tag==='input'||tag==='select'||tag==='textarea'||tag==='label'
       ||(el.getAttribute&&el.getAttribute('role')==='button')) return el;
    el=el.parentElement; d++;
  }
  return null;
}
"""

def build_pick_at_point_script() -> str:
    return (
        "(function(arg){"
        + LOCATOR_JS
        + r"""
  var x=Number(arg&&arg.x)||0, y=Number(arg&&arg.y)||0;
  var el=document.elementFromPoint(x,y);
  el=interactive(el)||el;
  if(!el) return null;
  var locs=buildLocators(el);
  var primary=locs[0]||{by:'css', selector:cssPath(el)};
  return {
    tag:el.tagName.toLowerCase(),
    text:(textOf(el)||'').slice(0,80),
    by:primary.by,
    selector:primary.selector,
    role_name:primary.role_name||'',
    locators:locs,
    locator:locatorFields(el)
  };
})"""
    )


def build_extract_elements_script(limit: int = 200) -> str:
    return (
        "(function(){"
        + LOCATOR_JS
        + r"""
  var out=[];
  var els=document.querySelectorAll('a,button,input,textarea,select,[role],[contenteditable=true]');
  for(var i=0;i<els.length && out.length<"""
        + str(int(limit))
        + r""";i++){
    var e=els[i];
    try{
      var cs=window.getComputedStyle(e);
      if(cs && (cs.display==='none'||cs.visibility==='hidden')) continue;
    }catch(err){}
    var locs=buildLocators(e);
    var primary=locs[0]||{by:'css', selector:cssPath(e)};
    var rc=e.getBoundingClientRect();
    out.push({
      tag:e.tagName.toLowerCase(),
      text:(textOf(e)||e.value||e.getAttribute('placeholder')||e.getAttribute('aria-label')||'').slice(0,60),
      id:e.id||'', name:e.name||'', type:e.type||'',
      role:roleOf(e), accessible_name:accName(e),
      locators:locs,
      by:primary.by, selector:primary.selector,
      role_name:primary.role_name||'',
      css:cssPath(e),
      rect:[Math.round(rc.left), Math.round(rc.top), Math.round(rc.right), Math.round(rc.bottom)]
    });
  }
  return out;
})();"""
    )


RECORDER_JS = (
    r"""
(function(){
  if(window.__ntEmbedRecorder) return 'exists';
  var KEY='__ntEmbedRecActions';
  var URL_KEY='__ntEmbedRecLastUrl';
  function load(){ try{ return JSON.parse(sessionStorage.getItem(KEY)||'[]'); }catch(e){ return []; } }
  function save(a){ try{ sessionStorage.setItem(KEY, JSON.stringify(a)); }catch(e){} }
  function _rawPush(a){ var arr=load(); arr.push(a); save(arr); }
  function inIframe(){ try{ return window.top !== window.self; }catch(e){ return true; } }
  function frameLocator(){
    try{ if(window.frameElement){ return locatorFields(window.frameElement); } }catch(e){}
    try{ if(window.name){ return {by:'css', selector:'iframe[name="'+window.name+'"]'}; } }catch(e){}
    return {by:'css', selector:'iframe'};
  }
  function push(a){
    if(inIframe()){
      try{ window.top.postMessage({__ntEmbedRec: a, __ntEmbedRecFrame: frameLocator()}, '*'); return; }catch(e){}
    }
    _rawPush(a);
  }
  function recordNavigate(){
    if(inIframe()) return;
    try{
      var href=location.href;
      if(!/^https?:/i.test(href)) return;
      var last=''; try{ last=sessionStorage.getItem(URL_KEY)||''; }catch(e){}
      if(href===last) return;
      try{ sessionStorage.setItem(URL_KEY, href); }catch(e){}
      push({action:'navigate', url:href, name:'打开页面'});
    }catch(e){}
  }
"""
    + LOCATOR_JS
    + r"""
  var focusVal = new WeakMap();
  var hoverSeen = new WeakMap();
  function isField(el){ return el && (el.tagName==='INPUT'||el.tagName==='TEXTAREA'); }
  function recordInput(el){
    if(!isField(el)) return;
    var v = el.value;
    if(v===''||v==null) return;
    if(focusVal.get(el)===v) return;
    push(Object.assign({action:'input', value:v, name:'输入 '+(el.name||el.tagName.toLowerCase())}, locatorFields(el)));
    focusVal.set(el, v);
  }
  var dragStart = null;
  document.addEventListener('mousedown', function(e){
    var el=interactive(e.target)||e.target;
    if(el) dragStart = {x:e.clientX, y:e.clientY, el:el};
  }, true);
  document.addEventListener('mouseup', function(e){
    if(!dragStart || !dragStart.el) return;
    var dx=Math.abs(e.clientX-dragStart.x), dy=Math.abs(e.clientY-dragStart.y);
    if(dx>12 || dy>12){
      var el=dragStart.el;
      var label=(textOf(el)||el.tagName).slice(0,20);
      push(Object.assign({
        action:'drag',
        name:'拖拽 '+label,
        value:JSON.stringify({from:{x:dragStart.x,y:dragStart.y},to:{x:e.clientX,y:e.clientY}})
      }, locatorFields(el)));
    }
    dragStart = null;
  }, true);
  document.addEventListener('focusin', function(e){ if(isField(e.target)) focusVal.set(e.target, e.target.value); }, true);
  document.addEventListener('click', function(e){
    var t=e.target;
    if(!t) return;
    var el=interactive(t)||t;
    if(el.tagName==='SELECT') return;
    var label=(textOf(el)||el.getAttribute('aria-label')||el.tagName).slice(0,20);
    push(Object.assign({action:'click', name:'点击 '+label}, locatorFields(el)));
  }, true);
  document.addEventListener('contextmenu', function(e){
    var el=interactive(e.target)||e.target;
    if(!el) return;
    var label=(textOf(el)||el.tagName).slice(0,20);
    push(Object.assign({action:'right_click', name:'右键 '+label}, locatorFields(el)));
  }, true);
  document.addEventListener('mouseover', function(e){
    var el=interactive(e.target)||e.target;
    if(!el) return;
    var now=Date.now();
    var last=hoverSeen.get(el)||0;
    if(now-last<800) return;
    hoverSeen.set(el, now);
    var label=(textOf(el)||el.tagName).slice(0,20);
    push(Object.assign({action:'hover', name:'悬停 '+label}, locatorFields(el)));
  }, true);
  document.addEventListener('change', function(e){
    var el=e.target; if(!el) return;
    if(el.tagName==='SELECT'){
      push(Object.assign({action:'select_option', value:el.value, name:'选择 '+el.value}, locatorFields(el)));
    } else if(isField(el)){
      recordInput(el);
    }
  }, true);
  document.addEventListener('blur', function(e){ recordInput(e.target); }, true);
  document.addEventListener('keydown', function(e){
    if(e.key==='Enter') recordInput(e.target);
    if(e.key && e.key.length===1 && e.ctrlKey) return;
    if(['Enter','Tab','Escape','ArrowDown','ArrowUp'].indexOf(e.key)>=0){
      push({action:'press', value:e.key, name:'按键 '+e.key, by:'', selector:''});
    }
  }, true);
  recordNavigate();
  window.addEventListener('load', function(){ setTimeout(recordNavigate, 0); });
  window.addEventListener('popstate', function(){ setTimeout(recordNavigate, 0); });
  window.addEventListener('hashchange', function(){ setTimeout(recordNavigate, 0); });
  try{
    ['pushState','replaceState'].forEach(function(m){
      var orig=history[m];
      if(orig){ history[m]=function(){ var r=orig.apply(this, arguments); setTimeout(recordNavigate,0); return r; }; }
    });
  }catch(e){}
  window.addEventListener('message', function(e){
    var d=e.data;
    if(!d || !d.__ntEmbedRec || inIframe()) return;
    var f=d.__ntEmbedRecFrame || {by:'css', selector:'iframe'};
    _rawPush({action:'enter_iframe', by:f.by, selector:f.selector, name:'进入 iframe'});
    _rawPush(d.__ntEmbedRec);
    _rawPush({action:'exit_iframe', name:'退出 iframe'});
  });
  window.__ntEmbedRecorder={
    get:function(){ var a=load(); try{sessionStorage.removeItem(KEY);}catch(e){} return a; },
    reset:function(){ try{sessionStorage.removeItem(KEY);sessionStorage.removeItem(URL_KEY);}catch(e){} }
  };
  return 'ok';
})();
"""
)
