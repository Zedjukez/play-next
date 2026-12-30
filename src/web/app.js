// Play next: the whole page script. Loaded by index.html, whose Content Security Policy only allows scripts from this folder.
{
// The four built-in slot types (you can rename or remove them: settings.ren, settings.hide),
// then your own categories (settings.cats, up to CAT_MAX), each with one slot.
const BASE_ALL=['long','mid','burst','social'];
const BASE=[...BASE_ALL];// the built-in ones you haven't removed; syncCats keeps it current
const SLOTS=[...BASE];
// 'social' is kept as the stored key for the Duo slot, so older saves keep working.
const KDEF={long:{n:'Long-haul',d:'A story game or JRPG to make real progress in.'},mid:{n:'Variety',d:'Something in between: a shorter adventure, puzzle, sim or cozy game.'},burst:{n:'Burst',d:'A roguelike or anything you can drop into for one run.'},social:{n:'Duo',d:'A couch co-op game the two of you can make progress in together.'}};
const KINDS={unsorted:{n:'Unsorted',d:''}};// syncCats fills in the rest
const $=id=>document.getElementById(id);
const smooth=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const host=window.chrome?.webview||null;
const LS='playnext-v1';
const IC={flag:'<svg class="i" viewBox="0 0 24 24"><path d="M5 3h2v18H5zm3 1h11l-2.5 4.5L19 13H8z"/></svg>',note:'<svg class="i" viewBox="0 0 24 24"><path d="M5 3h10l4 4v14H5zm2 6v2h10V9zm0 4v2h10v-2zm0 4v2h6v-2z"/></svg>',pen:'<svg class="i" viewBox="0 0 24 24"><path d="M4 17.2V20h2.8l9.9-9.9-2.8-2.8zM19.7 7.1a1 1 0 0 0 0-1.4l-1.4-1.4a1 1 0 0 0-1.4 0l-1.3 1.3 2.8 2.8z"/></svg>',duo:'<svg viewBox="0 0 24 24"><path d="M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm8 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 19c0-3 2.7-5.5 6-5.5s6 2.5 6 5.5zm12.6 0c0-1.9-.7-3.6-1.9-4.9.9-.4 2-.6 3.3-.6 3.3 0 6 2.5 6 5.5z"/></svg>',dice:'<svg class="i" viewBox="0 0 24 24"><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2.5 3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm9 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/></svg>',play:'<svg class="i" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',dl:'<svg class="i" viewBox="0 0 24 24"><path d="M11 4h2v9l3.5-3.5 1.4 1.4L12 16.8 6.1 10.9l1.4-1.4L11 13zM5 18h14v2H5z"/></svg>',more:'<svg class="i" viewBox="0 0 24 24"><path d="M6 10.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm6 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm6 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z"/></svg>',check:'<svg class="i" viewBox="0 0 24 24"><path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6L20.1 8.4 18.7 7z"/></svg>',x:'<svg class="i" viewBox="0 0 24 24"><path d="m6.4 5 5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z"/></svg>',
 trophy:'<svg class="i" viewBox="0 0 24 24"><path d="M19 5h-2V3H7v2H5a2 2 0 0 0-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5 5 0 0 0 11 15.9V19H7v2h10v-2h-4v-3.1a5 5 0 0 0 3.61-2.96C19.08 12.63 21 10.55 21 8V7a2 2 0 0 0-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2z"/></svg>',
 star:'<svg class="i" viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>'};
let games=[],undo=null,loaded=false,scan=null,SHOW=120,meta=new Map(),lastScanAt=0,kf='';
let settings={skin:'night',bgs:[],bg:null,view:'grid',ctx:{time:null,energy:null,who:'solo'},sort:'gems'};

const days=t=>{const a=new Date(t),b=new Date();a.setHours(12,0,0,0);b.setHours(12,0,0,0);return Math.round((b-a)/864e5)};
const ago=t=>{if(!t)return'never';const d=days(t);return d<1?'today':d<2?'yesterday':d<14?d+' days ago':d<60?Math.round(d/7)+' weeks ago':d<730?Math.round(d/30)+' months ago':Math.round(d/365)+' years ago'};
const hrs=m=>m>=60?Math.round(m/60)+'h played':m>0?m+' min played':'';
const dur=m=>m>=60?`${Math.floor(m/60)}h ${m%60?m%60+'m':''}`.trim():m+' min';

/* ---------- Steam data, artwork, ratings ---------- */
// Info for a game: Steam's store data for Steam games, looked-up info (g.info) for the others.
const M=g=>(g.steam&&meta.get(g.steam))||(!g.steam&&g.info)||{};
// Steam achievement progress from the last scan: {got, total, last, year}, or null.
const achOf=g=>g.steam&&meta.get(g.steam)?.ach||null;
const achPct=a=>a&&a.total?Math.floor(a.got*100/a.total):0;
// The trophy + % + bar strip on covers and list thumbnails.
const achStrip=g=>{const a=achOf(g);if(!a)return'';const p=achPct(a),full=a.got===a.total;return`<span class="acb${full?' full':''}" title="${a.got} of ${a.total} achievements">${IC.trophy}<b>${p}%</b><span class="acbar"><i style="width:${p}%"></i></span></span>`};
const achLine=a=>a.total===1?(a.got?'Its 1 achievement done':'1 achievement'):a.got===a.total?`All ${a.total} achievements`:`${a.got}/${a.total} achievements`;
const okUrl=u=>typeof u==='string'&&u.startsWith('https://')?u:'';
// Steam's local artwork cache first (instant, offline), then Steam's CDN, then hidden.
const art=(g,file,fb,cls,extra='')=>g.steam&&host?`<img class="${cls}" alt="" loading="lazy" src="https://steamart.test/${esc(g.steam)}/${file}" data-fb="${esc(okUrl(fb))}" ${extra}>`:!g.steam&&(okUrl(g.cover)||okUrl(fb))?`<img class="${cls}" alt="" loading="lazy" src="${esc(okUrl(g.cover)||okUrl(fb))}" ${extra}>`:'';
const fileName=p=>String(p||'').split(/[\\/]/).pop();
document.addEventListener('error',e=>{const i=e.target;if(i.tagName!=='IMG')return;if(i.dataset.fb){i.src=i.dataset.fb;i.dataset.fb=''}else i.classList.add('gone')},true);
const tagsOf=g=>M(g).tags?.length?M(g).tags:(g.tags||[]);
const chips=(g,n=3)=>{const t=tagsOf(g);return t.length?`<div class="chipset">${t.slice(0,n).map(x=>`<span class="chip">${esc(x)}</span>`).join('')}</div>`:''};
function acclaim(g){
 const m=M(g),p=m.pct|0,c=m.count|0,mc=m.mc|0;
 if((p>=95&&c>=5000)||mc>=90)return{t:'Masterpiece',c:'gold'};
 if((p>=90&&c>=1000)||mc>=85)return{t:'Acclaimed',c:'good'};
 if(p>=80&&c>=200)return{t:'Well liked',c:'ok'};
 if(c>=200&&p<60)return{t:'Divisive',c:'meh'};
 return null;
}
const badge=g=>{const a=acclaim(g);return a?`<span class="verdict v-${a.c}">${a.t}</span>`:''};
const mcTag=g=>{const v=M(g).mc;return v?`<span class="mc ${v>=75?'':v>=50?'mid':'low'}" title="Metacritic critic score">MC ${v}</span>`:''};
const revLine=g=>{const m=M(g);return m.count?`${badge(g)}${mcTag(g)}<span>${esc(m.label||'')} · ${m.pct}% of ${Number(m.count).toLocaleString()}</span>`:m.mc?`${badge(g)}${mcTag(g)}`:''};
const SRC={steam:'the Steam store',wiki:'Wikipedia'};
const score=g=>{const m=M(g);return m.count?(m.pct||0)*(m.count/(m.count+100))+(m.mc?m.mc*0.15:0):m.mc?m.mc*0.9:-1};
const installed=g=>!g.steam||M(g).installed!==false;
// Steam only knows it from your playtime history (free weekend, refund, once shared with you), unless you said you own it.
const unsure=g=>!!(g.notmine||g.steam&&M(g).unsure&&!g.mine);

const COOP=['Local Co-Op','Co-op','Local Multiplayer','Split Screen','Co-op Campaign','Online Co-Op','Party Game','Multiplayer'];
const BURST=['Roguelike','Roguelite','Action Roguelike','Roguelike Deckbuilder','Auto Battler','Arcade','Bullet Hell','Bullet Heaven','Score Attack','Survivors-like','Card Battler'];
const LONG=['JRPG','Story Rich','RPG','Visual Novel','Party-Based RPG','CRPG','Action RPG','Open World','Narrative','Choices Matter','Souls-like','Turn-Based Combat','Turn-Based RPG'];
const MID=['Metroidvania','Adventure','Puzzle','Platformer','Puzzle Platformer','2D Platformer','3D Platformer','Cozy','Farming Sim','Life Sim','Simulation','City Builder','Colony Sim','Management','Strategy','Exploration','Point & Click','Detective','Mystery','Sandbox','Building','Survival','Hidden Object','Relaxing','Casual','Short','Racing','Sports','Rhythm','Stealth','Hack and Slash',"Beat 'em up",'Action-Adventure'];
const isCouch=g=>(M(g).couch|0)===2;
// m: Steam info for the game (its couch value says whether it has split/shared-screen co-op).
// baseOnly: just the built-in kinds, never one of your own categories.
function guess(tags,m,baseOnly){
 tags=tags||[];
 // Built-in kinds you removed are skipped, so the game falls through to the next rule.
 if(KINDS.social&&(m?.couch|0)===2&&tags.slice(0,6).some(t=>COOP.includes(t)))return'social';
 if(KINDS.burst&&tags.some(t=>BURST.includes(t)))return'burst';
 if(KINDS.long&&tags.slice(0,5).some(t=>LONG.includes(t)))return'long';
 if(KINDS.mid&&tags.slice(0,5).some(t=>MID.includes(t)))return'mid';
 // Then your own categories: a game with one of their tags (among its top ones) goes there.
 if(!baseOnly)for(const c of cats())if(catHas(c,tags))return c.id;
 return'unsorted';
}
const catHas=(c,tags)=>{if(!c.tags?.length)return false;const lc=c.tags.map(t=>t.toLowerCase());return tags.slice(0,8).some(t=>lc.includes(t.toLowerCase()))};
// A game sits in its own kind, and also in every category its tags fit: a roguelike can be in Burst and in Brain off. It still takes one slot at a time.
// A built-in kind only adds games Play next sorted itself (or ones in a category of yours), never one you put in another built-in kind by hand.
function inCat(g,k){
 if(g.kind===k)return true;
 const c=catOf(k);
 if(c){const own=PRESETS.find(p=>p.id===k)?.own;return own?own(g):catHas(c,tagsOf(g))}
 return BASE.includes(k)&&(g.auto||!!catOf(g.kind))&&guess(tagsOf(g),M(g),true)===k;
}
/* ---------- saving ---------- */
let saveT,setT;
function persist(){clearTimeout(saveT);saveT=setTimeout(()=>{if(host)host.postMessage({type:'save',games});else try{localStorage.setItem(LS,JSON.stringify(games))}catch(e){}},150)}
function saveSettings(){clearTimeout(setT);setT=setTimeout(()=>{if(host)host.postMessage({type:'saveSettings',settings});else try{localStorage.setItem(LS+'-set',JSON.stringify(settings))}catch(e){}},200)}
function put(g){const i=games.findIndex(x=>x.id===g.id);if(i<0)games.push(g);else games[i]=g}
function del(id){games=games.filter(x=>x.id!==id)}
function commit(){persist();render();if(typeof queueInfo==='function')queueInfo()}
function pulse(el,still){if(!el||el.hidden)return;if(!still)el.scrollIntoView({block:'nearest',behavior:smooth()});el.classList.remove('pulse');void el.offsetWidth;el.classList.add('pulse');el.focus({preventScroll:true});setTimeout(()=>el.classList.remove('pulse'),2600)}
function banner(t){const b=$('banner');b.textContent=t;b.style.display=t?'block':'none'}
let seq=0;const newId=()=>'g'+Date.now().toString(36)+(seq++).toString(36)+Math.random().toString(36).slice(2,6);
function change(list,msg){toast(msg,list);for(const [b,a] of list){if(a)put(a);else if(b)del(b.id)}commit()}
$('tUndo').onclick=()=>{const u=undo;undo=null;$('toast').classList.remove('on');if(!u)return;for(const [b,a] of u.slice().reverse()){if(b)put(b);else if(a)del(a.id)}commit();if($('det').open)refreshDet($('det').dataset.id)};
// Undo only shows for the change this message is about (change() passes it), never for an older one.
let tt;function toast(m,u){undo=u||null;$('tUndo').hidden=!undo;$('tMsg').textContent=m;$('toast').classList.add('on');clearTimeout(tt);tt=setTimeout(()=>$('toast').classList.remove('on'),6000)}

/* ---------- picking ---------- */
const slot=k=>games.find(g=>g.status==='slot'&&g.kind===k);
// Games skipped with "Another one" this session; cleared when time, energy or who changes.
const HSKIP=new Set();
// A small idea for tonight's session, from the game's main Steam tag and how much time you have (short, an hour, long).
const IDEAS=[
 [['JRPG','RPG','Action RPG','CRPG','Turn-Based RPG','Party-Based RPG','MMORPG'],['do one quest or side mission, then save.','clear a dungeon or finish the next chapter.','push the main story toward the next big boss.']],
 [['Roguelike','Roguelite','Action Roguelike','Roguelike Deckbuilder','Deckbuilding','Card Battler'],["one run. Win or lose, that's the session.","a few runs, and try a build you haven't played yet.",'go for a full win, or unlock something new.']],
 [['Grand Strategy','4X','Strategy','RTS','Turn-Based Strategy','Turn-Based Tactics','Tactical','Wargame'],['play a few turns and plan your next move.','pick one goal for this session and reach it.','settle in for a long campaign.']],
 [['City Builder','Colony Sim','Building','Management','Automation','Base Building'],['fix one problem in your build, then save.','build out one new part of your base or city.','plan something big and watch it grow.']],
 [['Farming Sim','Life Sim','Cozy','Relaxing','Wholesome'],['one in-game day, then call it.','a few in-game days, chasing one small goal.','tick off a big goal at your own pace.']],
 [['Survival','Open World Survival Craft','Crafting','Sandbox','Open World'],['gather, build one thing, and save.','explore one new place or build something.','head out on a big trip into the unknown.']],
 [['Puzzle','Logic','Point & Click','Hidden Object'],["solve a puzzle or two and stop while it's fun.",'clear the next set of puzzles.','go for a whole area or chapter.']],
 [['Story Rich','Narrative','Visual Novel','Adventure','Walking Simulator','Choices Matter','Mystery','Detective'],['play one scene and stop at a save point.','play to the end of the chapter.','get lost in the story for a while.']],
 [['Metroidvania','Platformer','Precision Platformer','Souls-like','Hack and Slash','Shooter','FPS','Action'],['beat one level, or have a few tries at that boss.','clear an area and find the next upgrade.','push on to the next big area.']],
 [['Racing','Sports','Fighting','Rhythm','Arcade'],['a few quick races or matches.','chase a personal best.','work through a cup, league or career.']]];
const TIMEW={15:'15 minutes',30:'Half an hour',60:'An hour',120:'A long session'};
function idea(g){const t=+settings.ctx.time;if(!TIMEW[t])return null;
 for(const tag of tagsOf(g).slice(0,10)){const i=IDEAS.find(x=>x[0].includes(tag));if(i)return`${TIMEW[t]}: ${i[1][t<=30?0:t===60?1:2]}`}return null}
// A game you made tonight's pick yourself (right-click): it wins for 12 hours, until Another one or Clear.
const pinned=()=>{const p=settings.pin;if(!p||!(Date.now()-p.t<12*36e5))return null;const g=games.find(x=>x.id===p.id);return g&&(g.status==='slot'||g.status==='backlog')?g:null};
const unpin=()=>{if(settings.pin){delete settings.pin;saveSettings()}};
function suggest(){
 const P=pinned();if(P)return{g:P,why:idea(P)||'You picked this one. Enjoy it.',alt:true,pin:true};
 const {time,energy,who}=settings.ctx;
 if(who==='duo'&&players()>2)return null;
 if(who==='duo'){const D=slot('social');if(D)return{g:D,why:D.note?'Couch time. Pick up where you two left off.':'Couch time. Your game for the two of you.'};const c=cats().find(c=>c.duo&&slot(c.id));return c?{g:slot(c.id),why:`Couch time. Your ${c.n} game for the two of you.`}:null}
 if(!time||!energy)return null;
 const L=slot('long'),V=slot('mid'),B=slot('burst'),t=+time,opts=[];
 // Your own categories are picked when the time and energy match what you set. Narrow ones win over the built-in slots.
 const mine=cats().filter(c=>!c.duo&&slot(c.id)&&catFits(c,time,energy));
 for(const c of mine.filter(catNarrow))opts.push([slot(c.id),`${c.n}: the category you made for times like this.`]);
 if(energy==='low')opts.push([B,'Low energy: one quick run, no commitment.'],[V,'Low energy: something light and easy to pick up.']);
 if(t>=120&&energy!=='low')opts.push([L,'You have a real session. This is the one to push forward.']);
 if(t>=60&&energy==='high')opts.push([L,'An hour and you are focused: a good chunk of story fits.']);
 if(t>=60&&energy==='ok')opts.push([V,'An hour and medium energy: a good fit for your in-between game.'],[L,'An hour is enough. Read your note, then play to the next save point.']);
 if(t===30&&energy==='high')opts.push([V,'Half an hour and focused: make a bit of progress in your in-between game.'],[B,'Half an hour: a run or two.']);
 if(t<=30)opts.push([B,'Short on time: a run fits perfectly.'],[V,'Short on time: a small step in your in-between game.']);
 for(const c of mine.filter(c=>!catNarrow(c)))opts.push([slot(c.id),`Something from ${c.n}.`]);
 opts.push([B,'A run fits any time.'],[V,'Something in between.'],[L,'Your story game is waiting.']);
 for(const c of cats())if(!c.duo)opts.push([slot(c.id),`Your ${c.n} game.`]);
 const ok=opts.filter(o=>o[0]),ids=new Set(ok.map(o=>o[0].id)),hit=ok.find(o=>!HSKIP.has(o[0].id))||(HSKIP.clear(),ok[0]);return hit?{g:hit[0],why:idea(hit[0])||hit[1],alt:ids.size>1}:null;
}
/* ---------- how well a game fits tonight (time, energy, who) ---------- */
const CHILL=['Relaxing','Cozy','Casual','Farming Sim','Life Sim','Wholesome','Cute','Family Friendly','Puzzle','Hidden Object','Short','Point & Click','Card Game','Card Battler','Idler','Incremental','Sandbox','Building','Colorful','Creature Collector'];
const HARD=['Difficult','Souls-like','Strategy','Grand Strategy','RTS','4X','Competitive','PvP','Tactical','Turn-Based Strategy','Precision Platformer','Bullet Hell','Hardcore','Immersive Sim'];
const STORY=['Story Rich','JRPG','RPG','Narrative','Choices Matter','CRPG','Party-Based RPG','Turn-Based RPG','Action RPG','Visual Novel','Mystery','Detective'];
const SHORTS=[...BURST,'Short','Party Game','Arcade','Card Battler','Puzzle','Fighting','Racing','Sports','Rhythm'];
const LONGS=[...LONG,'Open World','Grand Strategy','City Builder','Colony Sim','MMORPG','Survival','4X','Management'];
const fitReady=()=>{const c=settings.ctx;return c.who==='duo'||(c.time&&c.energy)};
// 0-100, plus a few words on why. null = doesn't fit at all (e.g. not a game for two in duo mode).
function fit(g){
 const {time,energy,who}=settings.ctx,t=+time||0,T=tagsOf(g),has=l=>T.some(x=>l.includes(x)),top=l=>T.slice(0,6).some(x=>l.includes(x));
 const duo=who==='duo',party=players()>2;
 if(party?!isParty(g):duo&&!(isCouch(g)||g.kind==='social'||catOf(g.kind)?.duo))return null;
 let s=50;const why=[];
 const hb=+g.hours||0,shortish=g.kind==='burst'||top(SHORTS)||(hb>0&&hb<=6),longish=g.kind==='long'||top(LONGS)||(hb>=30&&g.kind!=='burst'),chill=top(CHILL),hard=top(HARD),story=top(STORY);
 if(duo){s+=15;why.push(party?'party game':'couch co-op')}
 if(t){
  if(t<=30){if(shortish){s+=25;why.push('quick to play')}if(longish){s-=30}if(g.kind==='mid')s+=t===30?5:-5}
  else if(t===60){if(g.kind==='mid'){s+=15;why.push('fits an hour')}if(shortish)s+=10;if(longish)s+=energy==='high'?12:4}
  else{if(longish){s+=25;why.push('good for a long session')}if(g.kind==='mid')s+=10}
 }
 if(energy==='low'){if(chill){s+=20;why.push('relaxing')}if(hard)s-=25;if(story&&!chill)s-=10;if(shortish)s+=5}
 else if(energy==='ok'){if(chill)s+=5;if(hard)s-=5}
 else if(energy==='high'){if(hard){s+=10;why.push('for when you\'re focused')}if(story){s+=10;if(!why.length)why.push('story to sink into')}if(chill)s-=5}
 const cc=catOf(g.kind);if(cc&&!duo&&!cc.duo&&catFits(cc,time,energy)){s+=catNarrow(cc)?14:6;why.push(`${cc.n} fits now`)}
 if(installed(g)){s+=10;why.push('installed')}else s-=t&&t<=30?25:8;
 const sc=score(g);if(sc>0){const b=Math.max(0,Math.min(15,(sc-60)/2.5));s+=b;if(b>=10)why.push('highly rated')}
 if(g.minutes>0&&g.last&&g.last>Date.now()-60*864e5){s+=6;why.push('you played it recently')}
 if(g.kind==='unsorted'&&!T.length)s-=10;
 if(g.tri==='keep'){s+=4;if(!why.length)why.push('on your want-to-play list')}
 return{s:Math.max(0,Math.min(100,Math.round(s))),why};
}
const FIT_MIN=62;
// Library games (not in a slot) that fit tonight, best first.
const fitList=()=>fitReady()?lib().map(g=>({g,f:fit(g)})).filter(x=>x.f&&x.f.s>=FIT_MIN).sort((a,b)=>b.f.s-a.f.s||score(b.g)-score(a.g)):[];
const fitWhy=f=>f&&f.why.length?f.why.slice(0,2).join(' · ').replace(/^./,c=>c.toUpperCase()):'';
const playBtn=(g,cls='')=>!host?'':!g.steam?(g.launch?`<button class="${cls}" type="button" data-act="play" data-id="${g.id}">${IC.play}Play</button>`:''):installed(g)?`<button class="${cls}" type="button" data-act="play" data-id="${g.id}">${IC.play}Play</button>`:`<button class="${cls}" type="button" data-act="install" data-id="${g.id}">${IC.dl}Install</button>`;

/* ---------- render ---------- */
// "The two of us" only makes sense while there's a category for two: Duo, or one of your own marked for two.
const duoOK=()=>!!KINDS.social||cats().some(c=>c.duo);
function setChips(){if(!duoOK()&&settings.ctx.who==='duo')settings.ctx.who='solo';$('whoRow').hidden=!duoOK();const duo=settings.ctx.who==='duo';$('nPl').hidden=!duo;$('nPl').value=String(settings.ctx.n||2);renderMood();for(const k of ['who','time','energy'])for(const b of $(k).querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.v===String(settings.ctx[k]||(k==='who'?'solo':''))))}
function renderHero(){renderPick();renderFit();markTonight()}
// The game the pick above shows gets a "Tonight's pick" badge on its slot card.
function markTonight(){const id=$('pick').querySelector('[data-id]')?.dataset.id,tn=dayPart().eye+"'s pick";
 for(const s of document.querySelectorAll('#slots .slot')){const on=!!id&&s.querySelector('[data-open]')?.dataset.open===id;s.classList.toggle('tonight',on);if(on)s.dataset.tn=tn}}
// The strip under tonight's pick: the best-fitting library games for the time, energy and who you picked.
// "This morning", "Tonight"…: the words for right now, from this PC's clock.
function dayPart(){const h=new Date().getHours();return h>=5&&h<12?{eye:'This morning',phrase:'this morning'}:h>=12&&h<17?{eye:'This afternoon',phrase:'this afternoon'}:h>=17&&h<23?{eye:'Tonight',phrase:'tonight'}:{eye:'Late night',phrase:'right now'}}
// Redraw the words when the part of the day changes while the app stays open.
let partNow=dayPart().eye;setInterval(()=>{const e=dayPart().eye;if(e!==partNow){partNow=e;if(loaded)renderHero()}},60000);
const FIT_ROW=30;
// Recommendations while every slot is full, only after you ask (this session).
let FITANY=false;
document.addEventListener('click',e=>{if(e.target.closest('[data-fitany]')){FITANY=true;renderFit();return}
 if(e.target.closest('[data-replace]')){const s=suggest();firstPick(s?.g?.kind&&SLOTS.includes(s.g.kind)?s.g.kind:SLOTS[0])}});
function renderFit(){
 const el=$('fitStrip');
 if(!loaded||!fitReady()||!lib().length){el.hidden=true;return}
 if(SLOTS.every(slot)&&!FITANY&&players()<3){el.hidden=false;renderFit.key='';el.innerHTML=`<div class="fs-full"><b>All your slots are full!</b> Play one of the games you set out to play. Changed your mind? <button type="button" class="linkb" data-replace>Swap a game</button><span class="mute"> · </span><button type="button" class="linkb" data-fitany>Show me recommended games anyway</button></div>`;return}
 const all=fitList(),duo=settings.ctx.who==='duo',key=all.slice(0,FIT_ROW).map(o=>o.g.id).join(),x=key===renderFit.key?$('fsRow')?.scrollLeft||0:0;renderFit.key=key;
 el.hidden=false;
 el.innerHTML=`<div class="fs-hd"><b>${duo?(players()>2?'Also good for the group':'Also good for the two of you'):`From your library · also good ${dayPart().phrase}`}</b>${all.length?`<button type="button" class="sm" id="fitAll">See all ${all.length} that fit</button>`:''}</div>`+
  (all.length?`<div class="fs-wrap"><button type="button" class="fs-arr l" data-fsdir="-1" aria-label="Scroll left" tabindex="-1"><svg viewBox="0 0 24 24"><path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z"/></svg></button><div class="fs-row" id="fsRow">${all.slice(0,FIT_ROW).map(({g,f})=>`<button type="button" class="fcard" data-open="${g.id}" draggable="true" data-drag="${g.id}" title="${esc(g.name)}"><span class="fi"><span class="ph">${esc(g.name)}</span>${art(g,'header.jpg',M(g).img||g.img,'')}</span><span class="fn">${esc(g.name)}</span><span class="fw">${esc(fitWhy(f))}</span></button>`).join('')}${all.length>FIT_ROW?`<button type="button" class="fmore" data-fitall="1">See all ${all.length}</button>`:''}</div><button type="button" class="fs-arr r" data-fsdir="1" aria-label="Scroll right" tabindex="-1"><svg viewBox="0 0 24 24"><path d="M8.6 16.6 10 18l6-6-6-6-1.4 1.4 4.6 4.6z"/></svg></button></div>`
  :`<div class="none">Nothing in your library fits this well. Try a bit more time or energy.</div>`);
 const r=$('fsRow');if(r){r.scrollLeft=x;r.addEventListener('scroll',fsArrows,{passive:true});r.addEventListener('scrollend',fsArrows);requestAnimationFrame(fsArrows)}
}
// The arrows show only when there's more to see that way.
function fsArrows(){const r=$('fsRow');if(!r)return;const w=r.parentElement;w.querySelector('.l').classList.toggle('on',r.scrollLeft>4);w.querySelector('.r').classList.toggle('on',r.scrollLeft+r.clientWidth<r.scrollWidth-4)}
addEventListener('resize',fsArrows);
$('fitStrip').addEventListener('click',e=>{const a=e.target.closest('[data-fsdir]');if(a){const r=$('fsRow');r.scrollBy({left:+a.dataset.fsdir*Math.max(200,r.clientWidth*.8),behavior:smooth()});return}if(e.target.closest('[data-fitall]'))$('fitAll')?.click()});
// The art behind the top: a new one fades in over the old one, which goes once it's loaded (no blank flash).
function heroArt(h,html){
 const old=[...h.querySelectorAll('img.hb')];if(!html){old.forEach(o=>o.remove());return}
 const t=document.createElement('template');t.innerHTML=html;const n=t.content.firstElementChild;
 if(old.some(o=>o.getAttribute('src')===n.getAttribute('src'))){old.slice(0,-1).forEach(o=>o.remove());return}
 n.classList.add('fade');if(old.length)old[old.length-1].after(n);else h.prepend(n);
 let gone=false;const done=()=>{if(gone)return;gone=true;n.classList.add('ld');setTimeout(()=>old.forEach(o=>o.remove()),450)};
 n.addEventListener('load',done);setTimeout(done,2500);
}
function renderPick(){
 const p=$('pick'),h=$('hero');
 if(!loaded||!games.length||!SLOTS.some(slot))h.querySelectorAll('img.hb').forEach(o=>o.remove());
 h.classList.remove('empty','picked');$('ctxAnother').hidden=true;
 if(!loaded){p.innerHTML='<div class="eyebrow">Loading…</div>';return}
 const slotted=SLOTS.map(slot).filter(Boolean);
 if(games.length&&!SLOTS.length){h.classList.add('empty');p.innerHTML=`<div class="eyebrow">Make it yours</div><h1>Choose your categories</h1><p class="why">What do you want on the go? A long story game, something cozy, a quick run… Pick up to ${SLOT_MAX}. Each one gets a slot, and you can swap them any time.</p><div class="acts"><button type="button" class="pri" data-addcat>Choose categories</button><button type="button" class="ghost" data-first="tour">How it works</button></div>`;return}
 if(!games.length){h.classList.add('empty');p.innerHTML=`<div class="eyebrow">Welcome to Play next</div><h1>Let's bring in your games</h1><p class="why">Your library is empty. Play next only picks from games you own, so start by adding them. Scanning Steam takes a few seconds and changes nothing in Steam.</p><div class="acts">${host?'<button type="button" class="pri" data-first="scan">Scan my Steam library</button>':''}<button type="button"${host?'':' class="pri"'} data-first="add">Add games another way</button><button type="button" class="ghost" data-first="tour">How it works</button></div>`;return}
 if(!slotted.length){h.classList.add('empty');p.innerHTML=`<div class="eyebrow">Start here</div><h1>Pick your first game</h1><p class="why">You have ${lib().length} games in your library. Choose one you'd like to play this week and it gets a slot under Now playing. Fill the other slots when you like; after that, this spot picks for you.</p><div class="acts"><button type="button" class="pri" data-first="pick">Pick your first game</button><button type="button" class="ghost" data-first="tour">How it works</button></div>`;return}
 const s=suggest(),g=s?s.g:(slot('long')||slotted[0]),m=M(g);
 heroArt(h,art(g,'library_hero.jpg',m.hero||g.hero,'hb'));
 if(!s&&players()>2){const n=players(),c=lib().filter(isParty).length;p.innerHTML=pline(`${dayPart().eye} · ${n} players`,'Party time',c?`You have ${c} party ${c===1?'game':'games'} for ${n} people. Spin one, or see the row below.`:'No party games found yet. Games with the Party Game or Local Multiplayer tag on Steam show up here.',c?'<button type="button" class="pri sm" data-spinkind="party">Spin for the group</button>':'');return}
 if(!s&&settings.ctx.who==='duo'){const dk=KINDS.social?'social':cats().find(c=>c.duo)?.id,c=dk?spinPool(dk).length:0;p.innerHTML=pline(`${dayPart().eye} · Together`,'What should we play?',c?`You have ${c} ${c===1?'game':'games'} ${dk==='social'?'with couch co-op or in your Duo list':`in ${esc(KINDS[dk].n)}`}. Spin one, or fill the ${esc(KINDS[dk]?.n||'Duo')} slot.`:`Nothing for two yet. Put a couch co-op game in your library under ${esc(KINDS[dk]?.n||'Duo')}.`,(c?`<button type="button" class="pri sm" data-spinkind="${dk}">Spin for us</button>`:'')+'<button type="button" class="sm" data-fill="couch">See couch co-op games</button>');return}
 if(!s)renderPick.id=null;
 if(!s){p.innerHTML=pline(dayPart().eye,'What should I play?','Pick how much time and energy you have below, and you get one of your games.');return}
 p.innerHTML=feat(g,s);h.classList.add('picked');
 if(renderPick.id!==g.id){renderPick.id=g.id;p.firstElementChild.classList.add('grow')}
 if(s.alt){$('ctxAnother').hidden=false;$('ctxAnother').dataset.another=g.id}
}
// Tonight's pick, big: the game's art and logo, a Steam-style bar of facts, then what it's about.
function feat(g,s){
 const m=M(g),a=achOf(g),d=m.desc||g.desc,n=lastEntry(g),mn=g.minutes||0,st=(l,v)=>`<div class="fst"><span>${l}</span><b>${v}</b></div>`;
 const logo=g.steam&&host?`<img class="flogo" alt="" data-open="${g.id}" src="https://steamart.test/${esc(g.steam)}/logo.png" data-fb="https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${esc(g.steam)}/logo.png">`:'';
 return `<div class="tpk"><div class="fb"><div class="frow"><span class="eyebrow">${dayPart().eye} · ${s.pin?'Your pick':esc(KINDS[g.kind]?.n||'Unsorted')}</span>${QH}</div>${logo}<h1 class="fname" data-open="${g.id}" data-id="${g.id}" role="button" tabindex="0" title="Details">${esc(g.name)}</h1><p class="why">${esc(s.why)}</p></div>
 <div class="fbar">${playBtn(g,'pri')}${st('Last played',g.last?ago(g.last).replace(/^./,c=>c.toUpperCase()):'Never')}${st('Play time',mn>=60?(mn/60).toFixed(1).replace(/\.0$/,'')+' hours':mn?mn+' min':'None yet')}${a?st('Achievements',`${a.got} / ${a.total}`):''}${g.hours?st('To beat',`~${esc(g.hours)}h`):''}${badge(g)?st('Reviews',badge(g)):''}<button type="button" data-open="${g.id}">Details</button></div>
 <div class="fdesc">${n?`<p class="flast"><span>Last time</span>${esc(n.text)}</p>`:''}${d?`<p class="d">${esc(d)}</p>`:''}${chips(g,5)}</div></div>`;
}
function renderSlots(){
 const add=Array.from({length:Math.max(0,SLOT_MAX-SLOTS.length)},(_,i)=>`<article class="slot open addc" data-addcat style="--kc:var(--acc)" title="Add a category"><div class="art"><button type="button" class="plus" data-addcat aria-label="Add a category"><svg viewBox="0 0 24 24"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg></button></div><div class="body"><h3>Add a category</h3><p>${i||SLOTS.length?'Room for one more.':'Long-haul, Cozy, Burst… pick what fits how you play.'}</p><div class="btns"><button type="button" class="sm" data-addcat>Choose a category</button></div></div></article>`).join('');
 $('slots').innerHTML=add&&!SLOTS.length?add:SLOTS.map(k=>{
  const g=slot(k);
  if(!g){const c=lib(k).length;return`<article class="slot open" data-fill="${k}" data-dk="${k}" style="--kc:var(--${k})" title="Choose a ${esc(KINDS[k].n)} game"><div class="art"><span class="kt k-${k}">${KINDS[k].n}</span><button type="button" class="plus" data-fill="${k}" aria-label="Choose a ${KINDS[k].n} game"><svg viewBox="0 0 24 24"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg></button></div><div class="body"><h3>Open slot</h3><p>${KINDS[k].d}</p><div class="btns"><button type="button" class="sm" data-fill="${k}">${c?`Choose from ${c} games`:'No games of this type yet'}</button>${spinPool(k).length?`<button type="button" class="sm" data-spinkind="${k}" title="Spin between your ${KINDS[k].n} games">${IC.dice}Spin</button>`:''}</div></div></article>`}
  const m=M(g);
  return `<article class="slot" data-dk="${k}" style="--kc:var(--${k})"><div class="art" data-open="${g.id}" data-title="${esc(g.name)}">${art(g,'library_hero.jpg',m.hero||g.hero,'')}<span class="kt k-${k}">${KINDS[k].n}</span><span class="vt">${badge(g)}</span><h3>${esc(g.name)}</h3></div>
  <div class="body"><div class="meta">${[g.last?'Played '+ago(g.last):'Not played yet',hrs(g.minutes),g.hours&&!progLine(g)?`~${esc(g.hours)}h to beat`:'',achOf(g)?achLine(achOf(g)):'',installed(g)?'':'Not installed'].filter(Boolean).join(' · ')}</div>
  ${progLine(g)}
  ${g.goals?.length?`<button type="button" class="goal" data-open="${g.id}" title="Achievements you're going for">${IC.trophy}<span>Going for <b>${esc(g.goals[0].name)}</b>${g.goals.length>1?` +${g.goals.length-1} more`:''}</span></button>`:''}
  ${(()=>{const n=lastEntry(g),c=logOf(g).length;return`${n?`<div class="last"><span>${n.kind==='step'?'Reached':'Last entry'} · ${fmtDay(n.t)}</span>${esc(n.text)}</div>`:''}
  <textarea id="n-${g.id}" data-note="${g.id}" rows="2" aria-label="New diary entry for ${esc(g.name)}" placeholder="${n?'What happened, what\'s next?':'Where I left off…'}"></textarea>${c?`<button type="button" class="linkb dlink" data-diary="${g.id}">${IC.note}Diary · ${c} ${c===1?'entry':'entries'}</button>`:''}`})()}
  <div class="row">${playBtn(g,'pri sm')}<button class="sm" type="button" data-act="log" data-id="${g.id}">${IC.check}I played it</button>
   <details class="menu" style="margin-inline-start:auto"><summary aria-label="More actions">${IC.more}</summary><div class="mm"><button type="button" data-act="finish" data-id="${g.id}">Mark finished</button><button type="button" data-act="shelve" data-id="${g.id}">Shelve for later</button><button type="button" data-act="drop" data-id="${g.id}">Drop it</button><button type="button" data-open="${g.id}">Details</button></div></details></div>
  </div></article>`}).join('')+(SLOTS.length?add:'');
}
// Someday games (from Sort backlog) stay out of the way: not in counts, Spin or Fits tonight, only under the Someday filter.
// lib: what Play next picks from. libAll: what the library shows, which also has your slot games and games you may not own.
const lib=k=>games.filter(g=>g.status==='backlog'&&g.tri!=='later'&&!unsure(g)&&(!k||inCat(g,k)));
const libAll=k=>games.filter(g=>(g.status==='backlog'&&g.tri!=='later'||g.status==='slot')&&(!k||inCat(g,k)));
const laterList=()=>games.filter(g=>g.status==='backlog'&&g.tri==='later');
// What a slot's Spin picks from. Duo also includes any couch co-op game in the library.
const spinPool=k=>k==='party'?lib().filter(isParty):k==='social'?lib().filter(g=>g.kind==='social'||isCouch(g)):lib(k);
const doneList=(s='done')=>games.filter(g=>g.status===s);
// Finished and Dropped are the two lists of games you're done with.
const endedV=()=>kf==='done'||kf==='dropped';
function renderPills(){
 const P=[['','All',libAll().length],...SLOTS.map(k=>[k,KINDS[k].n,libAll(k).length]),['couch','Couch co-op',libAll().filter(isCouch).length],['unsorted','Unsorted',libAll('unsorted').length],['later','Someday',laterList().length],['done','Finished',doneList().length],['dropped','Dropped',doneList('dropped').length]];
 $('pills').innerHTML=P.filter(p=>!['unsorted','later','dropped'].includes(p[0])||p[2]||kf===p[0]).map(([v,t,n])=>`<button type="button" data-kf="${v}" aria-pressed="${kf===v}">${v&&!['done','dropped','couch','later'].includes(v)?`<span class="dot k-${v}"></span>`:''}${t} <span class="n">${n}</span></button>`).join('');
}
const basePool=()=>endedV()?doneList(kf):kf==='later'?laterList():kf==='couch'?libAll().filter(isCouch):libAll(kf);
// settings.inst: '' shows everything, 'yes' only installed games, 'no' only games that still need installing.
const instOk=g=>!settings.inst||(settings.inst==='yes')===installed(g);
// settings.src: '' everything, 'steam' only Steam games, 'other' only non-Steam games (emulators, other launchers).
const srcOk=g=>!settings.src||(settings.src==='steam')===!!g.steam;
function renderInst(){
 const all=basePool(),s=all.filter(g=>g.steam).length;
 $('srcT').innerHTML=[['','All sources',all.length],['steam','Steam',s],['other','Other',all.length-s]].map(([v,t,c])=>`<button type="button" data-src="${v}" aria-pressed="${(settings.src||'')===v}"${v==='other'?' title="Games outside Steam, like emulated games"':''}>${t}${v?` <span class="n">${c}</span>`:''}</button>`).join('');
 const b=all.filter(srcOk),n=b.filter(installed).length;
 $('instT').innerHTML=[['yes','Installed',n],['no','Not installed',b.length-n],['','Both',b.length]].map(([v,t,c])=>`<button type="button" data-inst="${v}" aria-pressed="${(settings.inst||'')===v}">${t}${v?` <span class="n">${c}</span>`:''}</button>`).join('');
}
// While "Fits tonight" is on, this holds each shown game's fit (score and reasons).
let fitNow=new Map();
const fitOn=()=>!!settings.fit&&!endedV();
function filtered(){
 const q=$('q').value.trim().toLowerCase(),s=settings.sort;
 let l=basePool().filter(srcOk).filter(instOk).filter(tagOk).filter(g=>!q||g.name.toLowerCase().includes(q)||tagsOf(g).some(t=>t.toLowerCase().includes(q)));
 if(fitOn()){
  fitNow=new Map();if(!fitReady())return[];
  for(const g of l){const f=fit(g);if(f&&f.s>=FIT_MIN)fitNow.set(g.id,f)}
  return l.filter(g=>fitNow.has(g.id)).sort((a,c)=>fitNow.get(c.id).s-fitNow.get(a.id).s||score(c)-score(a));
 }
 const by={recent:(a,c)=>(c.last||0)-(a.last||0),rated:(a,c)=>score(c)-score(a),gems:(a,c)=>((a.minutes|0)>0)-((c.minutes|0)>0)||score(c)-score(a),played:(a,c)=>(c.minutes|0)-(a.minutes|0),ach:(a,c)=>(!!achOf(c))-(!!achOf(a))||achPct(achOf(c))-achPct(achOf(a))||(achOf(c)?.got|0)-(achOf(a)?.got|0),name:()=>0}[endedV()?'done':s]||((a,c)=>(c.ended||0)-(a.ended||0));
 return l.sort((a,c)=>(c.shelved?1:0)-(a.shelved?1:0)||by(a,c)||a.name.localeCompare(c.name));
}
function renderLists(){
 renderPills();renderInst();renderTagChips();markNav();
 const all=filtered(),b=all.slice(0,SHOW),grid=settings.view==='grid';
 $('vGrid').setAttribute('aria-pressed',String(grid));$('vList').setAttribute('aria-pressed',String(!grid));$('sortBy').value=settings.sort;
 const fo=fitOn(),c=settings.ctx;
 $('fitT').setAttribute('aria-pressed',String(!!settings.fit));$('sortBy').disabled=fo;$('sortBy').title=fo?'Sorted by best fit while Fits now is on':'';
 $('libSub').textContent=kf==='done'?'Games you beat or got what you wanted out of. Click one to bring it back.':kf==='dropped'?'Games you dropped, or said weren\'t for you while sorting. Click one to bring it back.':kf==='later'?'Games you put aside for someday. They stay out of Spin, Fits now and the counts.':fo&&fitReady()?`Best fit first for ${c.who==='duo'?'the two of you':`${({15:'15 minutes',30:'30 minutes',60:'an hour',120:'2+ hours'})[c.time]}, ${({low:'wiped out',ok:'okay energy',high:'locked in'})[c.energy]}`}. Change it at the top.`:"Click a game for what it's about and how well it's rated.";
 const more=all.length>SHOW?`<div class="more">Showing ${SHOW} of ${all.length}<button type="button" class="sm" id="moreBtn">Show more</button></div>`:'';
 const none=`<div class="emptyl">${kf==='done'?'Nothing finished yet. Your first one shows up here.':kf==='dropped'?'Nothing dropped.':fo&&!fitReady()?`<b>Empty right now!</b> Tell Play next your time and energy first, and this shows the games that fit. <button type="button" class="sm pri" data-fitset>Set my time and energy</button>`:fo?`Nothing here fits ${dayPart().phrase}. Try a bit more time or energy, or turn off Fits now.`:tagF().length&&games.some(g=>g.status==='backlog')?`No game here has all of these tags. Remove one to see more.`:games.some(g=>g.status==='backlog')?'Nothing matches.':`Your library is empty. <button type="button" class="sm pri" data-first="${host?'scan':'add'}">Add your games</button>`}</div>`;
 const sub=g=>g.status==='slot'&&!endedV()?'Playing now':unsure(g)?'Not sure you own it':fo&&fitNow.has(g.id)?fitWhy(fitNow.get(g.id))||'Good fit':endedV()?(g.status==='done'?'Finished ':'Dropped ')+ago(g.ended):settings.sort==='ach'?(achOf(g)?achLine(achOf(g)):'No achievements'):[tagsOf(g)[0],g.minutes?hrs(g.minutes):'Unplayed'].filter(Boolean).join(' · ');
 $('grid').hidden=!grid;$('list').hidden=grid;
 if(grid){
  $('grid').innerHTML=b.length?b.map(g=>`<button type="button" class="card${installed(g)?'':' off'}${g.status==='slot'?' playing':''}" data-open="${g.id}" draggable="true" data-drag="${g.id}"><span class="cv"><span class="ph">${esc(g.name)}</span>${art(g,'library_600x900.jpg',M(g).cover,'')}<span class="vb">${badge(g)}</span><span class="kd k-${g.kind}" title="${KINDS[g.kind].n}"></span>${isCouch(g)?`<span class="couch" title="Split or shared-screen co-op">${IC.duo}Co-op</span>`:''}${installed(g)?'':`<span class="ni${isCouch(g)?' io':''}" title="Not installed yet">${IC.dl}${isCouch(g)?'':'Not installed'}</span>`}${achStrip(g)}</span><span class="nm2">${esc(g.name)}</span><span class="sub2">${esc(sub(g))}</span></button>`).join('')+(more?`<div style="grid-column:1/-1">${more}</div>`:''):`<div style="grid-column:1/-1">${none}</div>`;
 }else{
  $('list').innerHTML=b.length?b.map(g=>`<div class="row-item" draggable="true" data-drag="${g.id}"><span class="thw">${art(g,'header.jpg',M(g).img||g.img,'th','data-open="'+g.id+'"')||'<span class="th"></span>'}${achStrip(g)}</span><div class="info" data-open="${g.id}"><span class="nm"><span class="kd2"><span class="dot k-${g.kind}" style="width:9px;height:9px;border-radius:50%;display:inline-block"></span></span>${esc(g.name)} ${badge(g)} ${mcTag(g)}</span><span class="mute">${[tagsOf(g).slice(0,3).join(', '),kf==='done'?sub(g):hrs(g.minutes),achOf(g)?achLine(achOf(g)):'',g.last&&kf!=='done'?'last '+ago(g.last):'',installed(g)?'':'not installed',g.status==='slot'?'playing now':'',unsure(g)?'not sure you own it':'',g.auto?'type guessed from tags':''].filter(Boolean).join(' · ')}</span></div>
  <div class="ctl">${endedV()?`<button class="sm" type="button" data-act="revive" data-id="${g.id}">Back to library</button>`:g.status==='slot'?`<span class="mute small">In your ${esc(KINDS[g.kind].n)} slot</span>`:kf==='later'?`<button class="sm" type="button" data-act="unlater" data-id="${g.id}">Back to library</button><button class="sm pri" type="button" data-act="promote" data-id="${g.id}">Put in a slot</button>`:`<select aria-label="Slot type for ${esc(g.name)}" data-kind="${g.id}">${[...SLOTS,'unsorted'].map(k=>`<option value="${k}"${k===g.kind?' selected':''}>${KINDS[k].n}</option>`).join('')}</select>
  <button class="sm pri" type="button" data-act="promote" data-id="${g.id}">Put in a slot</button><button class="sm ghost icon" type="button" data-act="finish" data-id="${g.id}" aria-label="Mark ${esc(g.name)} finished" title="Mark finished">${IC.check}</button><button class="sm ghost icon" type="button" data-act="remove" data-id="${g.id}" aria-label="Remove ${esc(g.name)}" title="Remove">${IC.x}</button>`}</div></div>`).join('')+more:none;
 }
}
function renderStats(){
 const y=new Date().getFullYear(),fin=games.filter(g=>g.status==='done'&&g.ended&&new Date(g.ended).getFullYear()===y).length;
 let ay=0;for(const s of meta.values())ay+=s.ach?.year|0;
 $('stats').innerHTML=loaded&&SLOTS.length?`<span><b>${SLOTS.filter(slot).length}/${SLOTS.length}</b>playing</span>`:'';
}
function render(){
 setChips();renderHero();renderStats();
 if(!document.activeElement?.dataset?.note&&!document.querySelector('.menu[open]')){renderSlots();markTonight()}
 renderWeek();renderLists();ransom();newGames();
 const n=loaded?triLeft():0;$('triCnt').textContent=n?String(n):'';$('triBtn').title=n?`Sort your backlog: ${n} games waiting`:'Sort your backlog';
}

/* ---------- details ---------- */
// The details window: a header (cover, name, rating, buttons) and tabs: About, Progress, Diary, Achievements.
// detTab remembers the tab you last picked, so the next game opens on the same one when it has it.
let detTab='about';
function detTabs(g){const a=achOf(g),p=progOf(g),n=logOf(g).length;return[['about','About'],...(!['burst','social','unsorted'].includes(g.kind)||g.hours||g.hoursAll||g.steps?.length?[['prog',p?.n?`Progress · ${p.d}/${p.n}`:'Progress']]:[]),['diary',n?`Diary · ${n}`:'Diary'],...(a?[['ach',`Achievements · ${a.got}/${a.total}`]]:[])]}
function openDetail(id,tab){
 const g=byId(id);if(!g)return;const m=M(g),d=$('det');
 remember();
 const T=detTabs(g);if(tab)detTab=tab;const cur=T.some(t=>t[0]===detTab)?detTab:'about';
 d.dataset.title=g.name;d.dataset.id=id;
 d.innerHTML=`<button type="button" class="x sm icon" id="detX" aria-label="Close">${IC.x}</button>
 <div class="dh">${art(g,'library_hero.jpg',m.hero||g.hero,'')}</div>
 <div class="db">${art(g,'library_600x900.jpg',m.cover,'dc')||'<span></span>'}<div>
  <h2>${esc(g.name)}</h2>
  <div class="rev">${m.count?revLine(g)+'<span>Steam reviews</span>':m.mc?revLine(g)+'<span>Metacritic</span>':`<span>${g.steam?'No review data yet':g.info?'No review scores found':'Not a Steam game'}</span>`}</div>
  ${tagsOf(g).length?`<div class="chipset">${tagsOf(g).slice(0,10).map(x=>`<button type="button" class="chip tagb" data-tagf="${esc(x)}" title="Show games tagged ${esc(x)}">${esc(x)}</button>`).join('')}</div>`:''}
  ${unsure(g)?`<p class="ownq">${g.notmine?'<b>Not yours on Steam.</b> You said Steam has no license for it on your account, so Play next won\'t suggest it. Wrong? Click':`<b>Not sure you own this.</b> It isn't in your full-library import, so it's probably from a free weekend or a refund, and Steam can't install it. Play next won't suggest it. Bought it since? Import your library again, or click`} <button type="button" class="linkb" data-act="mine" data-id="${g.id}">I own it</button></p>`:''}
  <div class="row dact">${playBtn(g,g.status==='slot'?'pri':'')}${g.status==='backlog'?`<button class="pri" type="button" data-act="promote" data-id="${g.id}">Put in a slot</button><button type="button" data-act="finish" data-id="${g.id}">Mark finished</button>`:''}${g.status==='done'||g.status==='dropped'?`<button class="pri" type="button" data-act="revive" data-id="${g.id}">Back to library</button>`:''}${g.steam&&host?`<button type="button" data-act="store" data-id="${g.id}">Steam store page</button>`:''}${g.tri==='later'&&g.status==='backlog'?`<button type="button" data-act="unlater" data-id="${g.id}">Back from Someday</button>`:''}<button class="ghost" type="button" data-act="rename" data-id="${g.id}">Rename</button>${g.status==='backlog'?`<button class="ghost" type="button" data-act="remove" data-id="${g.id}">Remove</button>`:''}</div>
 </div>
 <div class="dtabs seg" role="tablist" aria-label="Game details">${T.map(([k,t])=>`<button type="button" role="tab" id="dt-${k}" data-dtab="${k}" aria-selected="${k===cur}" aria-pressed="${k===cur}" aria-controls="dp-${k}">${esc(t)}</button>`).join('')}</div>
 <div class="dpanel" role="tabpanel" id="dp-about" aria-labelledby="dt-about"${cur==='about'?'':' hidden'}>
  ${m.desc||g.desc?`<p class="d">${esc(m.desc||g.desc)}</p>`:''}
  <div class="facts">${m.year?`<span>Released ${m.year}</span>`:''}<span>${g.minutes?hrs(g.minutes):g.last?'Barely played':'Never played'}</span>${g.last?`<span>Last played ${ago(g.last)}</span>`:''}<span>${installed(g)?'Installed':'Not installed'}</span>${isCouch(g)?'<span>Couch co-op (split or shared screen)</span>':(m.couch|0)===1?'<span>Local multiplayer (may be versus only)</span>':''}${m.rpt?'<span>Remote Play Together</span>':''}${(m.family||g.fam)&&!g.minutes?`<span>Shared by ${esc(m.family||g.fam)} through Steam Family</span>`:''}</div>
  ${!g.steam&&host?`<div class="cust"><div>${g.info?`Info from ${esc(SRC[g.info.src]||'the web')}${okUrl(g.info.url)?` · <a href="${esc(g.info.url)}" target="_blank" rel="noopener">${g.info.src==='wiki'?'Read the article':'Store page'}</a>`:''}`:infoQ.includes(g.id)||infoNow===g.id?'<span class="mute">Looking up info…</span>':'<span class="mute">No game info found yet.</span>'}</div>
   <div class="row"><button type="button" class="sm" data-act="infopick" data-id="${g.id}">${g.info?'Wrong game? Change match…':'Find game info…'}</button>${g.info?`<button type="button" class="sm ghost" data-act="inforefresh" data-id="${g.id}">Refresh</button>`:''}</div>
   <div>${g.launch?`Starts with <b>${esc(fileName(g.launch))}</b>`:'<span class="mute">Nothing set to start this game yet.</span>'}</div><div class="row"><button type="button" class="sm" data-act="pickrun" data-id="${g.id}">${g.launch?'Change what starts it…':'Choose program or shortcut…'}</button><button type="button" class="sm" data-act="pickcover" data-id="${g.id}">${g.cover?'Change cover…':'Add a cover image…'}</button></div><div class="mute" style="font-size:13px">Tip: copy a picture (for example from a website) and press Ctrl+V while this is open to use it as the cover.</div></div>`:''}
  <div class="kindsel"><label for="detKind">Slot type</label><select id="detKind" data-kind="${g.id}">${[...SLOTS,'unsorted'].map(k=>`<option value="${k}"${k===g.kind?' selected':''}>${KINDS[k].n}</option>`).join('')}</select></div>
 </div>
 ${T.some(t=>t[0]==='prog')?`<div class="dpanel" role="tabpanel" id="dp-prog" aria-labelledby="dt-prog"${cur==='prog'?'':' hidden'}>${progSec(g)}</div>`:''}
 <div class="dpanel" role="tabpanel" id="dp-diary" aria-labelledby="dt-diary"${cur==='diary'?'':' hidden'}>${diarySec(g)}</div>
 ${achOf(g)?`<div class="dpanel" role="tabpanel" id="dp-ach" aria-labelledby="dt-ach"${cur==='ach'?'':' hidden'}>${achSec(g,achOf(g))}</div>`:''}
 </div>`;
 $('detX').onclick=()=>d.close();
 if(!d.open)d.showModal();
 d.scrollTop=0;
 diaryAll=false;diaryEdit=null;renderDiary(g);
 if(achOf(g)){achUi={all:false,f:'all',reveal:new Set()};if(ACH.has(g.steam))renderAch(g);host?.postMessage({type:'ach',appid:g.steam})}
}
function setDetTab(k){
 const d=$('det');detTab=k;
 for(const b of d.querySelectorAll('[data-dtab]')){const on=b.dataset.dtab===k;b.setAttribute('aria-selected',on);b.setAttribute('aria-pressed',on)}
 for(const p of d.querySelectorAll('.dpanel'))p.hidden=p.id!=='dp-'+k;
}
$('det').addEventListener('click',e=>{const b=e.target.closest('[data-dtab]');if(b)setDetTab(b.dataset.dtab)});
// Tab labels show counts, so they follow changes (a new entry, a finished milestone).
function refreshTabs(id){const g=byId(id),d=$('det');if(!g||$('det').dataset.id!==id)return;for(const [k,t] of detTabs(g)){const b=d.querySelector(`[data-dtab="${k}"]`);if(b)b.textContent=t}}
// Redraws the parts of an open details window that change in place (diary, milestones),
// keeping keyboard focus on the same control.
function refreshDet(id){keepFocus(()=>{refreshDiary(id);refreshProg(id);refreshTabs(id)})}
function keepFocus(fn){
 const a=document.activeElement,att=a&&['data-pstep','data-pdel','data-padd','data-pchap','data-dadd','data-dtab'].find(x=>a.hasAttribute?.(x));
 const sel=a?.id?'#'+CSS.escape(a.id):att?`[${att}="${CSS.escape(a.getAttribute(att))}"]`:null;
 fn();
 if(sel&&(!document.activeElement||document.activeElement===document.body))$('det').querySelector(sel)?.focus({preventScroll:true});
}

/* ---------- achievements (game details, and "going for" on slot cards) ---------- */
// Read from Steam's files on this PC. How rare each one is comes from Steam's public stats (only the app number is sent).
const ACH=new Map();let achUi={all:false,f:'all',reveal:new Set()};
function achSec(g,a){const p=achPct(a);return`<section class="achs" id="achs" data-app="${g.steam}"><div class="ah"><b>${IC.trophy}Achievements</b><span>${a.got} of ${a.total} · ${p}%${a.got===a.total?' · all done!':''}</span></div><div class="abar${a.got===a.total?' full':''}"><i style="width:${p}%"></i></div><div id="achBody"><p class="mute">Loading achievements…</p></div></section>`}
function achRow(g,x){
 const goal=(g.goals||[]).some(y=>y.id===x.id),hid=x.hidden&&!x.got&&!achUi.reveal.has(x.id);
 const prog=!x.got&&x.max>0?`<span class="ap"><i style="width:${Math.min(100,Math.round(x.cur*100/x.max))}%"></i></span><span class="apn">${Math.round(x.cur)}/${Math.round(x.max)}</span>`:'';
 return`<div class="arow${x.got?' got':''}${goal?' goal':''}">${x.icon?`<img src="${esc(x.icon)}" alt="" loading="lazy">`:'<span class="noi">'+IC.trophy+'</span>'}
 <div class="at"><b>${hid?'Hidden achievement':esc(x.name)}</b><span>${hid?`Its details stay hidden until you unlock it. <button type="button" class="linkb" data-reveal="${esc(x.id)}">Show anyway</button>`:esc(x.desc)}</span>${prog?`<span class="apw">${prog}</span>`:''}</div>
 <div class="am">${x.got?`<span>${x.at?'Unlocked '+ago(x.at):'Unlocked'}</span>`:x.pct!=null?`<span title="Share of Steam players who have it">${x.pct<1?'<1':Math.round(x.pct)}% have it</span>`:''}${x.got?'':`<button type="button" class="sm ghost icon star" data-goal="${esc(x.id)}" aria-pressed="${goal}" aria-label="${goal?'Stop going for':'Go for'} ${esc(x.name)}" title="${goal?'Going for this one (shown on the slot card). Click to stop.':'Go for this one: it shows on the slot card'}">${IC.star}</button>`}</div></div>`;
}
function renderAch(g){
 const box=$('achBody');if(!box||$('det').dataset.id!==g.id)return;
 const L=ACH.get(g.steam);if(!L)return;
 if(!L.length){box.innerHTML='<p class="mute">Steam has no achievement details for this game on this PC yet. Play it once and they show up.</p>';return}
 const got=L.filter(x=>x.got),left=L.filter(x=>!x.got),gids=new Set((g.goals||[]).map(x=>x.id));
 const known=left.some(x=>x.pct!=null);
 const easy=[...left].filter(x=>!gids.has(x.id)).sort((a,b)=>(b.pct??-1)-(a.pct??-1)).slice(0,4);
 const recent=[...got].sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,3);
 let h='';
 if(!achUi.all){
  const mine=left.filter(x=>gids.has(x.id));
  if(mine.length)h+=`<h5>Going for</h5>${mine.map(x=>achRow(g,x)).join('')}`;
  if(!left.length)h+=`<p class="perfect">${IC.trophy}Every achievement unlocked. Nice!</p>`;
  else if(easy.length)h+=`<h5>${known?'Easiest ones left':'Still to get'}</h5><p class="mute hint">Star one to go for it: it shows on the game's slot card.</p>${easy.map(x=>achRow(g,x)).join('')}`;
  if(recent.length)h+=`<h5>Recently unlocked</h5>${recent.map(x=>achRow(g,x)).join('')}`;
 }else{
  const f=achUi.f,list=(f==='got'?got:f==='left'?left:L).slice().sort((a,b)=>f==='got'||(a.got&&b.got)?(b.at||0)-(a.at||0):(b.got-a.got)||((b.pct??-1)-(a.pct??-1)));
  h+=`<div class="seg aseg" role="group" aria-label="Show">${[['all','All',L.length],['got','Unlocked',got.length],['left','Locked',left.length]].map(([v,t,n])=>`<button type="button" data-af="${v}" aria-pressed="${f===v}">${t} <span class="n">${n}</span></button>`).join('')}</div>${list.map(x=>achRow(g,x)).join('')}`;
 }
 h+=`<div class="row"><button type="button" class="sm" data-aall="1">${achUi.all?'Show less':`Show all ${L.length}`}</button></div>`;
 box.innerHTML=h;
}
function onAch(m){
 ACH.set(m.appid,m.list||[]);
 // A starred achievement you've now unlocked comes off the list, with a cheer.
 for(const g of games.filter(x=>x.steam===m.appid&&x.goals?.length)){
  const done=g.goals.filter(y=>(m.list||[]).some(x=>x.id===y.id&&x.got));
  if(done.length){put({...g,goals:g.goals.filter(y=>!done.includes(y))});commit();toast(`Unlocked ${done.map(x=>x.name).join(' and ')} in ${g.name}!`)}
 }
 const d=$('det');if(d.open){const g=byId(d.dataset.id);if(g&&g.steam===m.appid){renderAch(g);renderDiary(g)}}
}
$('det').addEventListener('click',e=>{
 const g=byId($('det').dataset.id);if(!g)return;
 const s=e.target.closest('[data-goal]'),r=e.target.closest('[data-reveal]'),f=e.target.closest('[data-af]'),all=e.target.closest('[data-aall]');
 if(s){const x=(ACH.get(g.steam)||[]).find(y=>y.id===s.dataset.goal);if(!x)return;const on=(g.goals||[]).some(y=>y.id===x.id);
  const goals=on?g.goals.filter(y=>y.id!==x.id):[...(g.goals||[]),{id:x.id,name:x.name}];
  change([[cp(g),{...g,goals}]],on?`Stopped going for ${x.name}.`:`Going for ${x.name}.${g.status==='slot'?` It shows on ${g.name}'s slot card.`:''}`);renderAch(byId(g.id))}
 else if(r){achUi.reveal.add(r.dataset.reveal);renderAch(g)}
 else if(f){achUi.f=f.dataset.af;renderAch(g)}
 else if(all){achUi.all=!achUi.all;achUi.f='all';renderAch(g)}
});
$('det').addEventListener('click',e=>{if(e.target.id==='det')$('det').close()});

/* ---------- dialog helper ---------- */
function ask(title,body,buttons){return new Promise(res=>{
 const d=$('dlg');$('dTitle').textContent=title;$('dBody').innerHTML=body;
 $('dRow').innerHTML=buttons.map((b,i)=>`<button type="submit" value="${b.v}" class="${i===0?'pri':''}">${esc(b.t)}</button>`).join('')+'<button type="submit" value="" class="ghost">Cancel</button>';
 d.onclose=()=>res(d.returnValue||null);d.returnValue='';d.showModal();
})}

/* ---------- actions ---------- */
const byId=id=>games.find(g=>g.id===id);
const cp=g=>g?{...g}:null;
// You clicked Install and came back without it installing: Steam may have said "No licenses" (not on your account).
let INSTWAIT=null;
async function instCheck(){
 const w=INSTWAIT,g=w&&byId(w.id);if(!g||Date.now()-w.at<4000)return;INSTWAIT=null;
 if(Date.now()-w.at>15*60e3||installed(g)||document.querySelector('dialog[open]'))return;
 const v=await ask(`Did Steam install ${g.name}?`,'<p>If Steam said <b>"No licenses"</b>, this game isn\'t on your account, for example from a free weekend or a refund. Play next then stops suggesting it.</p>',[{v:'no',t:'It said No licenses'},{v:'ok',t:'It\'s still installing'}]);
 if(v==='no')act('notmine',g.id);
}
// Details is open on this game: show the change there too.
const reDet=id=>{if($('det').open&&$('det').dataset.id===id)openDetail(id)};
async function act(a,id,kindIn){
 const g=byId(id);if(!g)return;const now=Date.now();
 document.querySelectorAll('.menu[open]').forEach(m=>m.open=false);
 if(a==='infopick'){openInfoPick(g);return}
 if(a==='inforefresh'){if(g.info){host?.postMessage({type:'infoFetch',id:g.id,src:g.info.src,ref:g.info.ref});toast(`Refreshing info for ${g.name}…`)}return}
 if(a==='pickrun'){host?.postMessage({type:'pickFile',forId:g.id});return}
 if(a==='pickcover'){const f=$('coverFile');f.dataset.id=g.id;f.click();return}
 if(a==='play'){
  if(g.steam)host?.postMessage({type:'launch',appid:g.steam});
  // Save first, so the app starts exactly the program saved with this game.
  else{clearTimeout(saveT);host?.postMessage({type:'save',games});host?.postMessage({type:'run',id:g.id})}
  change([[cp(g),{...g,last:now}]],`Launching ${g.name}. Have fun.`);return}
 if(a==='install'){INSTWAIT={id:g.id,at:Date.now()};host?.postMessage({type:'install',appid:g.steam});toast(`Opening Steam to install ${g.name}.`);return}
 if(a==='store'){host?.postMessage({type:'store',appid:g.steam});return}
 if(a==='pin'){settings.pin={id:g.id,t:now};saveSettings();renderHero();showTab('home');toast(`${g.name} is your pick for ${dayPart().phrase}. Another one or Clear goes back to Play next's picks.`);return}
 if(a==='log'){change([[cp(g),{...g,last:now}]],`Logged a session of ${g.name}.`);if(g.status==='slot'){const t=$('n-'+g.id);t&&t.focus()}}
 if(a==='finish'){
  if(g.status==='slot'){change([[cp(g),{...g,status:'done',ended:now}]],`${g.name} finished. Nice.`);return}
  // From the library: maybe you beat it long ago, so ask when (today if you're not sure).
  const today=dayKey(new Date());
  const v=await ask(`Mark ${g.name} as finished?`,`<p>It moves to Finished and stays out of picks, Spin and Fits now. "Back to library" undoes it.</p><label for="finWhen">When did you finish it?</label><input type="date" id="finWhen" value="${today}" max="${today}"><p class="mute">Leave it on today if you're not sure.</p>`,[{v:'yes',t:'Mark finished'}]);
  if(v!=='yes')return;
  const w=$('finWhen')?.value,t=w?new Date(w+'T12:00').getTime():now;
  $('det').open&&$('det').close();
  change([[cp(g),{...g,status:'done',ended:Math.min(t,now)}]],`${g.name} is under Finished.`);return}
 if(a==='drop')change([[cp(g),{...g,status:'dropped',ended:now}]],`Dropped ${g.name}. No guilt. It's under Dropped.`);
 if(a==='shelve')change([[cp(g),{...g,status:'backlog',shelved:true}]],`${g.name} went back to the library, with your note.`);
 if(a==='unlater'){change([[cp(g),{...g,tri:'keep'}]],`${g.name} is back in the library.`);if($('det').open)openDetail(g.id);return}
 if(a==='revive'){$('det').open&&$('det').close();change([[cp(g),{...g,status:'backlog',ended:null,tri:g.tri==='drop'?'keep':g.tri}]],`${g.name} is back in the library.`)}
 if(a==='notmine'){const fr=g.status==='slot';change([[cp(g),{...g,notmine:true,mine:false,...(fr?{status:'backlog'}:{})}]],`${g.name} is marked as not yours${fr?' and left its slot':''}. Play next won\'t suggest it.`);reDet(g.id);return}
 if(a==='mine'){change([[cp(g),{...g,mine:true,notmine:false}]],`${g.name} counts as yours again.`);reDet(g.id);return}
 if(a==='rename'){
  const p=ask(`Rename ${g.name}`,`<label for="renIn">Name in Play next</label><input id="renIn" maxlength="120" autocomplete="off" value="${esc(g.name)}" style="margin-top:6px">`,[{v:'save',t:'Save'}]);
  $('renIn').select();const v=await p,n=plain($('renIn').value.trim());
  if(v==='save'&&n&&n!==g.name){change([[cp(g),{...g,name:n}]],`Renamed to ${n}.`);reDet(g.id)}return}
 if(a==='remove'){$('det').open&&$('det').close();change([[cp(g),null]],`Removed ${g.name}.`)}
 if(a==='promote'){
  $('det').open&&$('det').close();$('spin').open&&$('spin').close();
  let kind=kindIn;
  if(!kind){
   // Any game can go in any slot: suggest the one its kind (or else its tags) points to.
   const gk=guess(tagsOf(g),M(g)),rec=SLOTS.includes(g.kind)?g.kind:SLOTS.includes(gk)?gk:null,order=rec?[rec,...SLOTS.filter(k=>k!==rec)]:SLOTS;
   kind=await ask(`Play ${g.name} next`,`<p>Which slot should it go in?${rec?` Going by its type and tags, <b>${esc(KINDS[rec].n)}</b> fits it best.`:''}</p><ul class="slotocc">${order.map(k=>{const c=slot(k);return`<li><i class="dot k-${k}"></i><span class="sn"><b>${esc(KINDS[k].n)}</b><small>${esc(KINDS[k].d||'')}</small></span><span class="mute">${c?'now: '+esc(c.name):'empty'}</span></li>`}).join('')}</ul>`,order.map(k=>({v:k,t:KINDS[k].n+(k===rec?' (recommended)':'')})));
   if(!kind)return}
  const before=cp(g),next={...g,kind,auto:false,status:'slot',shelved:false,tri:g.tri==='later'?'keep':g.tri},cur=slot(kind);
  if(!cur){change([[before,next]],`${g.name} is now your ${KINDS[kind].n.toLowerCase()} game.`);return landed(kind)}
  const v=await ask(`Your ${KINDS[kind].n.toLowerCase()} slot is taken`,`<p>You're still playing <b>${esc(cur.name)}</b>. What happened to it?</p><p class="mute">One game per slot keeps the list short.</p>`,[{v:'shelve',t:'Shelve it'},{v:'done',t:'I finished it'},{v:'dropped',t:'Drop it'}]);
  if(!v)return;
  const out=v==='shelve'?{...cur,status:'backlog',shelved:true}:{...cur,status:v,ended:now};
  change([[cp(cur),out],[before,next]],`${g.name} is in. ${cur.name} ${v==='shelve'?'is shelved':v==='done'?'is finished':'is dropped'}.`);landed(kind);
 }
}
function landed(k){if(TAB!=='lib')return;showTab('home');setTimeout(()=>pulse(document.querySelector(`.slot[data-dk="${k}"]`)),80)}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-addcat]')){remember();catsPick();if(!$('cats').open)$('cats').showModal();return}
 const b=e.target.closest('[data-act]');if(b){if(b.closest('#ctxMenu'))for(const d of ['libPick','first'])if($(d).open)$(d).close();act(b.dataset.act,b.dataset.id,b.dataset.k);return}
 const sk=e.target.closest('[data-spinkind]');if(sk){const k=sk.dataset.spinkind;if(sk.closest('.slot.open')&&KINDS[k]&&lib(k).length){firstPick(k);fpSpin()}else spin(k);return}
 const f=e.target.closest('[data-fill]');if(f&&f.closest('.slot.open')&&lib(f.dataset.fill).length){firstPick(f.dataset.fill);return}if(f){remember();kf=f.dataset.fill;SHOW=120;renderLists();toLib();return}
 const p=e.target.closest('[data-kf]');if(p){remember();kf=p.dataset.kf;SHOW=120;renderLists();return}
 const st=e.target.closest('[data-store]');if(st){host?.postMessage({type:'store',appid:st.dataset.store});return}
 const dl=e.target.closest('[data-diary]');if(dl){openDetail(dl.dataset.diary,'diary');return}
 const o=e.target.closest('[data-open]');if(o){openDetail(o.dataset.open);return}
 if(e.target.id==='moreBtn'){SHOW+=120;renderLists()}
 if(!e.target.closest('.menu'))document.querySelectorAll('.menu[open]').forEach(m=>m.open=false);
});
document.addEventListener('change',e=>{const k=e.target.dataset?.kind;if(k){const g=byId(k),v=e.target.value;if(g&&g.kind!==v&&g.status==='slot'){if(SLOTS.includes(v))act('promote',g.id,v);else change([[cp(g),{...g,kind:v,auto:false,status:'backlog'}]],`${g.name} went back to the library, as ${KINDS[v].n}.`);return}if(g&&g.kind!==e.target.value)change([[cp(g),{...g,kind:e.target.value,auto:false}]],`${g.name} is now ${KINDS[e.target.value].n}.`)}});
const noteT={};
document.addEventListener('input',e=>{const id=e.target.dataset?.note;if(!id)return;clearTimeout(noteT[id]);const v=e.target.value;noteT[id]=setTimeout(()=>{delete noteT[id];slotNote(id,v)},500)});
// Leaving the box finishes the entry: the card then shows it as the last entry, with an empty box for the next one.
document.addEventListener('focusout',e=>{const id=e.target.dataset?.note;if(!id)return;if(noteT[id]){clearTimeout(noteT[id]);delete noteT[id];slotNote(id,e.target.value)}const had=noteDraft[id];delete noteDraft[id];
 const redraw=()=>setTimeout(()=>{renderHero();if(!document.activeElement?.dataset?.note&&!document.querySelector('.menu[open]')){renderSlots();markTonight()}if(had&&!$('toast').classList.contains('on'))toast('Saved to the diary.')},0);
 // Clicking a button moves focus out of the box first: redraw only after that click went through.
 if(ptrDown)addEventListener('pointerup',redraw,{once:true});else redraw()});
let ptrDown=false;addEventListener('pointerdown',()=>ptrDown=true,true);addEventListener('pointerup',()=>ptrDown=false,true);

// Click outside a dialog (on the dimmed page) to close it, the same as Esc: a dialog can still refuse (cancel).
let downOn=null;document.addEventListener('mousedown',e=>{downOn=e.target},true);
document.addEventListener('click',e=>{const d=e.target;if(d.tagName!=='DIALOG'||!d.open||downOn!==d)return;const r=d.getBoundingClientRect();
 if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)return;
 const c=new Event('cancel',{cancelable:true});d.dispatchEvent(c);if(!c.defaultPrevented)d.close()});
/* ---------- right-click a game: the things you can do with it ---------- */
let ctxFrom=null;
function ctxItems(g){
 const b=(a,t)=>`<button type="button" role="menuitem" data-act="${a}" data-id="${g.id}">${t}</button>`,hr='<hr>',st=g.status;
 const pin=pinned()?.id===g.id?'':b('pin',`Make it my pick for ${dayPart().phrase}`);
 const play=playBtn(g,'').replace('<button ','<button role="menuitem" '),det=`<button type="button" role="menuitem" data-open="${g.id}">Details</button>`,store=g.steam&&host?b('store','Steam store page'):'';
 if(st==='slot')return play+pin+b('log','I played it')+det+b('rename','Rename')+hr+b('finish','Mark finished')+b('shelve','Shelve for later')+b('drop','Drop it')+(store&&hr+store);
 if(st==='done'||st==='dropped')return b('revive','Back to library')+det+b('rename','Rename')+(store&&hr+store);
 return play+pin+b('promote','Put in a slot')+det+b('rename','Rename')+(unsure(g)?b('mine','I own it'):g.steam?b('notmine','Not mine on Steam'):'')+(g.tri==='later'?b('unlater','Back from Someday'):'')+hr+b('finish','Mark finished')+b('drop','Drop it')+store+hr+b('remove','Remove');
}
function openCtx(g,x,y,from){
 const m=$('ctxMenu');closeCtx();ctxFrom=from;
 // In a window (like the slot picker) the rest of the page can't be clicked, so the menu moves into it; as a popover it shows on top.
 const d=from.closest('dialog[open]'),k=d?.id==='first'?FP:d?.id==='libPick'?LP:null;(d||document.body).append(m);
 m.innerHTML=`<div class="ch">${esc(g.name)}</div>`+ctxItems(g);m.showPopover();
 if(k)m.querySelector('[data-act="promote"]')?.setAttribute('data-k',k);
 const r=m.getBoundingClientRect();
 m.style.left=Math.max(6,Math.min(x,innerWidth-r.width-6))+'px';m.style.top=Math.max(6,Math.min(y,innerHeight-r.height-6))+'px';
 m.querySelector('button')?.focus({preventScroll:true});
}
function closeCtx(back){const m=$('ctxMenu');if(!m.matches(':popover-open'))return;m.hidePopover();if(back)ctxFrom?.focus?.({preventScroll:true})}
document.addEventListener('contextmenu',e=>{
 if(e.target.closest('#ctxMenu'))return e.preventDefault();
 const el=e.target.closest('[data-open],[data-drag],[data-fp]'),g=el&&byId(el.dataset.open||el.dataset.drag||el.dataset.fp);
 // Text boxes keep the normal copy and paste menu.
 if(!g||e.target.closest('input,textarea,select')){closeCtx();return}
 e.preventDefault();
 // The menu key and Shift+F10 come with no mouse position: open next to the game instead.
 let x=e.clientX,y=e.clientY;if(!x&&!y){const r=el.getBoundingClientRect();x=r.left+12;y=r.top+24}
 openCtx(g,x,y,el);
});
document.addEventListener('click',e=>{if(!e.target.closest('#ctxMenu .ch'))closeCtx()});
$('ctxMenu').addEventListener('keydown',e=>{
 const B=[...$('ctxMenu').querySelectorAll('button')],i=B.indexOf(document.activeElement);
 if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();e.stopPropagation();closeCtx(true)}
 else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();B[(i+(e.key==='ArrowDown'?1:-1)+B.length)%B.length]?.focus()}
 else if(e.key==='Home'||e.key==='End'){e.preventDefault();B[e.key==='Home'?0:B.length-1]?.focus()}
});
addEventListener('scroll',()=>closeCtx(),{passive:true});addEventListener('resize',()=>closeCtx());addEventListener('blur',()=>closeCtx());
$('pick').addEventListener('keydown',e=>{const n=e.target.closest('.pn[data-open]');if(n&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openDetail(n.dataset.open)}});
// Another one: the next game from your slots (the button sits in the mood row).
$('ctxAnother').onclick=()=>{if(pinned())unpin();else HSKIP.add($('ctxAnother').dataset.another);renderPick();markTonight();if(!$('ctxAnother').hidden)$('ctxAnother').focus()};
// The menu's empty space shows what you said about right now, or nudges you to say it.
function renderMood(){const c=settings.ctx,TL={15:'15 min',30:'30 min',60:'1 hour',120:'2+ hours'},EL={low:'Wiped out',ok:'Okay',high:'Locked in'},n=players();
 $('railMood').innerHTML=c.time&&c.energy?`<small>Right now</small><b>${n>2?n+' players':n===2?'Co-op':'Solo'} · ${TL[c.time]} · ${EL[c.energy]}</b><span>Change</span>`:`<small>Right now</small><b>How are you feeling?</b><span>Set your time and energy for a better pick</span>`}
$('railMood').onclick=()=>{remember();showTab('home');scrollTo({top:0,behavior:smooth()});setTimeout(()=>pulse($('time'),true),350)};
// Analysis: your week, plus all-time numbers about your library.
function renderAna(){
 const y=new Date().getFullYear(),mins=games.reduce((s,g)=>s+(g.minutes|0),0),played=games.filter(g=>g.minutes>0).length;
 const never=games.filter(g=>g.status==='backlog'&&!(g.minutes>0)).length,fin=games.filter(g=>g.status==='done').length,finY=games.filter(g=>g.status==='done'&&g.ended&&new Date(g.ended).getFullYear()===y).length;
 const perfect=games.filter(g=>{const a=achOf(g);return a&&a.total&&a.got===a.total}).length;let ay=0;for(const s of meta.values())ay+=s.ach?.year|0;
 const top=games.filter(g=>g.minutes>0).sort((a,b)=>b.minutes-a.minutes).slice(0,5);
 const T=(v,t)=>`<div><b>${v}</b><span>${t}</span></div>`;
 $('anaAll').innerHTML=`<div class="anat">${T(Math.round(mins/60).toLocaleString()+'h','played in total')}${T(played+' / '+games.length,'games you have played')}${T(never,'never played, waiting in your library')}${T(fin,`finished (${finY} in ${y})`)}${T(perfect,'games with every achievement')}${T(ay,`achievements unlocked in ${y}`)}</div>`+(top.length?`<h4 class="gh">Most played ever</h4><ol class="anatop">${top.map(g=>`<li><button type="button" class="linkb" data-open="${g.id}">${esc(g.name)}</button><span>${hrs(g.minutes)}</span></li>`).join('')}</ol>`:'');
}
$('anaBtn').onclick=()=>{remember();renderWeek();renderAna();renderAnaTri();$('ana').showModal()};
function renderAnaTri(){const {S,t,pct}=triSum();$('anaTri').innerHTML=t?`<div class="anatri"><span><b>${S.length} of ${t}</b> unplayed games sorted</span><div class="abar${pct===100?' full':''}"><i style="width:${pct}%"></i></div><button type="button" class="sm" id="anaTriGo">See backlog progress</button></div>`:'<p class="mute">Nothing to sort yet.</p>'}
$('anaClose').onclick=()=>$('ana').close();
$('ana').addEventListener('click',e=>{if(e.target.closest('[data-open]'))$('ana').close();if(e.target.id==='anaTriGo')openTprog()});
$('nPl').onchange=e=>{settings.ctx.n=+e.target.value;HSKIP.clear();saveSettings();setChips();renderHero();if(settings.fit)renderLists()};
$('ctxClear').onclick=()=>{settings.ctx={time:null,energy:null,who:'solo',n:2};HSKIP.clear();delete settings.pin;saveSettings();setChips();renderHero();if(settings.fit)renderLists()};
// How many players: 2 is co-op (your Duo slot), 3 or 4 is a party.
const players=()=>settings.ctx.who==='duo'?(+settings.ctx.n||2):1;
const PARTY=['Party Game','Party','4 Player Local','Local Multiplayer'];
const isParty=g=>tagsOf(g).some(t=>PARTY.includes(t));
// The little "?" next to the pick: how it chooses.
// The pick, as one line above your slots: what it is, why, and what you can do.
const pline=(eye,name,why,acts,id)=>`<div class="pline"><span class="eyebrow">${eye}</span><b class="pn"${id?` data-open="${id}" data-id="${id}" role="button" tabindex="0" title="Details"`:''}>${name}</b><p class="why">${why}</p>${acts?`<div class="acts">${acts}</div>`:''}${QH}</div>`;
const QH='<button type="button" class="qhelp" data-pickhelp aria-label="How the pick works" title="How the pick works">?</button>';
document.addEventListener('click',e=>{if(!e.target.closest('[data-pickhelp]'))return;
 ask('How the pick works','<p>Say who\'s playing, how much time you have and how much energy. Solo, Play next picks one of the games in your slots: a short session leans to Burst, an hour to Variety, a long focused one to Long-haul, and your own categories when their time and energy match.</p><p>Co-op picks your Duo game. With 3 or 4 players it looks for party games instead.</p><p>The row below ranks your whole library the same way: what fits your time and energy, what\'s installed, and what\'s well rated. <b>Another one</b> shows the next slot game.</p>',[{v:'ok',t:'Got it'}])});
for(const k of ['who','time','energy'])$(k).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;settings.ctx[k]=b.dataset.v;HSKIP.clear();saveSettings();setChips();renderHero();if(settings.fit)renderLists()});
/* ---------- tag filters: type part of a tag, click it, and it becomes a filter chip (games need every chip) ---------- */
const tagF=()=>settings.tagF||(settings.tagF=[]);
const hasTag=(g,t)=>tagsOf(g).some(x=>x.toLowerCase()===t.toLowerCase());
const tagOk=g=>tagF().every(t=>hasTag(g,t));
let sugSel=0;
function renderTagChips(){
 $('qTags').innerHTML=tagF().map((t,i)=>`<span class="qtag">${esc(t)}<button type="button" data-untag="${i}" aria-label="Remove the ${esc(t)} filter" title="Remove">${IC.x}</button></span>`).join('');
 $('q').placeholder=tagF().length?'Add a tag or search…':'Search name or tag';
}
// Tags that match what you typed, with how many games you'd get if you add them.
function tagSuggest(q){
 q=q.trim().toLowerCase();if(q.length<2)return[];
 const pool=basePool().filter(srcOk).filter(instOk).filter(tagOk),cnt=new Map(),chosen=new Set(tagF().map(t=>t.toLowerCase()));
 for(const g of pool)for(const t of new Set(tagsOf(g)))if(!chosen.has(t.toLowerCase())&&t.toLowerCase().includes(q))cnt.set(t,(cnt.get(t)||0)+1);
 return[...cnt].sort((a,b)=>(b[0].toLowerCase().startsWith(q)-a[0].toLowerCase().startsWith(q))||b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,7);
}
function renderSug(){
 const s=tagSuggest($('q').value),box=$('qSug');
 if(!s.length){box.hidden=true;$('q').setAttribute('aria-expanded','false');return}
 sugSel=Math.min(sugSel,s.length-1);
 box.innerHTML=`<div class="sh">${tagF().length?'Narrow down with':'Filter by tag'}</div>`+s.map(([t,n],i)=>`<button type="button" role="option" data-addtag="${esc(t)}" aria-selected="${i===sugSel}" tabindex="-1"><span class="chip">${esc(t)}</span><span class="n">${n} game${n===1?'':'s'}</span></button>`).join('');
 box.hidden=false;$('q').setAttribute('aria-expanded','true');placeSug();
}
// Pin the list right under the search box (it floats above the page, so it follows scrolling by hand).
function placeSug(){
 const box=$('qSug');if(box.hidden)return;
 const r=$('qBox').getBoundingClientRect();
 if(r.bottom<0||r.top>innerHeight){box.hidden=true;return}
 box.style.left=Math.max(8,r.left)+'px';box.style.top=(r.bottom+6)+'px';box.style.width=Math.max(260,r.width)+'px';
}
addEventListener('scroll',placeSug,{passive:true});addEventListener('resize',placeSug);
function addTag(t,noRem){
 if(!t||tagF().some(x=>x.toLowerCase()===t.toLowerCase()))return;
 if(!noRem)remember();tagF().push(t);$('q').value='';sugSel=0;$('qSug').hidden=true;
 SHOW=120;saveSettings();renderTagChips();renderLists();$('q').focus();
}
function dropTag(i){remember();tagF().splice(i,1);SHOW=120;saveSettings();renderTagChips();renderLists()}
$('q').addEventListener('input',()=>{sugSel=0;renderSug();SHOW=120;renderLists()});
$('q').addEventListener('keydown',e=>{
 const open=!$('qSug').hidden,opts=[...$('qSug').querySelectorAll('[data-addtag]')];
 if(e.key==='ArrowDown'&&open){e.preventDefault();sugSel=(sugSel+1)%opts.length;renderSug()}
 else if(e.key==='ArrowUp'&&open){e.preventDefault();sugSel=(sugSel-1+opts.length)%opts.length;renderSug()}
 else if((e.key==='Enter'||e.key==='Tab')&&open&&opts[sugSel]&&$('q').value.trim()){e.preventDefault();addTag(opts[sugSel].dataset.addtag)}
 else if(e.key==='Escape'&&open){e.preventDefault();$('qSug').hidden=true}
 else if(e.key==='Backspace'&&!$('q').value&&tagF().length)dropTag(tagF().length-1);
});
$('q').addEventListener('focus',renderSug);
$('q').addEventListener('blur',()=>setTimeout(()=>{if(!$('qBox').contains(document.activeElement))$('qSug').hidden=true},120));
$('qSug').addEventListener('mousedown',e=>e.preventDefault()); // keep focus in the search box
$('qSug').addEventListener('click',e=>{const b=e.target.closest('[data-addtag]');if(b)addTag(b.dataset.addtag)});
$('qBox').addEventListener('click',e=>{const u=e.target.closest('[data-untag]');if(u){dropTag(+u.dataset.untag);return}if(e.target===$('qBox')||e.target.closest('#qTags'))$('q').focus()});
// Tags in a game's details add the same filter.
$('det').addEventListener('click',e=>{const b=e.target.closest('[data-tagf]');if(!b)return;const t=b.dataset.tagf;remember();$('det').close();if(endedV())kf='';addTag(t,true);toLib()});
$('sortBy').addEventListener('change',e=>{settings.sort=e.target.value;saveSettings();renderLists()});
$('vGrid').onclick=()=>{settings.view='grid';saveSettings();renderLists()};
$('vList').onclick=()=>{settings.view='list';saveSettings();renderLists()};
// Fits now has nothing to go on yet: jump to the time and energy questions.
document.addEventListener('click',e=>{if(!e.target.closest('[data-fitset]'))return;remember();showTab('home');scrollTo({top:0,behavior:smooth()});setTimeout(()=>pulse($('time'),true),350)});
$('fitT').onclick=()=>{
 remember();settings.fit=!settings.fit;SHOW=120;saveSettings();renderLists();
 if(settings.fit&&!fitReady())toast('Pick your time and energy at the top, and the library shows what fits.');
};
$('fitStrip').addEventListener('click',e=>{if(e.target.id!=='fitAll')return;remember();settings.fit=true;if(endedV())kf='';SHOW=120;saveSettings();renderLists();toLib()});
$('srcT').onclick=e=>{const b=e.target.closest('[data-src]');if(!b)return;remember();settings.src=b.dataset.src;SHOW=120;saveSettings();renderLists()};
$('instT').onclick=e=>{const b=e.target.closest('[data-inst]');if(!b)return;remember();settings.inst=b.dataset.inst;SHOW=120;saveSettings();renderLists()};
$('addBtn').onclick=()=>{remember();$('addDlg').showModal()};$('libAdd').onclick=()=>$('addBtn').click();$('libTri').onclick=()=>$('triBtn').click();$('addClose').onclick=()=>$('addDlg').close();

$('addForm').addEventListener('submit',e=>{e.preventDefault();if(!loaded)return;
 const name=$('aName').value.trim();if(!name)return;
 const h=parseInt($('aHours').value,10);
 const launch=$('aPath').value||'';
 change([[null,{id:newId(),name,kind:$('aKind').value,status:'backlog',added:Date.now(),note:'',hours:h>0?h:null,steam:'',launch}]],`Added ${name}.`);
 $('aName').value='';$('aHours').value='';$('aPath').value='';$('aName').focus();
});
$('aBrowse').onclick=()=>{if(!host)return toast('Choosing a program works in the Play next app.');host.postMessage({type:'pickFile',forId:''})};

/* ---------- non-Steam games: desktop shortcuts, launch file, cover ---------- */
let shortcuts=[];
const hasLaunch=p=>games.some(x=>x.launch&&x.launch.toLowerCase()===String(p).toLowerCase());
$('scFind').onclick=()=>{if(!host)return toast('Finding shortcuts works in the Play next app.');$('scFind').disabled=true;$('scFind').textContent='Looking…';host.postMessage({type:'shortcuts'})};
function onShortcuts(list,keep){
 shortcuts=list||[];const L=$('scList'),off=keep?new Set([...L.querySelectorAll('input[data-sc]:not(:checked)')].map(c=>c.dataset.sc)):null;
 $('scFind').disabled=false;$('scFind').textContent='Look again';
 const opts=k=>['unsorted',...SLOTS].map(v=>`<option value="${v}"${v===k?' selected':''}>${KINDS[v].n}</option>`).join('');
 L.innerHTML=shortcuts.length?shortcuts.map((s,i)=>{const had=hasLaunch(s.path);return`<div class="scrow${had?' had':''}"><label title="${esc(s.path)}"><input type="checkbox" data-sc="${i}"${had?' disabled':off&&off.has(String(i))?'':' checked'}><span>${esc(s.name)}${s.src==='epic'?' <span class="mute">· Epic Games</span>':''}${had?' · already added':''}</span></label>${had?'':`<select data-sck="${i}" aria-label="Slot type for ${esc(s.name)}">${opts('unsorted')}</select>`}</div>`}).join(''):'<p class="mute" style="margin:6px">No shortcuts found on your desktop.</p>';
 if(shortcuts.some(s=>!hasLaunch(s.path)))L.insertAdjacentHTML('afterbegin','<div class="sctop"><button type="button" class="linkb" id="scAll">Select none</button></div>');
 L.hidden=false;$('scAdd').hidden=!shortcuts.length;scAllLabel();
 if(!keep&&shortcuts.length)setTimeout(()=>pulse($('scAdd')),60);
}
function scAllLabel(){const b=$('scAll');if(!b)return;const c=[...$('scList').querySelectorAll('input[data-sc]:not(:disabled)')];b.textContent=c.length&&c.every(x=>x.checked)?'Select none':'Select all'}
$('scList').addEventListener('click',e=>{if(e.target.id!=='scAll')return;const c=[...$('scList').querySelectorAll('input[data-sc]:not(:disabled)')],on=!c.every(x=>x.checked);for(const x of c)x.checked=on;scAllLabel()});
$('scList').addEventListener('change',e=>{if(e.target.dataset?.sc!==undefined)scAllLabel()});
$('scAdd').onclick=()=>{
 const add=[];
 for(const c of $('scList').querySelectorAll('input[data-sc]:checked')){
  const s=shortcuts[+c.dataset.sc];if(!s||hasLaunch(s.path))continue;
  const k=$('scList').querySelector(`[data-sck="${c.dataset.sc}"]`)?.value||'unsorted';
  add.push([null,{id:newId(),name:s.name,kind:k,status:'backlog',added:Date.now(),note:'',hours:null,steam:'',launch:s.path}]);
 }
 if(!add.length)return toast('Tick the games you want to add first.');
 change(add,add.length===1?`Added ${add[0][1].name}.`:`Added ${add.length} games.`);
 onShortcuts(shortcuts,true);
};
function onPicked(m){
 if(!m.path)return;
 if(!m.forId){$('aPath').value=m.path;if(!$('aName').value.trim())$('aName').value=m.name||'';return}
 const g=byId(m.forId);if(!g)return;
 change([[cp(g),{...g,launch:m.path}]],`${g.name} now starts with ${fileName(m.path)}.`);
 if($('det').open&&$('det').dataset.id===g.id)openDetail(g.id);
}
// Covers are shrunk to at most 1200px and saved next to your list as a JPEG.
function setCover(file,id){
 if(!file||!host||!byId(id))return;
 const url=URL.createObjectURL(file),img=new Image();
 img.onload=()=>{
  const sc=Math.min(1,1200/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
  host.postMessage({type:'saveCover',id,data:c.toDataURL('image/jpeg',.9).split(',')[1]});
 };
 img.onerror=()=>{URL.revokeObjectURL(url);toast("That couldn't be opened as an image.")};
 img.src=url;
}
$('coverFile').addEventListener('change',e=>{const f=e.target.files?.[0];e.target.value='';setCover(f,e.target.dataset.id)});
document.addEventListener('paste',e=>{
 if(!$('det').open)return;const g=byId($('det').dataset.id);if(!g||g.steam)return;
 const it=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(!it)return;
 e.preventDefault();setCover(it.getAsFile(),g.id);
});
/* ---------- game info for non-Steam games (Steam store or Wikipedia, looked up by name) ---------- */
const infoQ=[],infoLater=new Set();let infoNow=null;
function queueInfo(){
 if(!host)return;
 for(const g of games)if(!g.steam&&!g.info&&!g.infoTried&&infoNow!==g.id&&!infoQ.includes(g.id)&&!infoLater.has(g.id))infoQ.push(g.id);
 pumpInfo();
}
function pumpInfo(){
 if(infoNow||!host)return;const id=infoQ.shift();if(!id)return;
 const g=byId(id);if(!g){pumpInfo();return}
 infoNow=id;host.postMessage({type:'infoAuto',id,name:g.name});
}
function onInfo(m){
 if(m.auto&&infoNow===m.id){infoNow=null;setTimeout(pumpInfo,600)}
 // Couldn't reach Wikipedia: leave it for the next time the app opens.
 if(m.auto&&m.failed){infoLater.add(m.id);return}
 const g=byId(m.id);
 if(!m.auto&&$('infoDlg').open&&$('infoDlg').dataset.id===m.id){if(m.error){$('infoList').innerHTML=`<p class="mute">${esc(m.error)}</p>`;return}$('infoDlg').close()}
 else if(m.error&&!m.auto){toast(m.error);return}
 if(!g)return;
 if(!m.info){if(m.auto){put({...g,infoTried:true});persist();if($('det').open&&$('det').dataset.id===g.id)openDetail(g.id)}return}
 const next={...g,info:m.info,infoTried:true};
 // Unsorted games get a slot type from their genres, like Steam games do.
 if(g.kind==='unsorted'){const k=guess(m.info.tags,m.info);if(k!=='unsorted'){next.kind=k;next.auto=true}}
 put(next);commit();
 if(!m.auto)toast(`${g.name}: info from ${SRC[m.info.src]||'the web'}.`);
 if($('det').open&&$('det').dataset.id===g.id)openDetail(g.id);
}
function openInfoPick(g){
 if(!host)return;const d=$('infoDlg');d.dataset.id=g.id;$('infoQ').value=g.name;$('infoNone').hidden=!g.info;
 searchInfo();d.showModal();
}
function searchInfo(){
 const v=$('infoQ').value.trim();if(!v)return;
 $('infoList').innerHTML='<p class="mute">Searching Wikipedia and the Steam store…</p>';
 host.postMessage({type:'infoSearch',id:$('infoDlg').dataset.id,name:v});
}
let infoCands=[];
function onInfoCands(m){
 if(!$('infoDlg').open||$('infoDlg').dataset.id!==m.id)return;
 infoCands=m.list||[];
 $('infoList').innerHTML=m.error?`<p class="mute">${esc(m.error)}</p>`:infoCands.length?infoCands.map((c,i)=>`<button type="button" class="cand" data-cand="${i}">${okUrl(c.img)?`<img src="${esc(c.img)}" alt="">`:'<span class="ci"></span>'}<span><b>${esc(c.name)}</b><span class="mute">${esc(c.note)}</span></span></button>`).join(''):'<p class="mute">Nothing found. Try a shorter or different name.</p>';
}
$('infoForm').addEventListener('submit',e=>{e.preventDefault();searchInfo()});
$('infoList').addEventListener('click',e=>{const b=e.target.closest('[data-cand]');if(!b)return;const c=infoCands[+b.dataset.cand];if(!c)return;$('infoList').innerHTML=`<p class="mute">Loading info for ${esc(c.name)}…</p>`;host.postMessage({type:'infoFetch',id:$('infoDlg').dataset.id,src:c.src,ref:c.ref})});
$('infoClose').onclick=()=>$('infoDlg').close();
$('infoNone').onclick=()=>{const g=byId($('infoDlg').dataset.id);$('infoDlg').close();if(!g)return;change([[cp(g),{...g,info:null,infoTried:true}]],`Removed the looked-up info for ${g.name}.`);if($('det').open&&$('det').dataset.id===g.id)openDetail(g.id)};
function onCoverSaved(id){
 const g=byId(id);if(!g)return;
 put({...g,cover:`https://covers.test/${id}.jpg?v=${Date.now()}`});commit();toast(`New cover for ${g.name}.`);
 if($('det').open&&$('det').dataset.id===id)openDetail(id);
}

/* ---------- your own categories (settings.cats): name, colour, tags, when it's picked, solo or duo ---------- */
const CAT_MAX=4;
const CAT_COLORS=['#e879f9','#2dd4bf','#f97316','#84cc16','#38bdf8','#f43f5e','#eab308','#8b5cf6','#f472b6','#60a5fa','#ef4444','#a3a3a3'];
// Now playing holds at most this many categories (built-in and your own together). Pick them from the catalog, swap them any time.
const SLOT_MAX=4;
// Ready-made categories: a name, what it's for, a colour, the Steam tags that sort games into it, and when it's picked.
// own: which games to offer to move in when it's added (default: games with one of its tags).
const PRESETS=[
 {g:'Moods',id:'cpcomfort',n:'Comfort pick',d:'A game you already love and keep coming back to.',c:'#f472b6',tags:[],own:g=>(g.minutes|0)>=600,why:"You've played these for 10 hours or more"},
 {g:'Moods',id:'cpcozy',n:'Cozy',d:'Warm and low-stakes: farming, decorating, pottering about.',c:'#84cc16',tags:['Cozy','Farming Sim','Life Sim','Wholesome','Cute'],energy:['low','ok']},
 {g:'Moods',id:'cpwind',n:'Wind down',d:'Calm and easy, for the end of a long day.',c:'#60a5fa',tags:['Relaxing','Casual','Idler','Incremental','Walking Simulator'],energy:['low']},
 {g:'Moods',id:'cpbrainoff',n:'Brain off',d:'Easy, mindless fun when you just want to play.',c:'#f97316',tags:['Survivors-like','Bullet Heaven','Arcade','Clicker'],times:['15','30','60'],energy:['low','ok']},
 {g:'Moods',id:'cpadrenaline',n:'Adrenaline',d:'Fast and intense, for when you are wide awake.',c:'#ef4444',tags:['Fast-Paced','Shooter','FPS','Fighting','Racing','Hack and Slash','Bullet Hell'],energy:['high']},
 {g:'Moods',id:'cpparty',n:'Party',d:'For friends on the couch: three players or more.',c:'#e879f9',tags:['Party Game','Party','4 Player Local','Local Multiplayer'],duo:true},
 {g:'Genres',id:'cppuzzle',n:'Puzzle',d:'Something to chip away at, a few puzzles at a time.',c:'#38bdf8',tags:['Puzzle','Logic','Puzzle Platformer','Point & Click','Hidden Object']},
 {g:'Genres',id:'cpstory',n:'Story',d:'A narrative game or visual novel to see through.',c:'#8b5cf6',tags:['Story Rich','Narrative','Visual Novel','Choices Matter','Interactive Fiction']},
 {g:'Genres',id:'cpstrategy',n:'Strategy',d:'A campaign to plan, build and outsmart in.',c:'#eab308',tags:['Strategy','Grand Strategy','4X','Turn-Based Strategy','RTS','City Builder'],times:['60','120'],energy:['ok','high']},
 {g:'Genres',id:'cpexplore',n:'Explore',d:'An open world or sandbox to wander around in.',c:'#2dd4bf',tags:['Open World','Exploration','Sandbox','Open World Survival Craft']},
 {g:'Genres',id:'cphorror',n:'Horror',d:'Something spooky for a dark evening.',c:'#f43f5e',tags:['Horror','Psychological Horror','Survival Horror']}];
const CAT_WARN='The intent of the tool is to reduce the amount of choices to make; be wary of this when making new categories!';
const TIMES=[['15','15 min'],['30','30 min'],['60','1 hour'],['120','2+ hours']],ENERGY=[['low','Wiped out'],['ok','Okay'],['high','Locked in']];
const cats=()=>(settings.cats||[]).slice(0,CAT_MAX);
const catOf=k=>cats().find(c=>c.id===k)||null;
const catFits=(c,time,energy)=>(!c.times?.length||c.times.includes(String(time)))&&(!c.energy?.length||c.energy.includes(energy));
const catNarrow=c=>(c.times?.length>0&&c.times.length<TIMES.length)||(c.energy?.length>0&&c.energy.length<ENERGY.length);
const hexRgb=h=>[1,3,5].map(i=>parseInt(String(h).slice(i,i+2),16)||0);
function catWhen(c){
 if(c.duo)return'For the two of you';
 const t=c.times?.length&&c.times.length<TIMES.length?TIMES.filter(x=>c.times.includes(x[0])).map(x=>x[1]).join(', '):'any time',e=c.energy?.length&&c.energy.length<ENERGY.length?ENERGY.filter(x=>c.energy.includes(x[0])).map(x=>x[1].toLowerCase()).join(' or '):'any energy';
 return`Picked for ${t}, ${e}`;
}
// Keeps the slot list, names, colours, menu and charts in step with settings.cats.
// Names you type end up in the page's HTML in many places, so the three characters that could break it are dropped.
const plain=v=>String(v??'').replace(/[<>"]/g,'');
function syncCats(){
 const C=cats(),hid=new Set((settings.hide||[]).filter(k=>BASE_ALL.includes(k))),ren=settings.ren||{};
 BASE.length=0;BASE.push(...BASE_ALL.filter(k=>!hid.has(k)));
 for(const k of Object.keys(KINDS))if(k!=='unsorted')delete KINDS[k];
 SLOTS.length=0;SLOTS.push(...BASE,...C.map(c=>c.id));
 let css='';
 // Built-in kinds: your name, description and colour where you changed them. A colour you picked wins over the theme's.
 for(const k of BASE){const o=ren[k]||{};KINDS[k]={n:plain(o.n)||KDEF[k].n,d:plain(o.d)||KDEF[k].d,base:true};if(o.c){const ink=lum(hexRgb(o.c))>.4?'#101018':'#ffffff';css+=`html:root{--${k}:${o.c}!important;--${k}Ink:${ink}!important}`}}
 for(const c of C){KINDS[c.id]={n:plain(c.n)||'Category',d:plain(c.d)||catWhen(c)+'.',custom:true};const ink=lum(hexRgb(c.c))>.4?'#101018':'#ffffff';css+=`:root{--${c.id}:${c.c};--${c.id}Ink:${ink}}.k-${c.id}{background:var(--${c.id});color:var(--${c.id}Ink)}`}
 let st=$('catCss');if(!st){st=document.createElement('style');st.id='catCss';document.head.appendChild(st)}st.textContent=css;
 // A game in a category that no longer exists goes back to its tag-based kind.
 let fixed=false;games=games.map(g=>KINDS[g.kind]?g:(fixed=true,{...g,kind:guess(tagsOf(g),M(g)),auto:true,was:g.kind,status:g.status==='slot'?'backlog':g.status}));if(fixed&&loaded)persist();
 if(kf&&!['done','dropped','later','couch','unsorted'].includes(kf)&&!KINDS[kf])kf='';
 WK=Object.fromEntries([...SLOTS.map(k=>[k,[KINDS[k].n,`var(--${k})`]]),['other',['Other','var(--unsorted)']]]);
 $('railKinds').innerHTML=SLOTS.map(k=>`<button type="button" class="nav small" data-go="libSec" data-f="${k}" title="${esc(KINDS[k].n)}"><i class="dot k-${k}"></i><span>${esc(KINDS[k].n)}</span></button>`).join('');
 const ak=$('aKind'),av=ak.value;ak.innerHTML=SLOTS.map(k=>`<option value="${k}">${esc(KINDS[k].n)}</option>`).join('');if(KINDS[av])ak.value=av;
 $('slots').style.setProperty('--sc',SLOTS.length<=SLOT_MAX?SLOT_MAX:SLOTS.length<=6?3:4);
 if(typeof markNav==='function')markNav();
}
let CATF=null;// the category being edited: {id|null, tags:[]}
function catsList(){
 const C=cats(),full=SLOTS.length>=SLOT_MAX;
 const row=(k,d)=>`<div class="catr"><i class="dot k-${k}"></i><b>${esc(KINDS[k].n)}</b><p>${esc(d)}</p><div class="row"><button type="button" class="sm" data-cat="edit" data-cid="${k}">Edit</button><button type="button" class="sm" data-cat="swap" data-cid="${k}">Swap</button><button type="button" class="sm ghost" data-cat="${BASE.includes(k)?'hide':'del'}" data-cid="${k}">Remove</button></div></div>`;
 $('catsBody').innerHTML=`<h3>Your categories</h3><p class="mute">Each one gets a slot under Now playing. Up to ${SLOT_MAX}, and you can swap them any time.</p>
 <div class="catl">${BASE.map(k=>row(k,KINDS[k].d)).join('')}${C.map(c=>row(c.id,KINDS[c.id].d)).join('')}${SLOTS.length?'':'<p class="mute">None yet. Add one to get started.</p>'}</div>
 <div class="row"><button type="button" class="pri" data-cat="add"${full?' disabled':''}>Add a category</button><span class="mute" style="font-size:13px">${SLOTS.length} of ${SLOT_MAX}${SLOTS.length>SLOT_MAX?': remove one to get back to '+SLOT_MAX:''}</span><button type="button" data-cat="close" style="margin-inline-start:auto">Done</button></div>`;
}
// The catalog: the built-in four and the ready-made ones. swap: the category it replaces.
function catsPick(swap){
 const full=!swap&&SLOTS.length>=SLOT_MAX,own=!swap&&cats().length>=CAT_MAX;
 const item=(id,n,d,col)=>{const on=SLOTS.includes(id);return`<button type="button" class="catp" data-cpick="${id}"${on||full?' disabled':''}><i class="dot" style="background:${col}"></i><b>${esc(n)}</b><span>${esc(d)}</span>${on?'<em>Added</em>':''}</button>`};
 const group=g=>`<p class="catsub">${g}</p><div class="catg">${PRESETS.filter(p=>p.g===g).map(p=>item(p.id,p.n,p.d,p.c)).join('')}</div>`;
 $('catsBody').innerHTML=`<h3>${swap?`Swap ${esc(KINDS[swap].n)} for…`:'Add a category'}</h3><p class="mute">${swap?`${slot(swap)?esc(slot(swap).name)+' leaves its slot and goes back to your library. ':''}Pick what takes its place.`:full?`You have ${SLOT_MAX} already. Remove or swap one first.`:'Pick what you want on the go. Each one gets a slot under Now playing.'}</p>
 <p class="catsub">Classics</p><div class="catg">${BASE_ALL.map(k=>item(k,settings.ren?.[k]?.n||KDEF[k].n,KDEF[k].d,`var(--${k})`)).join('')}</div>
 ${group('Moods')}${group('Genres')}
 <div class="row"><button type="button" data-cat="new"${full||own?' disabled':''}>Make your own</button><button type="button" data-cat="list" style="margin-inline-start:auto">Back</button></div>`;
 $('catsBody').dataset.swap=swap||'';
}
function addPreset(p){
 const c={id:p.id,n:p.n,d:p.d,c:p.c,tags:[...p.tags],times:p.times||TIMES.map(x=>x[0]),energy:p.energy||ENERGY.map(x=>x[0]),duo:!!p.duo};
 settings.cats=[...cats().filter(x=>x.id!==c.id),c];saveSettings();syncCats();render();toast(`Added ${c.n}. ${fitsMsg(c.id)}`);
}
const fitsMsg=k=>{const n=lib(k).length;return n?`${n} of your games fit it, and they stay in their other categories too.`:'None of your games fit it yet.'};
// Add a category from the catalog, after removing the one it replaces (if any).
async function pickCat(id,swap){
 if(swap&&!(await (BASE_ALL.includes(swap)?hideBase(swap):delCat(swap))))return;
 if(BASE_ALL.includes(id))restoreBase(id);else{const p=PRESETS.find(x=>x.id===id);if(p)addPreset(p)}
 if($('cats').open)catsList();
}
const warnBox=()=>`<div class="warnc" role="note"><svg viewBox="0 0 24 24"><path d="M12 2 1 21h22zm-1 7h2v6h-2zm0 8h2v2h-2z"/></svg><span>${esc(CAT_WARN)}</span></div>`;
function catsForm(id){
 const base=BASE.includes(id);
 const c=base?{id,n:KINDS[id].n,d:settings.ren?.[id]?.d||'',c:settings.ren?.[id]?.c||''}:id?catOf(id):null;if(id&&!c)return catsList();
 CATF={id,base,tags:[...(c?.tags||[])]};
 const used=new Set(cats().map(x=>x.c)),col=base?c.c:(c?.c||CAT_COLORS.find(x=>!used.has(x))||CAT_COLORS[0]);
 const allTags=[...new Set(games.flatMap(g=>tagsOf(g)))].sort((a,b)=>a.localeCompare(b));
 const on=(list,v)=>!list?.length||list.includes(v);
 $('catsBody').innerHTML=`<h3>${c?`Edit ${esc(c.n)}`:'New category'}</h3>${base?'':warnBox()}
 <form id="catForm" novalidate>
  <div><label for="cName">Name</label><input id="cName" maxlength="24" autocomplete="off" value="${esc(c?.n||'')}" placeholder="${base?esc(KDEF[id].n):'e.g. Horror, Cozy or Rhythm'}"></div>
  <div><label for="cDesc">What's it for? (optional)</label><input id="cDesc" maxlength="90" autocomplete="off" value="${esc(c?.d||'')}" placeholder="${base?esc(KDEF[id].d):'Shown on its empty slot, e.g. Something spooky for a dark evening.'}"></div>
  <div><label>Colour</label><div class="cswatch" role="radiogroup" aria-label="Colour">${base?`<label title="The theme's colour" class="thm"><input type="radio" name="cCol" value=""${!col?' checked':''}><i></i></label>`:''}${CAT_COLORS.map(x=>`<label title="${x}"><input type="radio" name="cCol" value="${x}"${x===col?' checked':''}><i style="background:${x}"></i></label>`).join('')}</div>${base?'<p class="mute" style="font-size:13px;margin:4px 0 0">The first one follows the theme.</p>':''}</div>
  ${base?`<p class="mute" style="font-size:13px;margin:0">${esc(KDEF[id].n)} is built in, so Play next picks it with its own rules: its Steam tags, and your time and energy. There are no tags or times to set here. You can rename it, change its colour, or remove it from the list.</p>
  <p class="cerr" id="cErr" role="alert"></p>
  <div class="row"><button type="submit" class="pri">Save</button><button type="button" data-cat="list">Cancel</button></div>
 </form>`:`
  <div><label for="cTagIn">Steam tags it looks for (optional)</label><div class="ctags" id="cTags"></div><div class="ownrow"><input id="cTagIn" list="cTagList" autocomplete="off" placeholder="Type a tag, e.g. Horror, then Enter"><button type="button" id="cTagAdd">Add</button></div><datalist id="cTagList">${allTags.map(t=>`<option value="${esc(t)}">`).join('')}</datalist><p class="mute" style="font-size:13px;margin:4px 0 0">Games with one of these tags show up in this category, and stay in their other categories too.</p></div>
  <fieldset><legend>When should it be picked?</legend>
   <div class="cchk">${TIMES.map(([v,t])=>`<label class="chk"><input type="checkbox" name="cTime" value="${v}"${on(c?.times,v)?' checked':''}>${t}</label>`).join('')}</div>
   <div class="cchk">${ENERGY.map(([v,t])=>`<label class="chk"><input type="checkbox" name="cEn" value="${v}"${on(c?.energy,v)?' checked':''}>${t}</label>`).join('')}</div>
   <p class="mute" style="font-size:13px;margin:0">Its game gets picked at the top when your time and energy match. The narrower you set this, the more it wins over the built-in slots.</p>
  </fieldset>
  <label class="chk"><input type="checkbox" id="cDuo"${c?.duo?' checked':''}>It's for the two of us (picked when "The two of us" is chosen, not solo)</label>
  <p class="cerr" id="cErr" role="alert"></p>
  <div class="row"><button type="submit" class="pri">${c?'Save':'Create category'}</button><button type="button" data-cat="list">Cancel</button></div>
 </form>`}`;
 if(!base)drawCTags();$('cName').focus();
}
function drawCTags(){$('cTags').innerHTML=CATF.tags.map((t,i)=>`<span class="chip">${esc(t)}<button type="button" class="sm ghost icon" data-ctagx="${i}" aria-label="Remove ${esc(t)}" style="min-height:0;width:20px;height:20px">${IC.x}</button></span>`).join('')}
function addCTag(){const i=$('cTagIn'),v=i.value.trim();if(!v)return;const known=[...$('cTagList').options].map(o=>o.value).find(x=>x.toLowerCase()===v.toLowerCase())||v;if(!CATF.tags.some(t=>t.toLowerCase()===known.toLowerCase())&&CATF.tags.length<12)CATF.tags.push(known);i.value='';drawCTags();i.focus()}
async function saveCat(){
 const n=plain($('cName').value).trim().replace(/\s+/g,' '),err=t=>{$('cErr').textContent=t};
 if(!n)return err('Give it a name.');
 if([...SLOTS,'unsorted'].some(k=>k!==CATF.id&&KINDS[k].n.toLowerCase()===n.toLowerCase()))return err(`There's already a category called ${n}.`);
 if(CATF.base){
  const k=CATF.id,d=$('cDesc').value.trim();
  settings.ren={...(settings.ren||{}),[k]:{n:n===KDEF[k].n?'':n,d:d===KDEF[k].d?'':d,c:document.querySelector('[name=cCol]:checked')?.value||''}};
  saveSettings();syncCats();render();catsList();toast(`Saved ${n}.`);return;
 }
 const times=[...document.querySelectorAll('[name=cTime]:checked')].map(x=>x.value),energy=[...document.querySelectorAll('[name=cEn]:checked')].map(x=>x.value),duo=$('cDuo').checked;
 if(!duo&&(!times.length||!energy.length))return err('Tick at least one time and one energy level.');
 if(!CATF.id&&SLOTS.length>=SLOT_MAX)return err(`You have ${SLOT_MAX} categories already. Remove or swap one first.`);
 if($('cTagIn').value.trim())addCTag();
 const old=CATF.id?catOf(CATF.id):null;
 const c={id:CATF.id||'c'+Date.now().toString(36),n,d:$('cDesc').value.trim(),c:document.querySelector('[name=cCol]:checked')?.value||CAT_COLORS[0],tags:CATF.tags,times,energy,duo};
 settings.cats=old?cats().map(x=>x.id===c.id?c:x):[...cats(),c];saveSettings();syncCats();render();
 catsList();
 toast(old?`Saved ${n}.`:`Made ${n}. ${fitsMsg(c.id)}`);
}
// Removing a built-in kind: its games go where their tags point instead; bringing it back puts them back.
async function hideBase(k){
 const n=KINDS[k].n,S=slot(k),L=games.filter(g=>g.kind===k&&g!==S);
 const v=await ask(`Remove ${n}?`,`<p>${L.length?`Its ${L.length} ${L.length===1?'game goes':'games go'} to the kind their tags point to instead (or Unsorted).`:'It has no games.'}${S?` <b>${esc(S.name)}</b> leaves its slot and goes back to your library.`:''}</p><p class="mute">${k==='social'&&!cats().some(c=>c.duo)?'"The two of us" goes away from the top too. ':''}You can add it back from Categories any time.</p>`,[{v:'yes',t:`Remove ${n}`}]);
 if(v!=='yes')return false;
 settings.hide=[...new Set([...(settings.hide||[]),k])];saveSettings();
 syncCats();render();catsList();toast(`Removed ${n}. Add it back any time under Categories.`);return true;
}
function restoreBase(k){
 settings.hide=(settings.hide||[]).filter(x=>x!==k);saveSettings();
 // Games that left when it was removed come back, unless you've placed them yourself since.
 games=games.map(g=>g.was===k&&g.auto&&g.status!=='slot'?{...g,kind:k}:g);persist();
 syncCats();render();catsList();toast(`${KINDS[k].n} is back, with its own slot. ${fitsMsg(k)}`);
}
async function delCat(id){
 const c=catOf(id);if(!c)return false;const S=slot(id),L=games.filter(g=>g.kind===id&&g!==S);
 const v=await ask(`Remove ${c.n}?`,`<p>${L.length?`Its ${L.length} ${L.length===1?'game goes':'games go'} back to the kind their tags point to (or Unsorted).`:'Games that fit it stay in their other categories.'}${S?` <b>${esc(S.name)}</b> leaves its slot and goes back to your library.`:''}</p>`,[{v:'yes',t:`Remove ${esc(c.n)}`}]);
 if(v!=='yes')return false;
 settings.cats=cats().filter(x=>x.id!==id);saveSettings();
 syncCats();// moves its games back (no undo for the category itself)
 render();catsList();toast(`Removed ${c.n}.`);return true;
}
$('catBtn').onclick=()=>{remember();catsList();$('cats').showModal()};
$('cats').addEventListener('click',e=>{
 const b=e.target.closest('[data-cat]');
 if(b){const a=b.dataset.cat;if(a==='new')catsForm(null);else if(a==='add')catsPick();else if(a==='swap')catsPick(b.dataset.cid);else if(a==='edit')catsForm(b.dataset.cid);else if(a==='del')delCat(b.dataset.cid);else if(a==='hide')hideBase(b.dataset.cid);else if(a==='restore')restoreBase(b.dataset.cid);else if(a==='list')catsList();else if(a==='close')$('cats').close();return}
 const p=e.target.closest('[data-cpick]');if(p){pickCat(p.dataset.cpick,$('catsBody').dataset.swap||null);return}
 const x=e.target.closest('[data-ctagx]');if(x){CATF.tags.splice(+x.dataset.ctagx,1);drawCTags();return}
 if(e.target.id==='cTagAdd')addCTag();
});
$('cats').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='cTagIn'){e.preventDefault();addCTag()}});
$('cats').addEventListener('submit',e=>{e.preventDefault();saveCat()});

/* ---------- first run: empty library, first game, a short walkthrough ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-first]');if(!b)return;const v=b.dataset.first;
 if(v==='scan'){remember();$('addDlg').showModal();if(!$('scanBtn').disabled)$('scanBtn').click()}
 else if(v==='add'){remember();$('addDlg').showModal()}
 else if(v==='tour'){$('themes').open&&$('themes').close();showTour()}
 else if(v==='pick')firstPick()});
// FP: the open slot the picker fills, or null for "pick your first game".
/* ---------- the slot picker: five games, chosen with some thought ---------- */
// Where you stand with a game: never started and stalled ones get a push, ones you've played a lot step back (except for Comfort pick).
function pState(g,k){
 const mn=g.minutes|0,a=achOf(g),pct=a&&a.total?a.got/a.total:0;
 if(mn<30)return{s:8,t:mn?'Barely started':'Never played'};
 if(mn>=1200||pct>=.8)return k==='cpcomfort'?{s:10,t:'An old favourite'}:{s:-15,t:pct>=.8?`${Math.round(pct*100)}% of achievements done`:hrs(mn)};
 if(g.last&&days(g.last)>60)return{s:10,t:`${hrs(mn).replace(' played','')} in, last played ${ago(g.last)}`};
 return{s:4,t:'Played recently'};
}
// Your taste, from what you finished (+2), played for 10 hours or more (+1) or dropped (-2): per tag, how much better it does than your average tag, so tags every game shares count for nothing.
function tasteOf(){
 const w=new Map(),n=new Map();
 for(const g of games){const v=g.status==='done'?2:g.status==='dropped'?-2:(g.minutes|0)>=600?1:0;for(const t of tagsOf(g).slice(0,8)){n.set(t,(n.get(t)||0)+1);if(v)w.set(t,(w.get(t)||0)+v)}}
 let W=0,N=0;for(const [t,c] of n){W+=w.get(t)||0;N+=c}const B=N?W/N:0;
 return g=>{let s=0;for(const t of tagsOf(g).slice(0,8)){const c=n.get(t)||0;s+=((w.get(t)||0)-B*c)/(c+5)}return Math.max(-10,Math.min(12,Math.round(s*6)))};
}
// Every game for slot k with a score and the reasons behind it, best first.
function rankFor(k){
 const ready=fitReady(),tb=tasteOf(),seen=settings.fpSeen||{},rb=g=>{const sc=score(g);return sc>0?Math.max(0,Math.min(15,(sc-60)/2.5)):0};
 return lib(k).map(g=>{
  const f=ready?fit(g):undefined,st=pState(g,k),t=tb(g);
  // Shown here before and not picked: it slowly makes room for others.
  const s=(f?f.s:f===null?20:50+rb(g))+st.s+t+(g.kind===k?4:0)-Math.min(15,3*(seen[g.id]|0));
  return{g,s,why:[st.t,f?.why.find(w=>w!=='installed')||'',t>=6?'your kind of game':''].filter(Boolean)};
 }).sort((a,b)=>b.s-a.s);
}
const series=g=>{const w=String(g.name).toLowerCase().match(/[a-z0-9]+/g)||[];return w[0]?.length>3?w[0]:null};
// Five from the best 14: drawn by score (so it's not the same five every time), with look-alikes (same main tag or series) pushed down.
function pickFive(list){
 const pool=list.slice(0,14),out=[];
 while(out.length<5&&pool.length){
  const adj=pool.map(x=>{const t=tagsOf(x.g)[0],sr=series(x.g);return x.s-14*out.filter(o=>t&&tagsOf(o.g)[0]===t||sr&&series(o.g)===sr).length});
  const top=Math.max(...adj),w=adj.map(a=>Math.exp((a-top)/6));
  let r=Math.random()*w.reduce((a,b)=>a+b,0),i=0;while(i<w.length-1&&(r-=w[i])>0)i++;
  out.push(pool.splice(i,1)[0]);
 }
 return out;
}
function markSeen(ids){const s={...(settings.fpSeen||{})},keep=new Set(games.map(g=>g.id));for(const id of ids)s[id]=Math.min(9,(s[id]|0)+1);settings.fpSeen=Object.fromEntries(Object.entries(s).filter(([id])=>keep.has(id)).slice(-400));saveSettings()}
let FP=null,FPL=[];
function firstPick(k){
 FP=typeof k==='string'?k:null;
 const n=FP&&KINDS[FP].n,pool=lib(FP||undefined),d=$('first');
 FPL=FP?pickFive(rankFor(FP)):[];
 const L=FP?FPL.map(x=>x.g):pool.slice().sort((a,b)=>(b.last||0)-(a.last||0)||score(b)-score(a)).slice(0,12);
 const cur=FP&&slot(FP);d.classList.toggle('rich',!!FP);d.style.setProperty('--kc',FP?`var(--${FP})`:'var(--acc)');
 $('firstH').textContent=FP?(cur?`Swap your ${n} game`:`Pick a ${n} game`):'Pick your first game';d.setAttribute('aria-label',$('firstH').textContent);
 $('firstNote').textContent=cur?`You're playing ${cur.name} there now: pick one and say what happened to it.`:'Five on purpose: pick one, give it an evening, then decide.';
 $('firstList').classList.toggle('rich',!!FP);$('firstList').classList.remove('hasf');
 $('firstSub').hidden=!!FP;$('firstMore').hidden=$('firstNote').hidden=!FP;$('firstLib').hidden=!!FP;
 $('firstList').innerHTML=FP?(FPL.map(({g},i)=>{const m=M(g);return`<button type="button" class="card fp rich" data-fp="${g.id}" style="--i:${i}" aria-label="${esc(g.name)}"><span class="cvw"><span class="ph">${esc(g.name)}</span>${art(g,'library_600x900.jpg',m.cover,'')}<span class="vb">${badge(g)}</span>${installed(g)?'':`<span class="ni" title="Not installed">${IC.dl}</span>`}</span></button>`}).join('')||'<p class="mute">No games here yet.</p>'):L.map(g=>`<button type="button" class="card fp" data-fp="${g.id}"><span class="ph">${esc(g.name)}</span>${art(g,'library_600x900.jpg',M(g).cover,'')}<b>${esc(g.name)}</b><small>${esc(KINDS[g.kind]?.n||'Unsorted')+(g.last?' · '+ago(g.last):'')}</small></button>`).join('')||'<p class="mute">No games in your library yet.</p>';
 $('fpReel').hidden=true;$('firstList').hidden=false;$('first').querySelector('[data-fpback]').hidden=true;
 $('fpBg').innerHTML='';$('fpInfo').dataset.id='';$('fpInfo').hidden=!FPL.length;if(FPL.length)fpFocus(FPL[0].g.id);
 if(FP)markSeen(L.map(g=>g.id));
 // Point at the backlog pile that would sharpen these picks: this kind, or else the unsorted games.
 const pile=FP&&(triLeft(FP)?FP:triLeft('unsorted')?'unsorted':null),c=pile?triLeft(pile):0;
 $('firstTip').hidden=!pile;
 if(pile)$('firstTip').innerHTML=`${c} ${pile===FP?esc(n)+' ':''}${c===1?"game isn't":"games aren't"} sorted yet. <button type="button" class="linkb" data-fptri="${pile}">Sort them</button> for better picks.`;
 $('firstLib').textContent='Browse the whole library instead';
 remember();d.showModal();
}
// The game in focus (hovered, or reached with the arrow keys): its art behind the window and one strip with what matters.
function fpFocus(id){
 const x=FPL.find(o=>o.g.id===id);if(!x||$('fpInfo').dataset.id===id)return;const g=x.g,m=M(g),hb=+g.hours||0;$('fpInfo').dataset.id=id;
 for(const c of $('firstList').querySelectorAll('[data-fp]'))c.classList.toggle('on',c.dataset.fp===id);$('firstList').classList.add('hasf');
 const bg=$('fpBg'),img=art(g,'library_hero.jpg',m.hero||g.hero,'');
 if(img){bg.insertAdjacentHTML('beforeend',img);const el=bg.lastElementChild;requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('in')));while(bg.children.length>2)bg.firstElementChild.remove()}
 const why=x.why.join(' · ').replace(/^./,c=>c.toUpperCase());
 $('fpInfo').innerHTML=`<div class="fpi"><b class="fname" title="${esc(g.name)}">${esc(g.name)}</b><div class="fpr">${why?`<span class="why" title="${esc(why)}">${esc(why)}</span>`:''}${badge(g)}${hb?`<span>~${hb}h to beat</span>`:''}${installed(g)?'':'<span>Not installed</span>'}</div></div><button type="button" class="ghost" data-open="${g.id}">Details</button><button type="button" class="pri" data-fpput="${g.id}">Put it in the slot</button>`;
 $('fpInfo').classList.remove('swap');void $('fpInfo').offsetWidth;$('fpInfo').classList.add('swap');
}
$('firstList').addEventListener('pointerover',e=>{const c=FP&&e.target.closest('[data-fp]');if(c)fpFocus(c.dataset.fp)});
$('firstList').addEventListener('focusin',e=>{const c=FP&&e.target.closest('[data-fp]');if(c)fpFocus(c.dataset.fp)});
$('firstList').addEventListener('keydown',e=>{if(!FP||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;const B=[...$('firstList').querySelectorAll('[data-fp]')],i=B.indexOf(document.activeElement);if(i<0)return;e.preventDefault();const nb=B[(i+(e.key==='ArrowRight'?1:-1)+B.length)%B.length];nb.focus();fpFocus(nb.dataset.fp)});
$('first').addEventListener('click',e=>{const b=e.target.closest('[data-fp],[data-fpput]');if(b){const id=b.dataset.fp||b.dataset.fpput;if(settings.fpSeen?.[id]){delete settings.fpSeen[id];saveSettings()}$('first').close();act('promote',id,FP||undefined);return}const t=e.target.closest('[data-fptri]');if(t){$('first').close();openTri(t.dataset.fptri);return}
 if(e.target.closest('[data-fplib]')){libPick(FP);return}
 if(e.target.closest('[data-fpback]')){fpBack();return}
 if(e.target.closest('[data-fpspin]'))fpSpin()});
// Spin, right here: the covers make way for a reel of every game this slot could take. Spin again while it spins winds it up (max 5).
let FPLV=0,FPON=false;
function fpLevel(){const d=$('first'),lock=FPON&&FPLV>=5;d.style.setProperty('--lv',FPLV);d.classList.toggle('spinning',FPON);d.classList.toggle('shake',FPON&&FPLV>0);for(let i=1;i<=5;i++)d.classList.toggle('lv'+i,FPON&&FPLV===i);
 const b=d.querySelector('[data-fpspin]');b.disabled=lock;b.lastChild.textContent=lock?'No way back now…':FPON?(FPLV>=4?'Spin again (last one!)':`Spin again ×${FPLV+2}`):$('fpReel').hidden?'Spin':'Spin again';
 $('firstClose').disabled=lock;d.querySelector('[data-fpback]').disabled=FPON}
$('first').addEventListener('cancel',e=>{if(FPON&&FPLV>=5)e.preventDefault()});
function fpSpin(){
 const pool=spinPool(FP);if(!FP||!pool.length){toast('Nothing to spin here yet.');return}
 FPLV=FPON?Math.min(5,FPLV+1):0;$('first').classList.remove('burst');
 $('firstList').hidden=true;$('fpReel').hidden=false;$('fpInfo').hidden=true;$('fpInfo').dataset.id='';
 $('first').querySelector('[data-fpback]').hidden=false;FPON=true;fpLevel();
 reelRun($('fpReel'),$('fpStrip'),pool,FPLV,g=>{
  const big=FPLV>=5;FPON=false;fpLevel();ding(big);
  if(big){$('first').classList.add('burst');setTimeout(()=>$('first').classList.remove('burst'),1500)}
  const r=rankFor(FP).find(x=>x.g.id===g.id);FPL=[...FPL.filter(x=>x.g.id!==g.id),{g,s:0,why:r?r.why:[]}];
  $('fpInfo').hidden=false;fpFocus(g.id);
 });
}
function fpBack(){cancelAnimationFrame(spinRaf);FPON=false;FPLV=0;$('fpReel').hidden=true;fpLevel();$('firstList').hidden=false;$('first').querySelector('[data-fpback]').hidden=true;$('fpInfo').hidden=!FPL.length;const c=$('firstList').querySelector('[data-fp]');$('fpInfo').dataset.id='';if(c)fpFocus(c.dataset.fp)}
$('first').addEventListener('close',()=>{if(FPON||!$('fpReel').hidden)fpBack()});
$('firstClose').onclick=()=>$('first').close();
// "Choose from the library": the Library opens on top of the picker, filtered to the slot. Clicking a game puts it in.
let LP=null;const LPM=document.createComment('library');$('libSec').before(LPM);
function libPick(k){LP=k;$('lpH').textContent=`Choose a ${KINDS[k].n} game`;$('lpBody').append($('libSec'));kf=k;SHOW=120;renderLists();$('libPick').showModal();$('lpBody').scrollTop=0}
$('libPick').addEventListener('close',()=>{LP=null;LPM.after($('libSec'));renderLists()});
$('libPick').addEventListener('click',e=>{const o=LP&&e.target.closest('[data-open]');if(!o||!$('libSec').contains(o))return;e.stopPropagation();e.preventDefault();const k=LP;$('libPick').close();$('first').close();act('promote',o.dataset.open,k)},true);
$('lpClose').onclick=()=>$('libPick').close();
$('firstLib').onclick=()=>{$('first').close();remember();kf=FP||'';SHOW=120;renderLists();toLib()};
const TOUR=[
 ['Your games get sorted into kinds',()=>`${SLOTS.length?`<p>Play next reads each game's Steam tags and puts it in a kind:</p><ul class="tour-k">${SLOTS.map(k=>`<li><i class="dot k-${k}"></i><b>${esc(KINDS[k].n)}</b><span>${esc(KINDS[k].d)}</span></li>`).join('')}</ul>`:`<p>You choose up to ${SLOT_MAX} categories, like these, and Play next sorts your games into them by their Steam tags:</p><ul class="tour-k">${[...BASE_ALL.slice(0,3).map(k=>[KDEF[k].n,KDEF[k].d,`var(--${k})`]),...PRESETS.filter(p=>['cpcozy','cppuzzle'].includes(p.id)).map(p=>[p.n,p.d,p.c])].map(([n,d,c])=>`<li><i class="dot" style="background:${c}"></i><b>${esc(n)}</b><span>${esc(d)}</span></li>`).join('')}</ul>`}<p class="mute">Games it can't place stay Unsorted. You can change any game's kind in its details, or add your own category under Now playing.</p>`],
 ['One game per slot',()=>`<p>Each kind has one slot under <b>Now playing</b>. That's the whole idea: a few games you're actually playing, instead of a backlog of hundreds.</p><p>A game gets a slot when you click <b>Put in a slot</b> on it or drag it onto a slot. If the slot is taken, you finish, shelve or drop the game in it first.</p><p class="mute">Sort backlog helps you clear out games you'll never get to.</p>`],
 ['Say how you feel, get one game',()=>`<p>At the top, say who's playing, how much time you have and how much energy. Play next picks one of your slot games and says why.</p><p>The row under it shows other games from your library that fit right now. After you play, write a line in the game's diary, so next time starts with a recap.</p>`]];
let tourI=0;
function showTour(){tourI=0;drawTour();if(!$('tour').open)$('tour').showModal();$('tourNext').focus();if(!settings.tour){settings.tour=1;saveSettings()}}
function drawTour(){const [t,b]=TOUR[tourI];$('tourBody').innerHTML=`<span class="mute">Step ${tourI+1} of ${TOUR.length}</span><h3>${esc(t)}</h3>${b()}`;$('tourDots').innerHTML=TOUR.map((_,i)=>`<i${i===tourI?' class="on"':''}></i>`).join('');$('tourBack').disabled=!tourI;$('tourNext').textContent=tourI===TOUR.length-1?'Got it':'Next';$('tourSkip').hidden=tourI===TOUR.length-1}
$('tourNext').onclick=()=>{if(tourI<TOUR.length-1){tourI++;drawTour()}else $('tour').close()};
$('tourBack').onclick=()=>{if(tourI){tourI--;drawTour()}};
$('tourSkip').onclick=()=>$('tour').close();
$('tour').addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();$('tourNext').click()}else if(e.key==='ArrowLeft'){e.preventDefault();$('tourBack').click()}});
// The walkthrough shows once, after your first games come in.
$('addDlg').addEventListener('close',()=>{$('apiKey').value=$('famKey').value='';if(!settings.tour&&games.length)setTimeout(showTour,250)});

/* ---------- drag and drop: drag a game onto a slot, or onto the dock at the bottom ---------- */
let DRAG=null;
document.addEventListener('dragstart',e=>{const el=e.target.closest?.('[data-drag]');if(!el)return;const g=byId(el.dataset.drag);if(!g){e.preventDefault();return}
 DRAG=g.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',g.name);
 $('dockT').textContent=`Drop ${g.name} on a slot`;
 $('dockRow').innerHTML=SLOTS.map(k=>{const c=slot(k);return`<div class="dk" data-dk="${k}" style="--kc:var(--${k})"><i class="dot k-${k}"></i><b>${esc(KINDS[k].n)}</b><small>${c?(c.id===g.id?'already here':'replaces '+esc(c.name)):'empty slot'}</small></div>`}).join('')+(g.status!=='done'?'<div class="dk dk-x" data-dk="done"><b>Finished</b><small>already beat it</small></div>':'');
 requestAnimationFrame(()=>{$('dock').hidden=false;document.documentElement.classList.add('dragging')})});
// The drop redraws the library, which removes the dragged card, so its dragend may never reach the page: the drop cleans up too.
function endDrag(){DRAG=null;$('dock').hidden=true;document.documentElement.classList.remove('dragging');document.querySelectorAll('.dk-on').forEach(x=>x.classList.remove('dk-on'))}
document.addEventListener('dragend',endDrag);
document.addEventListener('dragover',e=>{if(!DRAG)return;const t=e.target.closest?.('[data-dk]');if(!t)return;e.preventDefault();e.dataTransfer.dropEffect='move';if(!t.classList.contains('dk-on')){document.querySelectorAll('.dk-on').forEach(x=>x.classList.remove('dk-on'));t.classList.add('dk-on')}});
document.addEventListener('dragleave',e=>{const t=e.target.closest?.('[data-dk]');if(t&&!t.contains(e.relatedTarget))t.classList.remove('dk-on')});
document.addEventListener('drop',e=>{if(!DRAG)return;const t=e.target.closest?.('[data-dk]');if(!t)return;e.preventDefault();const id=DRAG,k=t.dataset.dk;endDrag();
 if(k==='done')act('finish',id);else{const g=byId(id);if(g&&!(g.status==='slot'&&g.kind===k))act('promote',id,k)}});

/* ---------- spin: a reel of covers that slides past the marker and slows down on the pick ---------- */
let spinPick=null,spinRaf=0;
let spinKind=null,SPLV=0,SPON=false;
// Spin again while it still spins: one level up (max 5). At 5 you can't stop it until it lands.
function spLevel(){const d=$('spin'),lock=SPON&&SPLV>=5;d.style.setProperty('--lv',SPLV);d.classList.toggle('spinning',SPON);d.classList.toggle('shake',SPON&&SPLV>0);
 for(let i=1;i<=5;i++)d.classList.toggle('lv'+i,SPON&&SPLV===i);$('spAgain').disabled=lock;$('spClose').disabled=lock;
 $('spAgain').textContent=lock?'No way back now…':SPON&&SPLV>=4?'Spin again (last one!)':SPON&&SPLV?`Spin again ×${SPLV+1}`:'Spin again'}
$('spin').addEventListener('cancel',e=>{if(SPON&&SPLV>=5)e.preventDefault()});
const reelCard=(g,i)=>`<div class="rc" data-i="${i}"><span class="ph">${esc(g.name)}</span>${art(g,'library_600x900.jpg',M(g).cover,'').replace('loading="lazy"','loading="eager" decoding="async"')}</div>`;
function spin(kind,again){
 SPLV=again&&SPON?Math.min(5,SPLV+1):0;$('spin').classList.remove('burst');
 spinKind=kind==='party'||typeof kind==='string'&&KINDS[kind]?kind:null;
 $('spT').textContent=spinKind?(spinKind==='party'?'Spin: a party game':spinKind==='social'?'Spin: something for the two of you':`Spin: ${KINDS[spinKind].n}`):"Can't decide?";
 $('spSlot').hidden=true;
 const pool=spinKind?spinPool(spinKind):filtered().filter(g=>g.status==='backlog'&&!unsure(g)&&(g.kind!=='unsorted'||kf==='unsorted'));
 const d=$('spin');if(!d.open)d.showModal();
 spinPick=null;
 const strip=$('spStrip');
 if(!pool.length){strip.innerHTML='';$('spReel').querySelector('.reel-empty')?.remove();$('spReel').insertAdjacentHTML('beforeend','<div class="reel-empty">Nothing to spin here. Pick another filter or category.</div>');$('spName').textContent='';$('spV').innerHTML='';$('spOpen').disabled=true;SPON=false;spLevel();return}
 $('spReel').querySelector('.reel-empty')?.remove();
 $('spName').textContent='';$('spV').innerHTML='';$('spOpen').disabled=true;
 sndBtn();
 SPON=true;spLevel();
 reelRun($('spReel'),strip,pool,SPLV,final=>{
  const big=SPLV>=5;SPON=false;spLevel();
  spinPick=final;ding(big);
  if(big){$('spin').classList.add('burst');setTimeout(()=>$('spin').classList.remove('burst'),1500)}
  $('spName').textContent=final.name;
  $('spV').innerHTML=`${badge(final)} <span class="mute">${esc(KINDS[final.kind]?.n||'Unsorted')}${tagsOf(final).length?' · '+esc(tagsOf(final).slice(0,3).join(', ')):''}</span>`;
  $('spOpen').disabled=false;if(spinKind&&KINDS[spinKind]){$('spSlot').hidden=false;$('spSlot').textContent=`Put it in the ${KINDS[spinKind].n} slot`}
 });
}
// A reel of covers from pool that slides past the marker and slows down on a random pick. lv (0-5): how wound up it is.
function reelRun(reel,strip,pool,lv,onLand){
 cancelAnimationFrame(spinRaf);strip.style.transform='';
 const final=pool[Math.floor(Math.random()*pool.length)];
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 // A row of random covers with the pick near the end. Neighbours of the pick are different games where possible.
 const N=reduce?7:46,at=N-4,rnd=()=>pool[Math.floor(Math.random()*pool.length)];
 const items=Array.from({length:N},(_,i)=>{if(i===at)return final;let g=rnd();for(let k=0;k<4&&pool.length>1&&g===final&&Math.abs(i-at)<3;k++)g=rnd();return g});
 strip.innerHTML=items.map(reelCard).join('');
 const cards=[...strip.children],w=cards[0].offsetWidth,gap=parseFloat(getComputedStyle(strip).columnGap)||16,W=w+gap,mid=reel.clientWidth/2;
 const xOf=i=>mid-(i*W+w/2);// strip offset that puts card i under the marker
 // Start a couple of cards in, end on the pick, slightly off-centre at first and then settle, like a real reel.
 const x0=xOf(2),jit=(Math.random()-.5)*w*.6,x1=xOf(at)+jit,x2=xOf(at),T1=reduce?0:lv>=5?6200:4300,T2=reduce?0:lv>=5?700:420;
 const look=x=>{for(const c of cards){const dx=Math.abs(c.offsetLeft+w/2+x-mid),k=Math.max(0,1-dx/(W*1.6));c.style.transform=`scale(${(.78+.3*k).toFixed(3)})`;c.style.opacity=(.4+.6*k).toFixed(3)}};
 let last=-1,t0=performance.now();
 const frame=now=>{
  const t=now-t0;let x;
  if(t<T1){const p=t/T1;x=x0+(x1-x0)*(1-Math.pow(1-p,4))}
  else if(t<T1+T2){const p=(t-T1)/T2;x=x1+(x2-x1)*(1-Math.pow(1-p,3))}
  else x=x2;
  strip.style.transform=`translateX(${x.toFixed(1)}px)`;look(x);
  const idx=Math.round((mid-x-w/2)/W);if(idx!==last){if(last>=0&&t<T1)tick(Math.min(idx,30));last=idx}
  if(t<T1+T2){spinRaf=requestAnimationFrame(frame);return}
  cards[at].classList.add('win');onLand(final);
 };
 spinRaf=requestAnimationFrame(frame);
}
$('spin').addEventListener('close',()=>{cancelAnimationFrame(spinRaf);SPON=false;SPLV=0;spLevel()});
// Spin sounds: made on the fly with Web Audio (no sound files). Off with the speaker button in Spin.
let AC=null;
function blip(f,d,type,vol){if(settings.sound===false)return;try{AC=AC||new AudioContext();if(AC.state==='suspended')AC.resume();const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d+.03)}catch{}}
const SV={classic:{t:'square',f:560,v:.028,dt:'sine',d:[784,1175,1568],dv:.08,dd:.4},wood:{t:'triangle',f:240,v:.09,dt:'triangle',d:[523,659,784],dv:.12,dd:.35},arcade:{t:'square',f:900,v:.02,dt:'square',d:[1047,1319,1568,2093],dv:.035,dd:.18},chime:{t:'sine',f:1250,v:.035,dt:'sine',d:[1568,2093,2637],dv:.07,dd:1}};
const sv=()=>SV[settings.spinSnd]||SV.classic,pitch=()=>2**(SPLV*.45);// each spin-again press: about half an octave up, so 5 presses stay listenable
const tick=i=>{const s=sv();blip(Math.min(4200,(s.f+i*9+Math.random()*25)*pitch()),.03,s.t,s.v)};
const ding=big=>{const s=sv();s.d.forEach((f,i)=>setTimeout(()=>blip(f,big?s.dd*1.8:s.dd,s.dt,s.dv),i*85));if(big){blip(98,.9,'sine',.25);setTimeout(()=>s.d.forEach(f=>blip(f*2,1.2,s.dt,s.dv*.6)),300)}};
$('spSndV').onchange=e=>{settings.spinSnd=e.target.value;saveSettings();ding()};
const SND={on:'<svg class="i" viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>',off:'<svg class="i" viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9zm18.4.4L20 8l-2.5 2.5L15 8l-1.4 1.4 2.5 2.6-2.5 2.5L15 16l2.5-2.5L20 16l1.4-1.4-2.5-2.5z"/></svg>'};
function sndBtn(){const on=settings.sound!==false,b=$('spSnd');$('spSndV').value=SV[settings.spinSnd]?settings.spinSnd:'classic';$('spSndV').hidden=!on;b.innerHTML=on?SND.on:SND.off;b.setAttribute('aria-pressed',String(on));b.title=on?'Sound on':'Sound off';b.setAttribute('aria-label',on?'Turn spin sound off':'Turn spin sound on')}
$('spSnd').onclick=()=>{settings.sound=settings.sound===false;saveSettings();sndBtn();if(settings.sound)blip(880,.12,'sine',.07)};
$('spinBtn').onclick=()=>spin();$('spAgain').onclick=()=>spin(spinKind,true);$('spSlot').onclick=()=>{if(spinPick&&spinKind)act('promote',spinPick.id,spinKind)};$('spClose').onclick=()=>$('spin').close();
$('spOpen').onclick=()=>{$('spin').close();if(spinPick)openDetail(spinPick.id)};

/* ---------- sort backlog: one barely-played game at a time ---------- */
// g.tri: 'keep' (want to play), 'later' (someday, out of the way), 'drop' (not for me: dropped). Every choice can be undone.
// TRI.front: a game you just undid, shown again first.
// TRI.pile: the kind being sorted (null = everything). Smaller piles feel doable; the next one is suggested when one is done.
const TRI={undo:[],skip:new Set(),front:null,pile:null};
const triWaits=g=>g.status==='backlog'&&!g.tri&&(g.minutes|0)<60&&!unsure(g);
const triPiles=()=>[...SLOTS,'unsorted'].map(k=>[k,games.filter(g=>triWaits(g)&&g.kind===k).length]).filter(p=>p[1]);
const triQueue=()=>games.filter(g=>triWaits(g)&&(!TRI.pile||g.kind===TRI.pile)&&!TRI.skip.has(g.id)).sort((a,b)=>(b.id===TRI.front)-(a.id===TRI.front)||score(b)-score(a)||a.name.localeCompare(b.name));
const triLeft=k=>games.filter(g=>triWaits(g)&&(!k||g.kind===k)).length;
function renderTri(){
 const Q=triQueue(),g=Q[0],done=games.filter(x=>x.tri).length,P=triPiles(),pn=TRI.pile&&KINDS[TRI.pile]?.n;
 $('triPiles').innerHTML=P.length>1?P.map(([k,n])=>`<button type="button" data-pile="${k}" aria-pressed="${TRI.pile===k}"><i class="dot k-${k}"></i>${esc(KINDS[k].n)} <span class="n">${n}</span></button>`).join('')+`<button type="button" data-pile="" aria-pressed="${!TRI.pile}">Everything <span class="n">${triLeft()}</span></button>`:'';
 $('triN').textContent=`${triLeft(TRI.pile)} to go${pn?' in '+pn:''}${done?` · ${done} sorted`:''}`;
 $('triBack').disabled=!TRI.undo.length;
 $('triBtns').hidden=!g;$('triSkip').hidden=!g;$('triHelp').hidden=!g;
 const ord=[...SLOTS,'unsorted'],nx=TRI.pile&&!triLeft(TRI.pile)?P.find(p=>ord.indexOf(p[0])>ord.indexOf(TRI.pile))||P[0]:null;// the next pile in order, else the first one left
 if(!g&&nx){$('triCard').innerHTML=`<div class="tri-done"><b>${esc(pn)} sorted</b><p class="mute">Nice. Next up: ${esc(KINDS[nx[0]].n)}, with ${nx[1]} ${nx[1]===1?'game':'games'}. Or stop here and come back later.</p><div class="row"><button type="button" class="pri" data-pile="${nx[0]}">Sort ${esc(KINDS[nx[0]].n)} next</button></div></div>`;$('tri').querySelector('.tri-done .pri').focus();return}
 if(!g){$('triCard').innerHTML=`<div class="tri-done"><b>${triLeft()?'That\'s all for now':'Backlog sorted'}</b><p class="mute">${triLeft()?'You skipped the rest. Open this again later for another round.':'Every game you haven\'t really played has a place now. New games show up here when you add them.'}</p>${laterList().length?`<button type="button" class="sm" id="triLater">See your ${laterList().length} Someday games</button>`:''}</div>`;return}
 const m=M(g);$('tri').dataset.id=g.id;
 $('triCard').innerHTML=`<div class="tc"><div class="ti0">${art(g,'header.jpg',m.img||g.img,'')}<span class="kd k-${g.kind}">${KINDS[g.kind].n||'Unsorted'}</span></div><div class="tbd"><h4>${esc(g.name)}</h4>${revLine(g)?`<div class="rev">${revLine(g)}</div>`:''}${chips(g,5)}${m.desc||g.desc?`<p class="d">${esc(m.desc||g.desc)}</p>`:''}<div class="facts">${m.year?`<span>Released ${m.year}</span>`:''}<span>${g.minutes?hrs(g.minutes):'Never played'}</span><span>${installed(g)?'Installed':'Not installed'}</span>${isCouch(g)?'<span>Couch co-op</span>':''}<button type="button" class="linkb" data-open="${g.id}">More about it</button></div></div></div>`;
}
function triPick(v){
 const g=byId($('tri').dataset.id);if(!g||g.tri)return;
 const now=Date.now(),next=v==='drop'?{...g,tri:'drop',status:'dropped',ended:now}:v==='done'?{...g,tri:'keep',status:'done',ended:now}:{...g,tri:v};
 TRI.undo.push(cp(g));TRI.front=null;
 change([[cp(g),next]],v==='done'?`${g.name} is under Finished. Nice.`:v==='keep'?`${g.name}: want to play.`:v==='later'?`${g.name} moved to Someday.`:`${g.name}: not for you. It's under Dropped.`);
 renderTri();
}
// Shown once, after the walkthrough, while there's a real backlog to sort. Points at Sort backlog in the menu.
function triTip(){if(!loaded||settings.triTip||!settings.tour||triLeft()<5||document.querySelector('dialog[open]'))return;placeTip();$('triTip').hidden=false;if(document.activeElement===document.body)$('triTipGo').focus({preventScroll:true})}// never takes focus from something you are typing in
function placeTip(){const r=$('triBtn').getBoundingClientRect(),t=$('triTip');t.style.left=r.right+12+'px';t.style.top=Math.max(90,Math.min(innerHeight-90,r.top+r.height/2))+'px'}
const tipSeen=()=>{$('triTip').hidden=true;if(!settings.triTip){settings.triTip=1;saveSettings()}};
$('triTipGo').onclick=()=>$('triBtn').click();$('triTipNo').onclick=tipSeen;
$('triTip').addEventListener('keydown',e=>{if(e.key==='Escape')tipSeen()});
new ResizeObserver(()=>{if(!$('triTip').hidden)placeTip()}).observe($('rail'));addEventListener('resize',()=>{if(!$('triTip').hidden)placeTip()});
$('tour').addEventListener('close',()=>setTimeout(triTip,400));
$('triBtn').onclick=()=>openTri();
function openTri(pile){tipSeen();remember();TRI.undo=[];TRI.skip.clear();const P=triPiles();TRI.pile=P.some(p=>p[0]===pile)?pile:P.length>1?P[0][0]:null;renderTri();$('tri').showModal();$('triBtns').querySelector('.pri')?.focus()};
$('triBtns').addEventListener('click',e=>{const b=e.target.closest('[data-tri]');if(b)triPick(b.dataset.tri)});
$('triSkip').onclick=()=>{const id=$('tri').dataset.id;if(id)TRI.skip.add(id);TRI.front=null;renderTri()};
$('triBack').onclick=()=>{const b=TRI.undo.pop();if(!b)return;if(TRI.pile)TRI.pile=b.kind;const g=byId(b.id);if(g)change([[cp(g),b]],`Back to deciding on ${b.name}.`);TRI.skip.delete(b.id);TRI.front=b.id;renderTri()};
$('triClose').onclick=()=>$('tri').close();
$('tri').addEventListener('click',e=>{const p=e.target.closest('[data-pile]');if(p){TRI.pile=p.dataset.pile||null;TRI.front=null;renderTri();$('triBtns').querySelector('.pri')?.focus();return}if(e.target.id==='triLater'){$('tri').close();remember();kf='later';SHOW=120;renderLists();toLib()}});
$('tri').addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.altKey||e.ctrlKey||$('triBtns').hidden)return;const v={'1':'drop',ArrowLeft:'drop','2':'later',ArrowDown:'later','3':'keep',ArrowRight:'keep','4':'done',f:'done',F:'done'}[e.key];if(v){e.preventDefault();if(!e.repeat)triKey($('tri').querySelector(`[data-tri="${v}"]`),()=>triPick(v))}else if(e.key==='s'||e.key==='S'){e.preventDefault();if(!e.repeat)triKey($('triSkip'),()=>$('triSkip').click())}});
// A key press lights up its button for a moment, so you see what you chose.
let triBusy=false;function triKey(b,fn){if(triBusy)return;triBusy=true;const id=$('tri').dataset.id;b?.classList.add('kp');setTimeout(()=>{b?.classList.remove('kp');triBusy=false;if($('tri').dataset.id===id)fn()},matchMedia('(prefers-reduced-motion: reduce)').matches?60:170)}

/* ---------- backlog progress: what Sort backlog has done, what's left, and starting over ---------- */
// Sorted = any game with g.tri. What it says now follows its status first: finished and dropped games may have moved on since.
const triSay=g=>g.status==='done'?'Finished':g.status==='dropped'?'Not for me':g.tri==='later'?'Someday':'Want to play';
const triSum=()=>{const S=games.filter(g=>g.tri),L=games.filter(triWaits);return{S,L,t:S.length+L.length,pct:S.length+L.length?Math.round(S.length*100/(S.length+L.length)):100}};
let TPF='left';
function renderTprog(){
 const {S,L,t,pct}=triSum(),c=w=>S.filter(g=>triSay(g)===w).length;
 $('tpN').textContent=t?`${S.length} of ${t} sorted · ${pct}%`:'Nothing to sort yet';
 $('tpBar').style.width=pct+'%';$('tpBar').parentElement.classList.toggle('full',!!t&&!L.length);
 const T=(v,x)=>`<div><b>${v}</b><span>${x}</span></div>`;
 $('tpTiles').innerHTML=T(L.length,'still to sort')+T(c('Want to play'),'want to play')+T(c('Someday'),'someday')+T(c('Not for me'),'not for me')+T(c('Finished'),'already finished');
 const K=[...new Set([...S,...L].map(g=>g.kind))].sort((a,b)=>(a==='unsorted')-(b==='unsorted')||(KINDS[a]?.n||'').localeCompare(KINDS[b]?.n||''));
 $('tpPiles').innerHTML=K.map(k=>{const d=S.filter(g=>g.kind===k).length,n=d+L.filter(g=>g.kind===k).length;return`<div class="tpp"><span><i class="dot k-${k}"></i>${esc(KINDS[k]?.n||'Unsorted')}</span><div class="abar${d===n?' full':''}"><i style="width:${Math.round(d*100/n)}%"></i></div><small>${d} / ${n}</small></div>`}).join('');
 $('tpF').querySelectorAll('[data-tpf]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tpf===TPF));
 const list=TPF==='left'?[...L].sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name)):[...S].sort((a,b)=>triSay(a).localeCompare(triSay(b))||a.name.localeCompare(b.name));
 $('tpList').innerHTML=list.length?list.map(g=>`<li><button type="button" class="linkb" data-open="${g.id}">${esc(g.name)}</button><span>${TPF==='left'?esc(KINDS[g.kind]?.n||'Unsorted')+' · '+(g.minutes?hrs(g.minutes):'never played'):triSay(g)}</span></li>`).join(''):`<li class="mute">${TPF==='left'?'Nothing left to sort. Nice.':'Nothing sorted yet.'}</li>`;
 $('tpSort').hidden=!L.length;$('tpReset').disabled=!S.some(g=>g.status!=='done');
}
function openTprog(){remember();$('tri').open&&$('tri').close();$('ana').open&&$('ana').close();TPF=triSum().L.length?'left':'sorted';renderTprog();$('tprog').showModal()}
// Start over: Want to play and Someday go back on the pile. Not for me only if you say so (it also leaves Dropped). Finished stays finished.
async function triReset(){
 const soft=games.filter(g=>g.tri&&g.status!=='done'&&g.status!=='dropped'),hard=games.filter(g=>g.tri&&g.status==='dropped');
 if(!soft.length&&!hard.length)return;
 const v=await ask('Start sorting over?',`${soft.length?`<p>Your ${soft.length} Want to play and Someday games go back on the to-sort pile.</p>`:''}${hard.length?`<p>${soft.length?'You can also bring back':'Bring back'} the ${hard.length} you called <b>Not for me</b>? They leave Dropped and go back in your library.</p>`:''}<p class="mute">Games you marked Finished stay finished. You can undo this from the message at the bottom.</p>`,
  [...(soft.length?[{v:'soft',t:'Start over'}]:[]),...(hard.length?[{v:'all',t:soft.length?'Start over, also Not for me':'Bring them back'}]:[])]);
 if(!v)return;
 const L=[...soft,...(v==='all'?hard:[])].map(g=>[cp(g),{...g,tri:null,...(g.status==='dropped'?{status:'backlog',ended:null}:{})}]);
 change(L,`Sorting starts over for ${L.length} ${L.length===1?'game':'games'}.`);TPF='left';renderTprog();
}
$('triProg').onclick=openTprog;$('tpClose').onclick=()=>$('tprog').close();$('tpReset').onclick=triReset;
$('tpSort').onclick=()=>{$('tprog').close();openTri()};
$('tprog').addEventListener('click',e=>{const f=e.target.closest('[data-tpf]');if(f){TPF=f.dataset.tpf;renderTprog();return}if(e.target.closest('[data-open]'))$('tprog').close()});

/* ---------- progress: how long a game is, and milestones (chapters) you tick off ---------- */
// g.hours: hours to beat (you fill it in). g.steps: [{id, text, done: unix ms or null}].
// The length progress is measured against: completionist if you're going for 100%, else the main story.
const hoursGoal=g=>(g.goalAll&&+g.hoursAll)||+g.hours||+g.hoursAll||0;
function progOf(g){
 const S=g.steps||[],n=S.length,d=S.filter(s=>s.done).length,h=hoursGoal(g),played=(g.minutes|0)/60;
 if(n)return{pct:Math.round(d*100/n),n,d,next:S.find(s=>!s.done)||null,h,played};
 if(h&&g.steam)return{pct:Math.min(99,Math.round(played*100/h)),n:0,d:0,next:null,h,played};
 return null;
}
const hTime=x=>x?hShort(x):'–';
const hShort=h=>h>=10?Math.round(h)+'h':h>=1?(Math.round(h*10)/10)+'h':Math.round(h*60)+' min';
function progLine(g){
 const p=progOf(g);if(!p)return'';
 const txt=p.n?(p.next?`<span>${p.d}/${p.n} · Next: <b>${esc(p.next.text)}</b></span><button type="button" class="sm" data-pnext="${g.id}" title="Mark ${esc(p.next.text)} as done">${IC.check}Done</button>`:`<span>All ${p.n} milestones done</span>`):`<span>${hShort(p.played)} of ~${hShort(p.h)} · about ${p.pct}% through</span>`;
 return`<div class="sprog"><div class="pbar" role="progressbar" aria-valuenow="${p.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progress in ${esc(g.name)}"><i style="width:${p.pct}%"></i></div><div class="nx">${txt}</div></div>`;
}
function progSec(g){
 const p=progOf(g),S=g.steps||[];
 // Playtime is only known for Steam games.
 const H=hoursGoal(g),hp=H?(g.steam?`${hShort((g.minutes|0)/60)} of ~${hShort(H)}`:`~${hShort(H)} to ${g.goalAll&&g.hoursAll?'100%':'beat'}`):'';
 const sum=[p?.n?`${p.d} of ${p.n} milestones`:'',hp].filter(Boolean).join(' · ')||'Not set up yet';
 return`<section class="achs prog" id="prog"><div class="ah"><b>${IC.flag}Progress</b><span>${sum}</span></div>
 ${p?`<div class="abar"><i style="width:${p.pct}%"></i></div>`:''}
 <div class="plen"><label for="pHours">Main story</label><input type="number" id="pHours" min="0" max="999" step="1" value="${g.hours?esc(g.hours):''}" placeholder="hours"><label for="pHoursAll">Completionist</label><input type="number" id="pHoursAll" min="0" max="9999" step="1" value="${g.hoursAll?esc(g.hoursAll):''}" placeholder="hours">${host?`<button type="button" class="sm" data-hltb="1" title="Asks HowLongToBeat for this game's times. Only its name is sent.">Fetch from HowLongToBeat</button>`:''}<a class="linkb hltb" href="${g.hltb?`https://howlongtobeat.com/game/${encodeURIComponent(g.hltb)}`:`https://howlongtobeat.com/?q=${encodeURIComponent(g.name.replace(/[™®©]/g,"").trim())}`}" target="_blank" rel="noopener" title="Opens HowLongToBeat in your browser">${g.hltb?'Its HowLongToBeat page':'Look it up on HowLongToBeat'}</a></div>
 <div id="hltbRes" class="hltbr" aria-live="polite"></div>
 ${g.hoursAll?`<label class="chk pall"><input type="checkbox" id="pAll"${g.goalAll?' checked':''}>I'm going for 100%: measure progress against the completionist time</label>`:''}
 <h5>Milestones</h5>${S.length?'':'<p class="mute hint">Split a long game into chapters, areas or bosses, and tick them off. The next one shows on the slot card, and each one you finish goes in the diary.</p>'}
 <div class="msl">${S.map(s=>`<div class="ms${s.done?' done':''}${p?.next===s?' next':''}"><label><input type="checkbox" data-pstep="${s.id}"${s.done?' checked':''}>${esc(s.text)}</label>${s.done?`<span class="when">${fmtDay(s.done)}</span>`:''}<button type="button" class="sm ghost icon" data-pdel="${s.id}" aria-label="Remove ${esc(s.text)}" title="Remove">${IC.x}</button></div>`).join('')}</div>
 <div class="dnew"><input id="pNew" placeholder="Add a milestone, e.g. Chapter 3 or Beat the Fire Temple" aria-label="New milestone" autocomplete="off"><button type="button" class="sm" data-padd="1">Add</button></div>
 ${S.length?'':'<button type="button" class="linkb" data-pchap="1">Or add numbered chapters…</button>'}</section>`;
}
// HowLongToBeat answers for the open game: pick the right match, its times go into the fields.
let HLTB=[];
function onHltb(m){
 if(!$('det').open||$('det').dataset.id!==m.id)return;
 const b=document.querySelector('[data-hltb]');if(b){b.disabled=false;b.textContent='Fetch from HowLongToBeat'}
 const r=$('hltbRes');if(!r)return;
 if(m.error){r.innerHTML=`<p class="mute small">${esc(m.error)}</p>`;return}
 HLTB=m.hits||[];
 if(!HLTB.length){r.innerHTML='<p class="mute small">HowLongToBeat has no game by that name. Try the link and type it in yourself.</p>';return}
 r.innerHTML=`<p class="mute small">Which one is it? Times from HowLongToBeat: main story · main + extras · completionist.</p>${HLTB.map((h,i)=>`<div class="hltbh"><span><b>${esc(h.name)}</b>${h.year?` <span class="mute">${h.year}</span>`:''}<br><span class="mute small">${hTime(h.main)} · ${hTime(h.plus)} · ${hTime(h.all)}</span></span><button type="button" class="sm" data-hltbuse="${i}">Use</button></div>`).join('')}`;
}
function refreshProg(id){const g=byId(id),s=$('prog');if(!g||!s||$('det').dataset.id!==id)return;s.outerHTML=progSec(g)}
const stepId=()=>'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
function setSteps(g,steps,msg){change([[cp(g),{...g,steps}]],msg);refreshDet(g.id)}
$('det').addEventListener('click',async e=>{
 const g=byId($('det').dataset.id);if(!g)return;const q=s=>e.target.closest(s);
 if(q('[data-hltb]')){const b=q('[data-hltb]');b.disabled=true;b.textContent='Looking it up…';$('hltbRes').innerHTML='';host?.postMessage({type:'hltb',id:g.id,name:g.name});return}
 if(q('[data-hltbuse]')){const h=HLTB[+q('[data-hltbuse]').dataset.hltbuse];if(!h)return;
  const main=Math.round(h.main)||null,all=Math.round(h.all)||null;
  change([[cp(g),{...g,hours:main??g.hours,hoursAll:all??g.hoursAll,hltb:h.id}]],`${g.name}: about ${main?main+' hours to beat':'?'}${all?`, ${all} for 100%`:''} (HowLongToBeat).`);setTimeout(()=>refreshDet(g.id),0);return}
 if(q('[data-padd]')){const v=$('pNew').value.trim();if(!v){$('pNew').focus();return}setSteps(g,[...(g.steps||[]),{id:stepId(),text:v.slice(0,120),done:null}],`Added ${v.slice(0,60)}.`);$('pNew')?.focus()}
 else if(q('[data-pdel]')){const id=q('[data-pdel]').dataset.pdel,s=(g.steps||[]).find(x=>x.id===id);if(s)setSteps(g,g.steps.filter(x=>x.id!==id),`Removed ${s.text}.`)}
 else if(q('[data-pchap]')){
  const v=await ask(`Chapters in ${g.name}`,'<p>How many chapters (or acts, areas, discs) does it have? They\'re added as Chapter 1, Chapter 2 and so on. You can remove the ones you don\'t need, or add your own.</p><div class="plen"><label for="chapN">Chapters</label><input type="number" id="chapN" min="1" max="99" value="10"></div><p class="mute small" style="margin-top:8px"><label class="chk"><input type="checkbox" id="chapW"> Call them Act instead of Chapter</label></p>',[{v:'ok',t:'Add them'}]);
  const n=Math.min(99,Math.max(1,parseInt($('chapN')?.value)||0)),w=$('chapW')?.checked?'Act':'Chapter';
  if(v==='ok'&&n){const g2=byId(g.id);setSteps(g2,[...(g2.steps||[]),...Array.from({length:n},(_,i)=>({id:stepId()+i,text:`${w} ${i+1}`,done:null}))],`Added ${n} ${w.toLowerCase()}s.`)}}
});
$('det').addEventListener('change',e=>{
 const g=byId($('det').dataset.id);if(!g)return;
 const c=e.target.closest('[data-pstep]');
 if(c){const id=c.dataset.pstep,s=(g.steps||[]).find(x=>x.id===id);if(!s)return;setSteps(g,g.steps.map(x=>x.id===id?{...x,done:c.checked?Date.now():null}:x),c.checked?`Reached ${s.text}. It's in the diary.`:`${s.text} isn't done after all.`);return}
 if(e.target.id==='pHoursAll'){const v=Math.max(0,Math.min(9999,Math.round(+e.target.value||0)))||null;if(v!==(+g.hoursAll||null)){change([[cp(g),{...g,hoursAll:v,goalAll:v?g.goalAll:false}]],v?`${g.name}: about ${v} hours for 100%.`:'Completionist time cleared.');setTimeout(()=>refreshDet(g.id),0)}return}
 if(e.target.id==='pAll'){change([[cp(g),{...g,goalAll:e.target.checked}]],e.target.checked?`Going for 100% in ${g.name}.`:`Measuring ${g.name} by the main story again.`);setTimeout(()=>refreshDet(g.id),0);return}
 if(e.target.id==='pHours'){const v=Math.max(0,Math.min(999,Math.round(+e.target.value||0)))||null;if(v!==(+g.hours||null)){change([[cp(g),{...g,hours:v}]],v?`${g.name}: about ${v} hours to beat.`:'Length cleared.');setTimeout(()=>refreshDet(g.id),0)}}
});
$('det').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='pNew'){e.preventDefault();e.target.parentElement.querySelector('[data-padd]').click()}});
// The slot card's Done button: finishes the next milestone.
document.addEventListener('click',e=>{const b=e.target.closest('[data-pnext]');if(!b)return;const g=byId(b.dataset.pnext),p=g&&progOf(g);if(!p?.next)return;
 change([[cp(g),{...g,steps:g.steps.map(x=>x===p.next?{...x,done:Date.now()}:x)}]],`Reached ${p.next.text}. It's in the diary.`)});

/* ---------- your week: where the playtime went (Steam's running totals, booked per day by PlayLog.cs) ---------- */
let PLAY=null;
const dayKey=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
let WK={};// syncCats fills this in
// A game's colour in the week view: its slot type, or "other" when it isn't in your list or isn't sorted.
function appKinds(){const k=new Map();for(const g of games)if(g.steam&&SLOTS.includes(g.kind))k.set(g.steam,g.kind);return k}
function weekOf(off,K){
 const w={total:0,kinds:{},apps:{},days:[]};
 for(let i=6;i>=0;i--){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-i-off*7);const row=PLAY?.days?.[dayKey(d)]||{},dk={};
  for(const [a,m] of Object.entries(row)){const k=K.get(a)||'other';w.total+=m;w.kinds[k]=(w.kinds[k]||0)+m;w.apps[a]=(w.apps[a]||0)+m;dk[k]=(dk[k]||0)+m}
  w.days.push({d,k:dk,t:Object.values(dk).reduce((x,y)=>x+y,0)})}
 return w;
}
function renderWeek(){
 const el=$('week');
 if(!host||!PLAY||!loaded){el.innerHTML='<p class="mute">Your week fills in as you play: the Play next app reads your playtime from Steam each day.</p>';return}
 const K=appKinds(),young=Date.now()-PLAY.since<7*864e5;
 let w=weekOf(0,K),prev=young?null:weekOf(1,K),two=false;
 // The first week, Steam's own "last two weeks" numbers stand in until there's a week of days.
 if(young&&w.total<30){const t={total:0,kinds:{},apps:{},days:null};for(const s of meta.values())if(s.min2w>0){const k=K.get(s.appid)||'other';t.total+=s.min2w;t.kinds[k]=(t.kinds[k]||0)+s.min2w;t.apps[s.appid]=s.min2w}if(t.total){w=t;two=true}}
 $('weekSub').textContent=two?'Where your playtime went over the last two weeks, according to Steam.':'Where your playtime went over the last 7 days, read from Steam.';
 const order=[...SLOTS,'other'].filter(k=>w.kinds[k]);
 const nameOf=a=>byApp(a)?.name||meta.get(a)?.name||'A Steam game';
 const diff=prev&&prev.total?w.total-prev.total:null;
 const left=`<div><div class="wk-big"><b>${w.total?dur(w.total):'0 min'}</b><span>${two?'in the last two weeks':'played this week'}</span>${diff!=null&&Math.abs(diff)>=15?`<span class="cmp" title="Compared to the 7 days before">${diff>0?'+':'−'}${dur(Math.abs(diff))} vs last week</span>`:''}</div>
  ${w.total?`<div class="wk-bar" role="img" aria-label="${esc(order.map(k=>WK[k][0]+' '+dur(w.kinds[k])).join(', '))}">${order.map(k=>`<i style="flex:${w.kinds[k]};background:${WK[k][1]}"></i>`).join('')}</div>
  <div class="wk-leg">${order.map(k=>`<span><i style="background:${WK[k][1]}"></i>${WK[k][0]} <b>${dur(w.kinds[k])}</b></span>`).join('')}</div>`:''}
  <div class="wk-notes">${weekNotes(w,two).join('')}</div></div>`;
 let right='';
 if(w.days){const mx=Math.max(60,...w.days.map(d=>d.t));right+=`<h5>Day by day</h5><div class="wk-days">${w.days.map((d,i)=>`<div class="dc${i===6?' today':''}" title="${esc(d.d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short'}))}: ${d.t?dur(d.t):'nothing'}"><div class="col" style="height:${Math.max(3,Math.round(d.t*100/mx))}%">${order.filter(k=>d.k[k]).map(k=>`<i style="flex:${d.k[k]};background:${WK[k][1]}"></i>`).join('')}</div><small>${i===6?'Today':d.d.toLocaleDateString('en-GB',{weekday:'short'})}</small></div>`).join('')}</div>`}
 const top=Object.entries(w.apps).sort((a,b)=>b[1]-a[1]).slice(0,5);
 if(top.length)right+=`<h5>Most played</h5><div class="wk-top">${top.map(([a,m])=>{const g=byApp(a),k=K.get(a)||'other';return`<button type="button" ${g?`data-open="${g.id}"`:`data-store="${esc(a)}"`} title="${esc(nameOf(a))}">${art({steam:a},'header.jpg',meta.get(a)?.img,'')||'<span class="th0"></span>'}<span class="n"><i style="background:${WK[k][1]}"></i>${esc(nameOf(a))}</span><span class="t">${dur(m)}</span></button>`}).join('')}</div>`;
 el.innerHTML=`<div class="wk">${left}<div>${right}</div><p class="foot">${two?`Day-by-day tracking started on ${new Date(PLAY.since).toLocaleDateString('en-GB',{day:'numeric',month:'long'})}. From next week this shows your own 7 days. `:''}Only Steam games are counted. Steam updates a game's playtime when you close it.</p></div>`;
}
const byApp=a=>games.find(g=>g.steam===a);
// A few honest lines about the week. Not a score: just what happened, with your long-haul game in mind.
function weekNotes(w,two){
 const N=[],L=slot('long'),D=slot('social'),per=two?'the last two weeks':'this week';
 if(!w.total)return[`<p>No Steam playtime ${per}. Fresh start.</p>`];
 if(L){const m=L.steam?w.apps[L.steam]||0:null;
  if(m===null)N.push(`<p style="--nc:var(--long)">Your long-haul game is <b>${esc(L.name)}</b>. It isn't a Steam game, so its time isn't counted here.</p>`);
  else if(!m)N.push(`<p style="--nc:var(--long)"><b>${esc(L.name)}</b> didn't get any time ${per}${L.last?` (last played ${ago(L.last)})`:''}. Even 30 minutes keeps the story fresh.</p>`);
  else N.push(`<p style="--nc:var(--long)">${dur(m)} on <b>${esc(L.name)}</b>, your long-haul game${m*100/w.total>=30?'. A good share of your week.':'.'}</p>`)}
 const b=w.kinds.burst||0;if(w.total>=120&&b*100/w.total>=50)N.push(`<p style="--nc:var(--burst)">${Math.round(b*100/w.total)}% of your time went to quick-run games.</p>`);
 if(D&&D.steam&&w.apps[D.steam])N.push(`<p style="--nc:var(--social)">${dur(w.apps[D.steam])} together on <b>${esc(D.name)}</b>.</p>`);
 const o=w.kinds.other||0;if(o*100/w.total>=40)N.push(`<p style="--nc:var(--unsorted)">${Math.round(o*100/w.total)}% went to games that aren't in your list, or aren't sorted into a type.</p>`);
 return N;
}

/* ---------- diary: every note is a dated entry, shown with achievement unlocks as one timeline ---------- */
// g.log: [{t, text, mins?, kind?:'step'}], oldest first. g.note always holds the newest note, so older code keeps working.
// Saves from before the diary had one note: it becomes the first entry.
const logOf=g=>Array.isArray(g.log)?g.log:g.note?[{t:g.noteAt||g.last||g.added||Date.now(),text:g.note}]:[];
function setLog(g,log){log=log.slice().sort((a,b)=>a.t-b.t);const n=log.filter(e=>e.kind!=='step'),l=n[n.length-1];return{...g,log,note:l?l.text:'',noteAt:l?l.t:null}}
const lastEntry=g=>{const l=logOf(g);return l[l.length-1]||null};
const fmtDay=t=>{const d=new Date(t),n=new Date();if(days(t)===0)return'Today';if(days(t)===1)return'Yesterday';return d.toLocaleDateString('en-GB',d.getFullYear()===n.getFullYear()?{weekday:'short',day:'numeric',month:'short'}:{day:'numeric',month:'short',year:'numeric'})};
// Your diary entries and finished milestones, newest first. (Achievements have their own tab.)
function timeline(g){
 const items=logOf(g).map(e=>({t:e.t,type:e.kind==='step'?'step':'note',e}));
 for(const s of g.steps||[])if(s.done)items.push({t:s.done,type:'step',e:{t:s.done,text:s.text}});
 return items.sort((a,b)=>b.t-a.t);
}
function tlRow(it,tools){
 if(it.type==='ach'){const l=it.list,n=l.length;return`<div class="tl"><span class="td">${fmtDay(it.t)}</span><div class="tb"><span class="ti ach">${IC.trophy}</span><div class="tx"><b>${n===1?'Unlocked '+esc(l[0].name):`Unlocked ${n} achievements`}</b><span>${n===1?esc(l[0].desc||''):esc(l.slice(0,4).map(x=>x.name).join(', '))+(n>4?` and ${n-4} more`:'')}</span></div></div></div>`}
 const e=it.e,step=it.type==='step';
 if(tools&&diaryEdit===e.t)return`<div class="tl"><span class="td">${fmtDay(e.t)}</span><div class="tb ed"><textarea id="dEdit" rows="3" aria-label="Edit entry">${esc(e.text)}</textarea><div class="row"><button type="button" class="sm pri" data-dsave="${e.t}">Save</button><button type="button" class="sm ghost" data-dcancel="1">Cancel</button></div></div></div>`;
 return`<div class="tl"><span class="td">${fmtDay(e.t)}</span><div class="tb"><span class="ti${step?' step':''}">${step?IC.check:IC.note}</span><div class="tx">${step?`<b>Reached: ${esc(e.text)}</b>`:esc(e.text)}${e.mins?`<span>Played about ${dur(e.mins)}</span>`:''}</div>${tools&&!step?`<span class="tools"><button type="button" class="sm ghost icon" data-dedit="${e.t}" aria-label="Edit this entry" title="Edit">${IC.pen}</button><button type="button" class="sm ghost icon" data-ddel="${e.t}" aria-label="Delete this entry" title="Delete">${IC.x}</button></span>`:''}</div></div>`;
}
let diaryAll=false,diaryEdit=null;
// Redraws the diary in the open details window (after a change, or Undo) without moving the window's scroll.
function refreshDiary(id){const g=byId(id),s=$('diary');if(!g||!s||$('det').dataset.id!==id)return;s.outerHTML=diarySec(g);renderDiary(g);refreshTabs(id)}
function diarySec(g){const n=logOf(g).filter(e=>e.kind!=='step').length;return`<section class="achs diary" id="diary"><div class="ah"><b>${IC.note}Diary</b><span>${n?`${n} ${n===1?'entry':'entries'} · last ${ago(lastEntry(g).t)}`:'Nothing written yet'}</span></div>
 <div class="dnew"><textarea id="dNew" rows="2" placeholder="What happened, and what's next? One line is plenty." aria-label="New diary entry"></textarea><button type="button" class="sm pri" data-dadd="1">Add entry</button></div><div id="dTl"></div></section>`}
function renderDiary(g){
 const box=$('dTl');if(!box||$('det').dataset.id!==g.id)return;
 const T=timeline(g),show=diaryAll?T:T.slice(0,6);
 box.innerHTML=T.length?show.map(it=>tlRow(it,true)).join('')+(T.length>6?`<div class="row"><button type="button" class="sm" data-dall="1">${diaryAll?'Show less':`Show all ${T.length}`}</button></div>`:''):`<p class="mute hint">Write a line when you stop playing: what just happened and what you're doing next. When you come back after a break, this is your recap. Milestones you tick off under Progress show up here too.</p>`;
 if(diaryEdit){const t=$('dEdit');if(t){t.focus();t.setSelectionRange(t.value.length,t.value.length)}}
}
$('det').addEventListener('click',e=>{
 const g=byId($('det').dataset.id);if(!g)return;
 const q=s=>e.target.closest(s);
 if(q('[data-dadd]')){const v=$('dNew').value.trim();if(!v){$('dNew').focus();return}change([[cp(g),setLog(g,[...logOf(g),{t:Date.now(),text:v}])]],'Added to the diary.');refreshDiary(g.id)}
 else if(q('[data-dall]')){diaryAll=!diaryAll;renderDiary(g)}
 else if(q('[data-dedit]')){diaryEdit=+q('[data-dedit]').dataset.dedit;renderDiary(g)}
 else if(q('[data-dcancel]')){diaryEdit=null;renderDiary(g)}
 else if(q('[data-dsave]')){const t=+q('[data-dsave]').dataset.dsave,v=$('dEdit').value.trim();diaryEdit=null;
  const log=v?logOf(g).map(x=>x.t===t?{...x,text:v}:x):logOf(g).filter(x=>x.t!==t);change([[cp(g),setLog(g,log)]],v?'Entry updated.':'Entry deleted.');refreshDiary(g.id)}
 else if(q('[data-ddel]')){const t=+q('[data-ddel]').dataset.ddel;change([[cp(g),setLog(g,logOf(g).filter(x=>x.t!==t))]],'Entry deleted.');refreshDiary(g.id)}
});
$('det').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){if(e.target.id==='dNew')e.target.parentElement.querySelector('[data-dadd]').click();else if(e.target.id==='dEdit')e.target.closest('.tl').querySelector('[data-dsave]').click()}});
// The slot card's box writes a new diary entry. While you keep typing (same visit to the box) it updates that entry.
const noteDraft={};
function slotNote(id,v){
 const g=byId(id);if(!g)return;v=v.trim();let log=logOf(g).slice();const t=noteDraft[id];
 if(t)log=v?log.map(x=>x.t===t?{...x,text:v}:x):log.filter(x=>x.t!==t);
 else if(v){noteDraft[id]=Date.now();log.push({t:noteDraft[id],text:v})}
 else return;
 if(!v)delete noteDraft[id];
 put(setLog(g,log));persist();
}
// "Previously on…": the last few things that happened, when you haven't played in a while.
function prevOn(g){
 const T=timeline(g),gap=Date.now()-(g.last||lastEntry(g)?.t||0);
 if(T.length>=2&&gap>4*864e5)return`<div class="note prev"><b>Previously on ${esc(g.name)}</b><span class="mute"> · last played ${ago(g.last)}</span><ol>${T.slice(0,3).map(it=>`<li><span>${fmtDay(it.t)}</span>${it.type==='ach'?`${IC.trophy}${it.list.length===1?'Unlocked '+esc(it.list[0].name):`Unlocked ${it.list.length} achievements`}`:it.type==='step'?`${IC.check}Reached: ${esc(it.e.text)}`:esc(it.e.text)}</li>`).join('')}</ol><button type="button" class="linkb" data-diary="${g.id}">Read the whole diary</button></div>`;
 const n=lastEntry(g);
 return n&&n.kind!=='step'?`<p class="note"><b>Where you left off${n.t<Date.now()-864e5?` (${ago(n.t)})`:''}:</b> ${esc(n.text)}</p>`:g.note?`<p class="note"><b>Where you left off:</b> ${esc(g.note)}</p>`:g.kind==='long'?'<p class="note mute">No diary entry yet. When you stop playing, write one line about what to do next.</p>':'';
}

/* ---------- welcome back: ask for a diary entry after a session ---------- */
function welcome(g,mins){
 const d=$('welcome');if(d.open||$('dlg').open)return;
 $('wTitle').textContent=`Welcome back from ${g.name}`;
 $('wSub').textContent=`Steam says you played about ${dur(mins)} this session.`;
 const n=lastEntry(g);$('wLast').innerHTML=n?`<span>Last entry · ${fmtDay(n.t)}</span>${n.kind==='step'?'Reached: ':''}${esc(n.text)}`:'';$('wLast').hidden=!n;
 $('wNote').value='';d.dataset.id=g.id;d.dataset.mins=mins;d.showModal();$('wNote').focus();
}
$('wSave').onclick=()=>{const d=$('welcome'),g=byId(d.dataset.id);d.close();if(!g)return;const v=$('wNote').value.trim();if(!v)return;
 change([[cp(g),setLog(g,[...logOf(g),{t:Date.now(),text:v,mins:+d.dataset.mins||undefined}])]],'Saved to the diary. Future you says thanks.')};
$('wNote').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))$('wSave').click()});
$('wSkip').onclick=()=>$('welcome').close();

/* ---------- themes ---------- */
const SKINS=[
 {id:'night',n:'Night',bg:'radial-gradient(circle at 80% 0%,#3b4b99,transparent 60%),#0e1016'},
 {id:'glass',n:'Glass',bg:'radial-gradient(circle at 15% 20%,#5d7fe0,transparent 55%),radial-gradient(circle at 85% 40%,#d0558f,transparent 55%),#090b14'},
 {id:'aero',n:'Aero',bg:'radial-gradient(circle at 25% 30%,rgba(255,255,255,.8) 0 8%,transparent 9%),linear-gradient(180deg,#2aa6ef,#bfeaff 65%,#52b53a 66%,#329a2c)'},
 {id:'y2k',n:'Y2K Desktop',bg:'linear-gradient(180deg,#0a5fd8 0 16%,#6aa4ec 16%,#a9cdf5 60%,#6fc13a 61%,#347d1c)'},
 {id:'phantom',n:'Phantom',bg:'linear-gradient(112deg,#d7141f 55%,#0b0b0b 55%,#0b0b0b 75%,#fff 75%)'},
 {id:'arcade',n:'Arcade',bg:'linear-gradient(135deg,#2337c6 60%,#ff5a4e 60%)'},
 {id:'kawaii',n:'Kawaii',bg:'radial-gradient(circle at 78% 28%,#fff 0 5%,transparent 6%),radial-gradient(circle at 22% 70%,#ffe08a 0 4%,transparent 5%),linear-gradient(135deg,#ffb3d4 0 45%,#c9b6ff 45% 70%,#7fe0d6 70%)'}];
const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
const hex=([r,g,b])=>'#'+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
function rgb2hsl([r,g,b]){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let h=0,s=0;const l=(mx+mn)/2;if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}return[h,s,l]}
function hsl2rgb([h,s,l]){const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return[f(0)*255,f(8)*255,f(4)*255]}
const hueGap=(a,b)=>{const d=Math.abs(a-b)%360;return d>180?360-d:d};
// Find the image's main colours: shrink it, group similar pixels, then pick a base tone and three distinct accents.
function palette(img){
 const c=document.createElement('canvas');c.width=c.height=72;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,72,72);
 const px=x.getImageData(0,0,72,72).data,b=new Map();
 for(let i=0;i<px.length;i+=4){const k=(px[i]>>4)<<8|(px[i+1]>>4)<<4|(px[i+2]>>4);const e=b.get(k)||{n:0,r:0,g:0,b:0};e.n++;e.r+=px[i];e.g+=px[i+1];e.b+=px[i+2];b.set(k,e)}
 const cols=[...b.values()].map(e=>{const rgb=[e.r/e.n,e.g/e.n,e.b/e.n];return{rgb,n:e.n,hsl:rgb2hsl(rgb)}}).sort((a,c)=>c.n-a.n);
 const base=cols[0].hsl;
 const vivid=cols.filter(c=>c.hsl[1]>.3&&c.hsl[2]>.25&&c.hsl[2]<.8).sort((a,c)=>c.n*c.hsl[1]-a.n*a.hsl[1]);
 const acc=[];
 for(const c of vivid){if(acc.every(a=>hueGap(a[0],c.hsl[0])>35))acc.push(c.hsl);if(acc.length===3)break}
 const seed=acc[0]||[base[0],.6,.55];
 // Few distinct colours in the image: use its lightest common tone, then a neighbouring shade of the main colour.
 if(acc.length<2){const lt=cols.find(c=>c.hsl[2]>.72&&c.n>4);acc.push(lt?lt.hsl:[seed[0],.12,.9])}
 if(acc.length<3)acc.push([(seed[0]+40)%360,.75,.55]);
 const fix=([h,s,l])=>l>.72?hsl2rgb([h,Math.min(s,.3),Math.min(l,.94)]):hsl2rgb([h,Math.min(.85,Math.max(s,.5)),Math.min(.62,Math.max(l,.45))]);
 const ink=c=>lum(c)>.4?'#101018':'#ffffff';
 const [a1,a2,a3]=acc.map(fix),bh=base[0],bs=Math.min(base[1],.4);
 return{bg:hex(hsl2rgb([bh,bs,.07])),card:hex(hsl2rgb([bh,bs,.12])),line:hex(hsl2rgb([bh,bs,.22])),mute:hex(hsl2rgb([bh,.15,.72])),hero:hex(hsl2rgb([bh,bs,.14])),
  acc:hex(a1),accInk:ink(a1),long:hex(a1),longInk:ink(a1),burst:hex(a2),burstInk:ink(a2),social:hex(a3),socialInk:ink(a3),sw:[hex(a1),hex(a2),hex(a3),hex(hsl2rgb([bh,bs,.12]))]};
}
const VARS=['bg','mute','acc','accInk','long','longInk','burst','burstInk','social','socialInk'];
function applySkin(){
 const r=document.documentElement,bg=settings.skin==='custom'&&settings.bgs.find(b=>b.id===settings.bg);
 for(const v of [...VARS,'line','heroImg','ink'])r.style.removeProperty('--'+v);
 if(bg){r.dataset.skin='custom';for(const v of VARS)if(bg.pal?.[v])r.style.setProperty('--'+v,bg.pal[v]);r.style.setProperty('--line','rgba(255,255,255,.12)');r.style.setProperty('--ink','#f4f4f8');r.style.setProperty('--heroImg',`url("https://bg.test/${bg.id}.jpg?v=${bg.v||1}")`)}
 else r.dataset.skin=SKINS.some(s=>s.id===settings.skin)?settings.skin:'night';
 ransom();
}
// Phantom skin: cut-out ransom-note lettering on section headings
function ransom(){
 const on=document.documentElement.dataset.skin==='phantom';
 for(const h of document.querySelectorAll('[data-rn]')){
  if(!h.dataset.txt)h.dataset.txt=h.textContent;
  if(!on){if(h.textContent!==h.dataset.txt||h.children.length)h.textContent=h.dataset.txt;continue}
  if(h.children.length)continue;
  const st=[['#fff','#0b0b0b'],['#0b0b0b','#fff'],['#e0141f','#fff'],['#fff','#e0141f']];
  h.innerHTML=[...h.dataset.txt].map((ch,i)=>{if(ch===' ')return' ';const [bg,fg]=st[(i*7+ch.charCodeAt(0))%st.length],rot=((i*37)%11)-5,sz=90+((i*53)%25);return`<span class="rn" style="background:${bg};color:${fg};transform:rotate(${rot}deg);font-size:${sz}%">${esc(ch)}</span>`}).join('');
 }
}
function renderThemes(){
 const cur=settings.skin==='custom'?'bg:'+settings.bg:document.documentElement.dataset.skin;
 $('tOpts').innerHTML=SKINS.map(s=>`<button type="button" class="topt" data-skin="${s.id}" aria-pressed="${cur===s.id}" style="background:${s.bg}"><span>${s.n}</span></button>`).join('')+
 settings.bgs.map(b=>`<div style="position:relative"><button type="button" class="topt" data-bg="${esc(b.id)}" aria-pressed="${cur==='bg:'+b.id}" style="background-image:url('https://bg.test/${esc(b.id)}.jpg?v=${b.v||1}')"><span>${esc(b.name||'My background')}<span class="sw">${(b.pal?.sw||[]).map(c=>`<i style="background:${esc(c)}"></i>`).join('')}</span></span></button><button type="button" class="del" data-delbg="${esc(b.id)}" aria-label="Delete this background">${IC.x}</button></div>`).join('');
}
/* ---------- guide & FAQ (Settings > Guide & FAQ) ---------- */
const GI={
 pick:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4 1.8 4.2L18 12l-4.2 1.8L12 18l-1.8-4.2L6 12l4.2-1.8z',
 slots:'M3 5h5v14H3zm6.5 0h5v14h-5zM16 5h5v14h-5z',
 note:'M5 3h10l4 4v14H5zm2 6v2h10V9zm0 4v2h10v-2zm0 4v2h6v-2z',
 steam:'M12 4a8 8 0 0 1 7.4 5H17v2h6V5h-2v2.3A10 10 0 0 0 2 12h2a8 8 0 0 1 8-8zm8 8a8 8 0 0 1-15.4 3H7v-2H1v6h2v-2.3A10 10 0 0 0 22 12z',
 star:'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z',
 lib:'M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z',
 dice:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2.5 3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm9 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
 info:'M11 10h2v7h-2zm0-3h2v2h-2zm1-5a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
 check:'M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6L20.1 8.4 18.7 7z',
 play:'M8 5v14l11-7z',
 paint:'M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-1.1-1-1.5-1-2.6 0-1.1.9-2 2-2h2.4A4.6 4.6 0 0 0 21 9.8C21 6 17 3 12 3zM7 12a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z',
 lock:'M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zm2 0h6V7a3 3 0 0 0-6 0z'};
const FEATS=[
 ['pick','The pick at the top','Say whether it\'s just you or the two of you. Solo, add your time and energy and it picks one of your games and says why, with your last note and a Play button.'],
 ['slots','Four slots','Long-haul for a story game, Variety for something in between, Burst for quick runs, and Duo for a couch co-op game you two play together. A new game only gets in when one leaves.'],
 ['slots','Your own categories','Add up to four of your own next to the built-in slots, like Horror or Cozy: a name, a colour, the Steam tags it looks for, and when it should be picked. Click Categories under Now playing.'],
 ['play','Put a game in a slot','Put in a slot asks which slot a game goes in, with the one that fits it best already chosen. Or drag a game from the library onto a slot, or onto the bar that pops up at the bottom. Right-click any game for Play, Put in a slot, Details, Mark finished, Drop and more.'],
 ['check','Mark games finished','Beat a game before you used Play next? Mark it finished from its details, the list view or Sort backlog (key 4), or drag it onto Finished. You can say when you finished it.'],
 ['dice','Fill an open slot','Click an open slot for its 5 best picks right now (what fits your time and energy first, then the best rated), a shortcut to sort that pile of your backlog, and Browse all. It also has its own Spin, which only picks from that slot\'s games. Duo also spins between every couch co-op game you own.'],
 ['info','Couch co-op','Games with split or shared-screen co-op get a Co-op tag, and the Couch co-op filter shows all of them, whatever slot they\'re in.'],
 ['note','Diary','Every game has a diary. Write a line when you stop (on the slot card, in its details, or when the app asks), and it\'s saved with the date. Your achievement unlocks and milestones land in the same timeline, so coming back after a break starts with a recap.'],
 ['steam','Welcome back and Previously on','Played a slot game for 5+ minutes? When you come back to the app it asks what happened. Haven\'t played it in a few days? the pick at the top shows the last few diary entries first.'],
 ['check','Progress','Set how many hours a game takes, or split it into milestones (chapters, areas, bosses). The slot card shows a progress bar and what\'s next, with a Done button.'],
 ['lib','Analysis','Your week, in Analysis in the menu: where your playtime went over the last 7 days, split by slot type, day by day, with your most played games. It also tells you if your long-haul game got no time.'],
 ['dice','Sort backlog','Goes through games you haven\'t really played, one at a time and one pile at a time (Long-haul first, then the next): Want to play, Someday or Not for me. Someday games stay out of Spin, Fits now and the counts. See progress shows how much is sorted and what\'s left, and lets you start over.'],
 ['play','Controller','Use a gamepad on the couch: the d-pad or stick moves between buttons, A presses, B goes back, LB and RB jump between sections, Y spins.'],
 ['steam','Steam import','Reads your games, playtime, last played date and collections from Steam on this PC, and sorts them into slots by their Steam tags.'],
 ['steam','Always up to date','Rescans Steam when the app opens and whenever you switch back to it, so playtime and new games show up on their own.'],
 ['star','Ratings','Steam review scores and Metacritic, summed up as Masterpiece, Acclaimed, Well liked or Divisive.'],
 ['lib','Library','Grid or list, filters per slot type, search by name or tag, and sorting by recent, best rated, hidden gems (unplayed, best rated), most played or name. Your mouse\'s back and forward buttons (or Alt+Left and Alt+Right) step through the places and windows you opened.'],
 ['dice','Fits now','Your time, energy and who\'s playing also rank your whole library. Under the pick you get a row of the best fits to scroll through, and the Fits now button in the library shows every game that fits, best first, with a few words on why. Spin then picks among those.'],
 ['dice','Spin','Can\'t decide? Spin rolls a reel of covers from what the library is showing right now, filters included, and slows down on its pick. It ticks while it rolls; the speaker button turns the sound off.'],
 ['info','Game details','Click any game: description, tags, release year, playtime, its slot type, and a link to its Steam store page.'],
 ['play','Play and install','Play starts the game through Steam. Not installed? The button turns into Install. In the library, the All / Installed / Not installed toggle shows only what is ready to play or what still needs a download.'],
 ['play','Non-Steam games','Emulators and other launchers too: add them from your desktop shortcuts in Add games, or pick any program or shortcut by hand. Play starts them, and you can give them a cover by pasting a picture into their details.'],
 ['check','Finish, shelve, drop','Every change can be undone from the message at the bottom. Finished games go under Finished and are counted in the top bar; dropped ones, and games you called Not for me in Sort backlog, go under Dropped.'],
 ['paint','Themes','Night, Glass, Aero, Y2K Desktop, Phantom, Arcade and Kawaii, or your own background with colours taken from the image.'],
 ['info','Info for non-Steam games','Emulated and other non-Steam games get a description, cover, genres and Metacritic score on their own, from the Steam store if the game is sold there, otherwise from Wikipedia. Wrong game? Open it and change the match.'],
 ['lib','Tag filters','Type part of a tag in the library search, like "rogue" or "co-op", and pick it from the list: it becomes a chip. Add more chips to narrow it down (games need every tag). Tags in a game\'s details work too. Backspace or the × removes one.'],
 ['star','Achievements','Your Steam achievement progress, read from Steam on this PC: how many you have, the easiest ones left, and what you unlocked lately. Star one to go for it and it shows on the slot card until you get it. Sort the library by Achievements done to see your completions.'],
 ['steam','Updates','When a new version is out, a window pops up to say so. One click downloads it from GitHub, checks it, and restarts the app. Your games and settings stay. Settings > About has the switch and a Check now button.'],
 ['lock','Backups','A copy of your list is kept once a day (the last 20). Settings > Your data restores one, or exports everything to a file for a new PC.'],
 ['lock','Stays on your PC','Your list lives on this computer. Only Steam app numbers are sent to Steam\'s store, and the names of your non-Steam games to Steam\'s store search and Wikipedia, to look up names, art and reviews. The update check only asks GitHub for the latest version number.']];
const FAQ=[
 ['How does energy change the pick?','Wiped out never picks your long-haul game: you get a quick run or something light, and in the library relaxing games rank higher while demanding ones (Souls-likes, strategy, bullet hells) rank lower. Okay mostly lets your time decide. Locked in puts your story game first when you have an hour or more, and ranks demanding and story-heavy games higher.'],
 ['Where does the time to beat come from?','Under Progress in a game\'s details. "Fetch from HowLongToBeat" asks their site for that one game (only its name is sent) and lets you pick the right match; its main story and completionist times go into the fields. You can also type them yourself. HowLongToBeat has no official way for apps to do this, so the fetch uses the same search as their website and may stop working if they change it. The link to their site always works.'],
 ['Are Steam Family games included?','Shared games you\'ve installed or played on this PC are found by the scan, because Steam keeps those in its files here. To add everything someone in your family owns, use "From your Steam Family" under Add games: paste their profile link and a Steam Web API key. Their game details have to be public. Play next never uses your Steam sign-in, so it can\'t read Steam\'s own family list.'],
 ['Can I remove Duo or another built-in category?','Yes. Open Categories under Now playing: every category has Edit (name, description, colour) and Remove. A removed category\'s games go where their tags point instead, and you can bring it back any time. Without Duo, "The two of us" goes away too, unless one of your own categories is for two.'],
 ['How do I see what a new user sees?','Settings, Your data, "Open a trial window". It opens a second, empty Play next with the first-run screens. Your own list isn\'t touched, and the trial is wiped the next time you open one.'],
 ['How do my own categories get picked?','Each one has times and energy levels you choose. When yours match what you picked at the top, its game can be the pick. If you narrowed it down (say, only Wiped out), it wins over the built-in slots at those times. Keep the list short: the point is fewer choices.'],
 ['Why only four games at once?','Having too many "current" games is what makes picking hard. One per mood means there is always a right answer: the story game when you have time, the in-between game for a normal evening, the burst game when you\'re tired, and the Duo game when you\'re playing together.'],
 ['What counts as couch co-op?','Steam lists which games support split or shared-screen co-op. Those get the Co-op tag. Games with only local versus are mentioned in their details but not tagged. Games outside Steam (for example ones you play in an emulator) can be added by hand under Duo.'],
 ['What is the difference between Finish, Shelve and Drop?','Finish: you beat it or got what you wanted out of it. Shelve: you want to come back later, so it goes back to the library with your note kept and sits at the top. Drop: you\'re done with it, no guilt. Finished games are under Finished and dropped ones under Dropped; Back to library undoes either.'],
 ['What does Unsorted mean?','Its Steam tags didn\'t clearly say story, roguelike or multiplayer. Pick a slot type in list view or in the game\'s details. Unsorted games are left out of Spin unless you are on the Unsorted filter.'],
 ['A game is missing from my library.','Open Add games and press Scan again, then add the group it\'s in (for example Everything found or one of your collections). Tools, soundtracks and demos are left out on purpose. Non-Steam games can be added by hand.'],
 ['Why does a game say "Not sure you own it"?','Steam\'s playtime history on your PC also lists free weekends and refunds, and nothing on your PC says which games you actually own. Once you do the one-time full-library import (Add games), Play next checks against it: a game that isn\'t in it, isn\'t installed and isn\'t shared by family gets this note and is never suggested. Without the import, every game counts as yours. Own it after all? Open it and click I own it.'],
 ['Can it find my Epic Games?','Yes, the ones installed with the Epic Games Launcher: Add games, Find Epic games and shortcuts. Play then starts them through the Epic launcher. Epic games you own but haven\'t installed can\'t be found, because that list needs your Epic sign-in, and Play next never uses sign-ins.'],
 ['Why does a game have no rating?','Ratings load in the background after a scan, and critic scores are checked one game at a time, so a big library takes a while. Small or very new games may have too few reviews for a badge.'],
 ['How are the rating badges decided?','Masterpiece: 95%+ positive with 5,000+ reviews, or Metacritic 90+. Acclaimed: 90%+ with 1,000+, or Metacritic 85+. Well liked: 80%+ with 200+. Divisive: under 60% with 200+.'],
 ['Does it change anything in Steam?','No. It only reads Steam\'s files. Play and Install just ask Steam to do it, the same as clicking a steam:// link.'],
 ['Can it read my library from my Steam profile instead?','Steam only shows profile game lists to signed-in visitors, so the app reads Steam\'s files on this PC instead. That also works offline and includes your collections.'],
 ['Where is my data and is it backed up?','In %LOCALAPPDATA%\\PlayNext: games.json is your list (with your diaries and milestones), settings.json your theme and choices, playlog.json your daily playtime, and backgrounds holds uploaded images. The backups folder has a copy of your list from each of the last 20 days you used the app. Settings > Your data restores one, or exports everything to one file.'],
 ['How does Your week know my playtime per day?','Steam only keeps a total per game. Each time Play next reads Steam, it compares those totals with the last time and adds the difference to the day the game was last played. So it starts counting the day you install this version, and if you don\'t open the app for a while, several days of play can land on the last day you played. Until it has a week of its own, it shows Steam\'s own two-week numbers.'],
 ['Where do the achievements come from? Some games show none.','From Steam\'s own files on this PC, so they need no sign-in or key. Steam keeps them for games you played on this computer. A game you only played elsewhere shows achievements after you start it here once. How many players have each one comes from Steam\'s public stats (only the game\'s number is sent).'],
 ['How does a custom background pick its colours?','It shrinks the image, groups similar colours, and uses the most common one as the base and up to three vivid, clearly different colours as accents. Text colour is chosen for contrast automatically.']];
function renderGuide(){
 const g=$('tabGuide');if(g.dataset.done)return;g.dataset.done='1';
 g.innerHTML=`<div class="g-hero"><h4>Play next picks what to play, whenever you sit down</h4><p>A short list instead of a huge backlog: four games you're actually playing, and one clear answer when you sit down.</p>
 <button type="button" class="sm" data-first="tour" style="margin:0 0 12px">Show the walkthrough</button>
 <div class="steps"><div><b>1. Fill your slots</b>Story, in-between, quick runs, and one for the two of you.</div><div><b>2. Say who, time and energy</b>At the top, every time you sit down.</div><div><b>3. Play, then write a line</b>It goes in the game's diary, so next time starts with a recap.</div></div></div>
 <h4 class="gh">What it can do</h4><div class="feats">${FEATS.map(([i,t,d])=>`<div class="feat"><span class="ic"><svg class="i" viewBox="0 0 24 24"><path d="${GI[i]}"/></svg></span><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div>
 <h4 class="gh">Questions</h4><div class="faq">${FAQ.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
}
function setTab(t){t=t||'look';for(const b of $('sTabs').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.tab===t));$('tabLook').hidden=t!=='look';$('tabGuide').hidden=t!=='guide';$('tabAbout').hidden=t!=='about';$('tabData').hidden=t!=='data';if(t==='guide')renderGuide();if(t==='about')renderAbout();if(t==='data'){$('dataMsg').textContent='';host?.postMessage({type:'dataInfo'})}}

/* ---------- updates (Settings > About, and the update pop-up) ---------- */
// Only the downloadable app updates itself (APP.canUpdate). The check asks GitHub for the
// latest version number, at most every 3 hours, and only if "Check for updates" is on.
let APP={version:'',canUpdate:false},UPD=null;
function renderAbout(){
 $('abVer').textContent=APP.version||'';
 // Which copy this is: a developer build (installed from the source folder) or a downloaded release, and when it was built.
 $('abBuild').textContent=APP.version?`${APP.dev?'Developer build':'Release'}${APP.built?', built '+new Date(APP.built).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):''}`:'';
 $('abUpd').hidden=!APP.canUpdate;$('abDev').hidden=!host||APP.canUpdate;
 $('abAuto').checked=settings.updAuto!==false;
}
// "Later" hides the update card for a day, then it asks again.
const snoozed=v=>settings.updLater?.v===v&&Date.now()<settings.updLater.until;
function autoCheck(){
 if(!host||!APP.canUpdate||settings.updAuto===false)return;
 if(Date.now()-(settings.updAt||0)<3*3600e3){if(settings.updNew&&!snoozed(settings.updNew.v)&&newer(settings.updNew.v))showUpd(settings.updNew);return}
 host.postMessage({type:'updCheck',auto:true});
}
// Compares "1.10" and "1.9" as versions, not text.
function newer(v){const a=String(v).split('.').map(Number),b=String(APP.version).split('.').map(Number);for(let i=0;i<3;i++){const d=(a[i]||0)-(b[i]||0);if(d)return d>0}return false}
function onUpd(m){
 if(m.ok){settings.updAt=Date.now();settings.updNew=m.newer?{v:m.version,page:m.page,can:m.canApply}:null;saveSettings()}
 if(!m.auto)$('abMsg').textContent=!m.ok?m.error:m.newer?`Play next ${m.version} is available.`:`You have the latest version (${APP.version}).`;
 if(m.ok&&m.newer&&(!m.auto||!snoozed(m.version)))showUpd({v:m.version,page:m.page,can:m.canApply});
}
function showUpd(u){
 UPD=u;const c=$('upd');
 $('uTitle').textContent=`Play next ${u.v} is out`;
 $('uSub').textContent=u.can?`You have ${APP.version}. Updating takes a minute, and your games and settings stay.`:'Download it from GitHub to update.';
 $('uNotes').href=u.page||'https://github.com/Zedjukez/play-next/releases/latest';
 $('uGo').textContent=u.can?'Update':'Open GitHub';$('uGo').disabled=false;$('uLater').hidden=false;
 c.querySelector('.ubar').hidden=true;if(!c.open)c.showModal();$('uGo').focus();
}
$('uLater').onclick=()=>{if(UPD){settings.updLater={v:UPD.v,until:Date.now()+20*3600e3};saveSettings()}$('upd').close()};
$('uGo').onclick=()=>{
 if(!UPD)return;
 if(!UPD.can){window.open(UPD.page||'https://github.com/Zedjukez/play-next/releases/latest');return}
 $('uGo').disabled=true;$('uGo').textContent='Downloading…';$('uLater').hidden=true;
 $('upd').querySelector('.ubar').hidden=false;$('uBar').style.width='0';
 $('uSub').textContent='Downloading the new version from GitHub…';
 host.postMessage({type:'updApply'});
};
$('upd').addEventListener('cancel',e=>{if($('uLater').hidden)e.preventDefault();else if(UPD){settings.updLater={v:UPD.v,until:Date.now()+20*3600e3};saveSettings()}});
function onUpdProg(p){$('uBar').style.width=p+'%';$('uGo').textContent=p+'%'}
function onUpdDone(){$('uBar').style.width='100%';$('uGo').textContent='Restarting…';$('uSub').textContent='Checked and installed. Play next restarts in a moment.'}
function onUpdErr(m){
 $('uSub').textContent=m.message+(m.page?' You can also download it from GitHub.':'');
 $('uGo').disabled=false;$('uGo').textContent='Try again';$('uLater').hidden=false;$('upd').querySelector('.ubar').hidden=true;
 if(m.page)UPD.page=m.page;
}
$('abAuto').onchange=e=>{settings.updAuto=e.target.checked;saveSettings();if(e.target.checked)autoCheck()};
$('abCheck').onclick=()=>{$('abMsg').textContent='Checking…';host?.postMessage({type:'updCheck'})};
$('sTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setTab(b.dataset.tab)});
$('themeBtn').onclick=()=>{remember();renderThemes();setTab('look');$('themes').showModal()};
$('guideBtn').onclick=()=>{remember();renderThemes();setTab('guide');$('themes').showModal()};

/* ---------- your data (Settings > Your data): backups, export, import ---------- */
let IMP=null;
function onDataInfo(m){
 const B=m.backups||[];
 $('bkSel').innerHTML=B.length?B.map(b=>`<option value="${esc(b.file)}">${esc(b.label)}${b.count>=0?` · ${b.count} games`:''}</option>`).join(''):'<option value="">No backups yet</option>';
 $('bkSel').disabled=$('bkRestore').disabled=!B.length;
 $('bkDir').innerHTML=m.dir?`Kept in <code>${esc(m.dir)}</code>`:'';
}
$('bkRestore').onclick=()=>{const f=$('bkSel').value;if(f)host?.postMessage({type:'restore',file:f})};
$('exBtn').onclick=()=>{clearTimeout(saveT);host?.postMessage({type:'save',games});host?.postMessage({type:'export'})};
$('imBtn').onclick=()=>host?.postMessage({type:'import'});
/* An imported file may come from another PC or from someone else, so everything in it is checked
   and cleaned before it's used: ids, numbers and lists get the shape the app makes itself, and only
   the settings that belong to your list come along (never update state or anything machine-specific). */
const okId=v=>typeof v==='string'&&/^[a-z0-9]{1,40}$/i.test(v);
const fin=v=>v!==null&&v!==''&&Number.isFinite(+v)?+v:null;
const strs=(v,n,max)=>Array.isArray(v)?v.filter(x=>typeof x==='string').map(x=>x.slice(0,max)).slice(0,n):[];
function cleanGame(g){
 if(!g||typeof g!=='object'||Array.isArray(g)||!okId(g.id))return null;
 const o={...g,name:String(g.name??'').slice(0,200).trim()||'Untitled game'};
 for(const k of ['minutes','last','added','ended','hours','hoursAll','noteAt'])if(k in o)o[k]=fin(o[k]);
 o.kind=typeof g.kind==='string'&&/^[a-z0-9]{1,24}$/i.test(g.kind)?g.kind:'unsorted';
 if(!['backlog','slot','done','dropped'].includes(o.status))o.status='backlog';
 if(o.steam!=null){if(/^\d{1,10}$/.test(String(o.steam)))o.steam=String(o.steam);else delete o.steam}
 o.tags=strs(g.tags,30,40);
 if('steps' in g)o.steps=Array.isArray(g.steps)?g.steps.filter(x=>x&&okId(x.id)).map(x=>({id:x.id,text:String(x.text??'').slice(0,120),done:fin(x.done)||null})):[];
 if('log' in g)o.log=Array.isArray(g.log)?g.log.filter(e=>e&&fin(e.t)).map(e=>({...e,t:fin(e.t),text:String(e.text??'').slice(0,2000),mins:fin(e.mins)||undefined})):[];
 if('goals' in g)o.goals=strs(g.goals,500,100).filter(x=>/^[\w.-]+$/.test(x));
 if(g.info&&typeof g.info==='object'&&!Array.isArray(g.info)){const i={...g.info};for(const k of ['pct','count','mc','year','couch','at'])if(k in i)i[k]=fin(i[k])||0;i.tags=strs(i.tags,30,40);o.info=i}else delete o.info;
 for(const k of ['launch','cover','img','hero','desc','note','hltb','fam','tri'])if(k in o&&typeof o[k]!=='string')delete o[k];
 return o;
}
// Your own categories, renames and removed built-ins, kept to the shape the app writes. Also run at every start.
function cleanCats(S){
 const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
 S.cats=(Array.isArray(S.cats)?S.cats:[]).filter(c=>c&&typeof c.id==='string'&&/^c[0-9a-z]{1,20}$/.test(c.id)).slice(0,CAT_MAX).map(c=>({id:c.id,n:String(c.n??'').slice(0,24)||'Category',d:String(c.d??'').slice(0,90),c:hex(c.c)?c.c:CAT_COLORS[0],tags:strs(c.tags,12,40),times:strs(c.times,4,4).filter(t=>TIMES.some(x=>x[0]===t)),energy:strs(c.energy,3,4).filter(e=>ENERGY.some(x=>x[0]===e)),duo:c.duo===true}));
 const ren={};if(S.ren&&typeof S.ren==='object')for(const k of BASE_ALL){const r=S.ren[k];if(r&&typeof r==='object')ren[k]={n:String(r.n??'').slice(0,24),d:String(r.d??'').slice(0,90),c:hex(r.c)?r.c:''}}S.ren=ren;
 S.hide=strs(S.hide,4,10).filter(k=>BASE_ALL.includes(k));
 return S;
}
const SET_KEYS=['skin','view','sort','ctx','cats','ren','hide','sound','nav','src','inst'];
function cleanSettings(S){
 if(!S||typeof S!=='object'||Array.isArray(S))return null;
 const o={};for(const k of SET_KEYS)if(k in S)o[k]=S[k];
 for(const k of ['skin','view','sort','src','inst'])if(k in o&&!(typeof o[k]==='string'&&/^[a-z]{1,16}$/i.test(o[k])))delete o[k];
 for(const k of ['sound','nav'])if(k in o&&typeof o[k]!=='boolean')delete o[k];
 const c=S.ctx&&typeof S.ctx==='object'?S.ctx:{};o.ctx={time:['15','30','60','120'].includes(String(c.time))?String(c.time):null,energy:['low','ok','high'].includes(c.energy)?c.energy:null,who:c.who==='duo'?'duo':'solo'};
 return cleanCats(o);
}
async function onImportData(m){
 const seen=new Set(),G=(Array.isArray(m.games)?m.games:[]).map(cleanGame).filter(g=>g&&!seen.has(g.id)&&seen.add(g.id)),S=cleanSettings(m.settings);
 if(!G.length&&m.games?.length)return toast('That file has a game list, but none of its games could be read.');
 m={...m,games:G,settings:S,count:G.length};
 const n=m.count,cur=games.length,runs=G.filter(g=>g.launch).length;
 const v=await ask(m.restore?'Restore this backup?':'Import this list?',`<p>This replaces your list (${cur} games) with the ${n} games from ${esc(m.from)}, with their diaries and milestones.</p>${runs?`<p class="mute">${runs===1?'One of them starts':runs+' of them start'} a program on this PC when you click Play. Only import files you made yourself or trust.</p>`:''}<p class="mute">Your current list is backed up first, so you can go back to it under Backups.</p>${m.settings?`<label class="chk" style="margin-top:10px"><input type="checkbox" id="impSet"${S.cats.some(c=>G.some(g=>g.kind===c.id))?' checked':''}> Also use the settings from this file (theme, filters, your categories)</label>`:''}`,[{v:'yes',t:m.restore?'Restore':'Import'}]);
 if(v!=='yes')return;
 // Without the settings, the categories its games are in still come along, so they keep their place.
 const keep=S&&!$('impSet')?.checked?S.cats.filter(c=>G.some(g=>g.kind===c.id)&&!cats().some(x=>x.id===c.id)):[];
 IMP={games:G,settings:$('impSet')?.checked?S:null,cats:keep,from:m.from,id:String(Date.now())};
 host.postMessage({type:'backupNow',id:IMP.id});
}
function onBackedUp(m){
 if(!IMP||m.id!==IMP.id)return;const I=IMP;IMP=null;
 games=Array.isArray(I.games)?I.games:[];undo=null;
 if(I.cats?.length){settings.cats=[...cats(),...I.cats].slice(0,CAT_MAX);saveSettings()}
 clearTimeout(saveT);host.postMessage({type:'save',games});
 if(I.settings&&typeof I.settings==='object'){
  // Uploaded backgrounds are files on the PC they came from, so those stay as they are here.
  const {bgs,bg,...rest}=I.settings;const skin=rest.skin==='custom'?settings.skin:rest.skin;
  settings={...settings,...rest,skin:skin||settings.skin,ctx:{...settings.ctx,...(rest.ctx||{})},bgs:settings.bgs,bg:skin==='custom'?settings.bg:null};saveSettings();applySkin();
 }
 syncCats();kf='';SHOW=120;render();host.postMessage({type:'dataInfo'});
 toast(`Done: ${games.length} games from ${I.from}. Your old list is in Backups.`);
}

/* ---------- Home and Library tabs ---------- */
// Home shows the pick and your slots; the library is its own tab, so the front page stays about what you're playing.
let TAB='home';
function showTab(t){if(t===TAB)return;TAB=t;document.documentElement.classList.toggle('tabLib',t==='lib');scrollTo({top:0,behavior:'instant'});markNav()}
function toLib(){showTab('lib');scrollTo({top:0,behavior:'instant'})}
/* ---------- side menu ---------- */
function setNav(open){document.documentElement.classList.toggle('navOpen',open);$('burger').setAttribute('aria-expanded',String(open));$('burger').setAttribute('aria-label',open?'Collapse menu':'Expand menu')}
$('burger').onclick=()=>{settings.nav=!document.documentElement.classList.contains('navOpen');setNav(settings.nav);saveSettings()};
$('railSpin').onclick=()=>spin();
$('rail').addEventListener('click',e=>{
 const b=e.target.closest('[data-go]');if(!b)return;
 remember();
 if(b.dataset.f!==undefined&&b.dataset.f!==kf){kf=b.dataset.f;SHOW=120;renderLists()}
 if(b.dataset.go==='libSec')toLib();else{showTab('home');scrollTo({top:0,behavior:smooth()})}
 if(matchMedia('(max-width:900px)').matches&&document.documentElement.classList.contains('navOpen'))setNav(false);
});
// Highlight where you are, and make the title bar solid once you scroll past the top.
function markNav(){
 const cur=TAB==='lib'?'libSec':'hero';
 for(const b of document.querySelectorAll('#rail [data-go]'))b.setAttribute('aria-current',String(b.dataset.go===cur&&(cur!=='libSec'||b.dataset.f===kf)));
 $('bar').classList.toggle('solid',scrollY>30);
}
let navRaf=0;addEventListener('scroll',()=>{if(!navRaf)navRaf=requestAnimationFrame(()=>{navRaf=0;markNav()})},{passive:true});

/* ---------- back and forward (mouse side buttons, Alt+Left / Alt+Right) ---------- */
// A view is the library filter, the scroll position and which window inside the app is open.
// remember() saves the current view just before something moves you somewhere else.
const H={back:[],fwd:[],busy:false};
function view(){
 const d=['det','addDlg','themes'].find(i=>$(i).open)||null;
 return{pg:TAB,kf,inst:settings.inst||'',src:settings.src||'',fit:!!settings.fit,tags:tagF().join('\n'),y:scrollY,dlg:d,id:d==='det'?$('det').dataset.id:null,tab:d==='themes'?(!$('tabGuide').hidden?'guide':!$('tabAbout').hidden?'about':!$('tabData').hidden?'data':'look'):null};
}
const sameView=(a,b)=>a.pg===b.pg&&a.kf===b.kf&&a.inst===b.inst&&a.src===b.src&&a.fit===b.fit&&a.tags===b.tags&&a.dlg===b.dlg&&a.id===b.id&&a.tab===b.tab&&Math.abs(a.y-b.y)<80;
function remember(){
 if(H.busy)return;const v=view(),last=H.back[H.back.length-1];
 if(!last||!sameView(last,v)){H.back.push(v);if(H.back.length>60)H.back.shift()}
 H.fwd=[];
}
function restore(v){
 H.busy=true;
 for(const i of ['det','addDlg','themes'])if($(i).open)$(i).close();
 const vt=v.tags??'',ct=tagF().join('\n');
 if(v.kf!==kf||v.inst!==(settings.inst||'')||v.src!==(settings.src||'')||v.fit!==!!settings.fit||vt!==ct){kf=v.kf;if(v.inst!==(settings.inst||'')||v.src!==(settings.src||'')||v.fit!==!!settings.fit||vt!==ct){settings.inst=v.inst;settings.src=v.src;settings.fit=v.fit;settings.tagF=vt?vt.split('\n'):[];saveSettings()}SHOW=120;renderLists()}
 showTab(v.pg||'home');scrollTo({top:v.y,behavior:'instant'});
 if(v.dlg==='det'&&byId(v.id))openDetail(v.id);
 else if(v.dlg==='addDlg')$('addDlg').showModal();
 else if(v.dlg==='themes'){renderThemes();setTab(v.tab);$('themes').showModal()}
 H.busy=false;
}
function goHist(dir){
 // Back first closes a small pop-up (spin result, a question, the welcome-back note).
 if($('tri').open&&$('det').open){$('det').close();return}
 const pop=['dlg','welcome','spin','infoDlg','tri','libPick','first'].find(i=>$(i).open);
 if(pop){if(dir<0)$(pop).close();return}
 const from=dir<0?H.back:H.fwd,to=dir<0?H.fwd:H.back,cur=view();
 let v;while((v=from.pop())&&sameView(v,cur)){}
 if(!v)return;
 to.push(cur);restore(v);
}
addEventListener('mousedown',e=>{if(e.button===3||e.button===4)e.preventDefault()});
addEventListener('mouseup',e=>{if(e.button===3||e.button===4){e.preventDefault();goHist(e.button===3?-1:1)}});
addEventListener('keydown',e=>{
 if(e.key==='BrowserBack'||(e.altKey&&e.key==='ArrowLeft')){e.preventDefault();goHist(-1)}
 else if(e.key==='BrowserForward'||(e.altKey&&e.key==='ArrowRight')){e.preventDefault();goHist(1)}
});

/* ---------- controller: d-pad or left stick moves between buttons, A presses, B goes back ---------- */
// Only while this window is in front (the browser engine only gives gamepad input to the focused page).
const PAD={raf:0,held:{},next:{}};
const FOCUSABLE='button:not([disabled]),a[href],input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea,summary,[tabindex]:not([tabindex="-1"])';
// The window you're looking at: the topmost open dialog, or the page.
function padScope(){for(const d of [...document.querySelectorAll('dialog[open]')].reverse()){const r=d.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+Math.min(r.height/2,40));if(hit&&hit.closest('dialog')===d)return d}return document.body}
function padTargets(scope){return[...scope.querySelectorAll(FOCUSABLE)].filter(el=>{if(el.closest('[hidden]'))return false;if(scope===document.body&&el.closest('dialog'))return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(el).visibility!=='hidden'})}
function padFocus(el){if(!el)return;el.focus({preventScroll:true});const r=el.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-20)el.scrollIntoView({block:'center',behavior:smooth()})}
function padMove(dir){
 const scope=padScope(),cur=document.activeElement,L=padTargets(scope);
 if(!cur||cur===document.body||!scope.contains(cur)||!L.includes(cur)){const v=L.filter(el=>{const r=el.getBoundingClientRect();return r.bottom>60&&r.top<innerHeight});padFocus(scope===document.body?($('pick').querySelector('.pri')&&v.includes($('pick').querySelector('.pri'))?$('pick').querySelector('.pri'):v[0]):(scope.querySelector('.pri:not([disabled])')||v[0]));return}
 // A select changes its value with left and right.
 if(cur.tagName==='SELECT'&&(dir==='l'||dir==='r')){const i=cur.selectedIndex+(dir==='r'?1:-1);if(i>=0&&i<cur.options.length){cur.selectedIndex=i;cur.dispatchEvent(new Event('change',{bubbles:true}))}return}
 const a=cur.getBoundingClientRect(),ax=a.left+a.width/2,ay=a.top+a.height/2;let best=null,bs=Infinity;
 for(const el of L){if(el===cur)continue;const b=el.getBoundingClientRect(),bx=b.left+b.width/2,by=b.top+b.height/2;
  let main,side;
  if(dir==='r'){if(b.left<a.right-4&&bx<=ax+4)continue;main=Math.max(0,b.left-a.right);side=Math.abs(by-ay)}
  else if(dir==='l'){if(b.right>a.left+4&&bx>=ax-4)continue;main=Math.max(0,a.left-b.right);side=Math.abs(by-ay)}
  else if(dir==='d'){if(b.top<a.bottom-4&&by<=ay+4)continue;main=Math.max(0,b.top-a.bottom);side=Math.abs(bx-ax)}
  else{if(b.bottom>a.top+4&&by>=ay-4)continue;main=Math.max(0,a.top-b.bottom);side=Math.abs(bx-ax)}
  const s=main+side*(dir==='l'||dir==='r'?2.5:1.2);if(s<bs){bs=s;best=el}}
 if(best)padFocus(best);
 else if(scope===document.body&&(dir==='u'||dir==='d'))scrollBy({top:dir==='d'?innerHeight*.6:-innerHeight*.6,behavior:'smooth'});
}
function padSection(step){
 const S=['hero','libSec'].map($).filter(s=>s&&!s.hidden&&s.getClientRects().length);let i=S.findIndex(s=>s.getBoundingClientRect().bottom>140);if(i<0)i=S.length-1;
 const t=S[Math.max(0,Math.min(S.length-1,i+step))];if(!t)return;
 t===$('hero')?scrollTo({top:0,behavior:'smooth'}):t.scrollIntoView({behavior:'smooth'});
 const f=padTargets(t)[0];if(f)f.focus({preventScroll:true});
}
function padPress(id){
 document.documentElement.classList.add('pad');$('padHint').classList.add('on');clearTimeout(PAD.hint);PAD.hint=setTimeout(()=>$('padHint').classList.remove('on'),4000);
 if(id==='a'){const c=document.activeElement;if(!c||c===document.body||!padScope().contains(c))return padMove('d');if(c.tagName==='TEXTAREA'||(c.tagName==='INPUT'&&!['checkbox','radio','button'].includes(c.type)))return;c.click();return}
 // B closes the window in front, or steps back like the mouse's back button.
 if(id==='b'){const c=document.activeElement;if(c&&(c.tagName==='TEXTAREA'||c.tagName==='INPUT')){c.blur();return}const top=padScope();if(top!==document.body)top.close();else goHist(-1);return}
 if(id==='lb'||id==='rb'){if(padScope()===document.body)padSection(id==='rb'?1:-1);return}
 if(id==='y'){if(padScope()===document.body)spin();return}
 if(id==='start'){if(padScope()===document.body){showTab('home');scrollTo({top:0,behavior:'smooth'});padFocus($('pick').querySelector('.pri')||padTargets($('hero'))[0])}return}
 padMove(id);
}
function padLoop(){
 const p=[...(navigator.getGamepads?.()||[])].find(Boolean);
 if(!p){PAD.raf=0;return}
 PAD.raf=requestAnimationFrame(padLoop);
 if(!document.hasFocus())return;
 const B=i=>!!p.buttons[i]?.pressed,ax=p.axes||[],now=performance.now();
 const state={u:B(12)||ax[1]<-.55,d:B(13)||ax[1]>.55,l:B(14)||ax[0]<-.55,r:B(15)||ax[0]>.55,a:B(0),b:B(1),y:B(3),lb:B(4),rb:B(5),start:B(9)};
 for(const [k,v] of Object.entries(state)){
  if(!v){PAD.held[k]=false;continue}
  const rep='udlr'.includes(k);
  if(!PAD.held[k]){PAD.held[k]=true;PAD.next[k]=now+380;padPress(k)}
  else if(rep&&now>=PAD.next[k]){PAD.next[k]=now+110;padPress(k)}
 }
}
addEventListener('gamepadconnected',()=>{if(!PAD.raf)PAD.raf=requestAnimationFrame(padLoop)});
// Moving the mouse hides the controller focus ring again.
addEventListener('mousemove',e=>{if(document.documentElement.classList.contains('pad')&&(Math.abs(e.movementX)+Math.abs(e.movementY)>2)){document.documentElement.classList.remove('pad');$('padHint').classList.remove('on')}});

/* ---------- window buttons (the window has no Windows title bar) ---------- */
// Closing sends any change still waiting for its save timer first, so the last edit (like a diary line) isn't lost.
const W=(op,extra)=>{if(op==='close'&&host&&loaded){clearTimeout(saveT);clearTimeout(setT);host.postMessage({type:'save',games});host.postMessage({type:'saveSettings',settings})}host?.postMessage({type:'win',op,...extra})};
if(!host){$('wc').hidden=true;$('edge').hidden=true}
$('wc').addEventListener('click',e=>{const b=e.target.closest('[data-win]');if(b)W(b.dataset.win)});
$('drag').addEventListener('mousedown',e=>{if(e.button!==0)return;if(e.detail===2)W('max');else W('drag')});
$('edge').addEventListener('mousedown',e=>{const i=e.target.closest('[data-ht]');if(i&&e.button===0){e.preventDefault();W('resize',{ht:+i.dataset.ht})}});
function onWin(max){document.documentElement.classList.toggle('max',max);$('maxBtn').setAttribute('aria-label',max?'Restore':'Maximize');$('maxBtn').innerHTML=max?'<svg viewBox="0 0 12 12"><rect x="1.5" y="3.5" width="7" height="7"/><path d="M3.5 3.5v-2h7v7h-2"/></svg>':'<svg viewBox="0 0 12 12"><rect x="1.5" y="1.5" width="9" height="9"/></svg>'}
$('tClose').onclick=()=>$('themes').close();
$('tOpts').addEventListener('click',e=>{
 const d=e.target.closest('[data-delbg]');
 if(d){(async()=>{const id=d.dataset.delbg;if(await ask('Delete this background?','<p>The picture is removed from Play next for good. The original file you picked stays where it was.</p>',[{v:'yes',t:'Delete'}])!=='yes')return;settings.bgs=settings.bgs.filter(b=>b.id!==id);if(settings.bg===id){settings.skin='night';settings.bg=null}host?.postMessage({type:'deleteBg',id});saveSettings();applySkin();renderThemes()})();return}
 const t=e.target.closest('.topt');if(!t)return;
 if(t.dataset.skin){settings.skin=t.dataset.skin;settings.bg=null}else{settings.skin='custom';settings.bg=t.dataset.bg}
 saveSettings();applySkin();renderThemes();
});
$('bgUp').onclick=()=>{if(!host)return toast('Custom backgrounds work in the Play next app.');$('bgFile').click()};
$('bgFile').addEventListener('change',e=>{
 const f=e.target.files?.[0];e.target.value='';if(!f)return;
 const url=URL.createObjectURL(f),img=new Image();
 img.onload=()=>{
  const sc=Math.min(1,2400/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
  const pal=palette(img),id='bg'+Date.now().toString(36);
  settings.bgs.push({id,name:f.name.replace(/\.[^.]+$/,'').slice(0,40),pal,v:1});settings.skin='custom';settings.bg=id;
  host.postMessage({type:'saveBg',id,data:c.toDataURL('image/jpeg',.88).split(',')[1]});
  saveSettings();
 };
 img.onerror=()=>{URL.revokeObjectURL(url);toast("That file couldn't be opened as an image.")};
 img.src=url;
});

/* ---------- Steam import ---------- */
$('scanBtn').onclick=()=>{if(!host)return banner('Steam scanning works in the Play next app, not in a browser.');$('scanBtn').disabled=true;$('scanBtn').textContent='Scanning…';host.postMessage({type:'scan'})};
function sources(){
 const have=new Set(games.map(g=>g.steam).filter(Boolean)),fresh=l=>l.filter(x=>!have.has(x.appid)),G=scan.games;
 return[['played','Games I have played',fresh(G.filter(x=>x.minutes>0))],['recent','Played in the last year',fresh(G.filter(x=>x.last>Date.now()-365*864e5))],['installed','Installed games',fresh(G.filter(x=>x.installed))],['all','Everything found',fresh(G)],['never','Owned but never played',fresh(G.filter(x=>!x.minutes&&!x.last&&!x.family))],...(G.some(x=>x.family)?[['family','From your Steam Family',fresh(G.filter(x=>x.family))]]:[]),
  ...scan.collections.map((c,i)=>{const s=new Set(c.apps);return['c'+i,'Collection: '+c.name,fresh(G.filter(x=>s.has(x.appid)))]})];
}
function showSources(){const v=$('sSrc').value;$('sSrc').innerHTML=sources().map(([v,t,a])=>`<option value="${esc(v)}">${esc(t)} (${a.length} new)</option>`).join('');$('sSrc').value=v||'all';$('steamPick').hidden=false}
$('importBtn').onclick=()=>{
 const pick=sources().find(s=>s[0]===$('sSrc').value);if(!pick||!pick[2].length)return toast('No new games in that group.');
 const now=Date.now(),rows=pick[2].map(x=>[null,steamRow(x,now)]);
 const left=rows.filter(r=>r[1].kind==='unsorted').length;
 change(rows,`Added ${rows.length} games, sorted by their Steam tags${left?` (${left} left unsorted)`:''}.`);showSources();
};
const steamRow=(x,now)=>{const kind=guess(x.tags,x);return{id:newId(),name:x.name,kind,auto:kind!=='unsorted',status:'backlog',added:now,note:'',hours:null,steam:x.appid,minutes:x.minutes,last:x.last||null,tags:x.tags||[],...(x.family?{fam:x.family}:{})}};
// New games in Steam (installed or played) that showed up since an earlier scan and aren't in Play next yet.
let NEWG=[];
function newGames(){
 const el=$('newBar');if(!scan||!loaded){el.hidden=true;return}
 if(!settings.known){settings.known=scan.games.map(x=>x.appid);saveSettings()}
 if(!games.length){el.hidden=true;return}
 const have=new Set(games.map(g=>g.steam).filter(Boolean)),known=new Set(settings.known);
 NEWG=scan.games.filter(x=>!have.has(x.appid)&&!known.has(x.appid)&&(x.installed||x.minutes>0));
 if(!NEWG.length){el.hidden=true;return}
 el.innerHTML=`<span><b>${NEWG.length} new ${NEWG.length===1?'game':'games'} in Steam</b> <span class="mute">${esc(NEWG.slice(0,3).map(x=>x.name).join(', '))}${NEWG.length>3?` and ${NEWG.length-3} more`:''}</span></span><button type="button" class="sm pri" id="newAdd">Add ${NEWG.length===1?'it':'them'}</button><button type="button" class="sm ghost" id="newNo">Not now</button>`;
 el.hidden=false;
}
const knowNew=()=>{settings.known=[...new Set([...(settings.known||[]),...NEWG.map(x=>x.appid)])];saveSettings()};
$('newBar').addEventListener('click',e=>{
 if(e.target.closest('#newAdd')){const now=Date.now(),rows=NEWG.map(x=>[null,steamRow(x,now)]);knowNew();change(rows,`Added ${rows.length} ${rows.length===1?'game':'games'}, sorted by their Steam tags.`)}
 else if(e.target.closest('#newNo')){knowNew();$('newBar').hidden=true}
});
function onSteam(m){
 $('scanBtn').disabled=false;$('scanBtn').textContent='Scan again';setTimeout(instCheck,600);
 if(!m.ok){if(!m.silent)banner(m.error||'Could not read your Steam library.');return}
 scan=m;meta=new Map(m.games.map(x=>[x.appid,x]));if(m.play)PLAY=m.play;drawFam();
 // After a scan, adding is the next step: make that the main button.
 $('scanBtn').classList.remove('pri');$('importBtn').classList.add('pri');
 let changed=false,best=null;
 games=games.map(g=>{
  const s=g.steam&&meta.get(g.steam);if(!s)return g;
  const last=Math.max(g.last||0,s.last||0)||null,tags=s.tags?.length?s.tags:(g.tags||[]);
  // a slot game gained playtime since we last looked: a session just ended
  if(g.status==='slot'&&g.minutes!=null&&s.minutes>g.minutes){const d=s.minutes-g.minutes;if(!best||d>best.d)best={id:g.id,d}}
  if(last===g.last&&s.minutes===g.minutes&&JSON.stringify(tags)===JSON.stringify(g.tags||[]))return g;
  changed=true;const n={...g,last,minutes:s.minutes,tags};
  if(g.kind==='unsorted'&&g.status==='backlog'){const k=guess(tags,s);if(k!=='unsorted'){n.kind=k;n.auto=true}}
  return n;
 });
 if(changed)persist();
 // One-time: re-sort games the app sorted itself (never ones you picked by hand) for the four-slot layout.
 if(settings.sortV!==2&&!m.pending){
  settings.sortV=2;saveSettings();
  const moves=games.filter(g=>g.status==='backlog'&&(g.auto||g.kind==='unsorted')).map(g=>{const k=guess(tagsOf(g),meta.get(g.steam));return k!==g.kind?[cp(g),{...g,kind:k,auto:k!=='unsorted'}]:null}).filter(Boolean);
  if(moves.length){change(moves,`Re-sorted ${moves.length} games for the new Variety and Duo slots. Undo puts them back.`);if(best&&best.d>=5){const g=byId(best.id);if(g)welcome(g,best.d)}return}
 }
 render();
 if(best&&best.d>=5){const g=byId(best.id);if(g)welcome(g,best.d)}
 // Check whether achievements you're going for got unlocked (local files only).
 for(const g of games)if(g.goals?.length&&achOf(g))host?.postMessage({type:'ach',appid:g.steam,noNet:true});
 showOwned(m);
 $('steamInfo').textContent=`Found ${m.games.length} games, ${m.games.filter(x=>x.minutes>0).length} of them played${m.collections.length?`, and ${m.collections.length} collections`:''}.`+(m.pending?` Fetching details for ${m.pending} games…`:m.mcPending?` Checking critic scores for ${m.mcPending} games in the background…`:'');
 if(!m.silent||!$('steamPick').hidden)showSources();
 if(!m.silent&&$('addDlg').open)setTimeout(()=>pulse($('importBtn')),60);
 newGames();
}
/* ---------- one-time full-library import (Steam Web API key, never saved) ---------- */
function showOwned(m){if(m.owned&&!$('ownedMsg').textContent)$('ownedMsg').textContent=`Last import ${ago(m.ownedAt)}: ${m.owned} games you own. Import again any time with a fresh key.`}
$('ownedBtn').onclick=()=>{
 if(!host)return;
 const k=$('apiKey').value.trim();$('apiKey').value='';
 if(!/^[0-9a-fA-F]{32}$/.test(k)){$('ownedMsg').textContent="That doesn't look like a Steam Web API key. It's 32 letters and numbers.";return}
 $('ownedBtn').disabled=true;$('ownedBtn').textContent='Importing…';$('ownedMsg').textContent='Asking Steam for your full library…';
 host.postMessage({type:'ownedImport',key:k});
};
function onOwned(m){
 $('ownedBtn').disabled=false;$('ownedBtn').textContent='Import';
 if(!m.ok){$('ownedMsg').textContent=m.error||'The import failed.';return}
 $('ownedMsg').textContent=`Steam says you own ${m.count} games. The key wasn't saved, so you can revoke it now. Fetching details for the new games, then pick "Owned but never played" or "Everything found" above to add them.`;
 lastScanAt=Date.now();host.postMessage({type:'scan'});
}
/* ---------- a family member's library (Steam Web API key + their public profile; never a sign-in) ---------- */
$('famBtn').onclick=()=>{
 if(!host)return;
 const k=$('famKey').value.trim(),who=$('famWho').value.trim();$('famKey').value='';
 if(!who){$('famMsg').textContent='Paste a link to their Steam profile first.';$('famWho').focus();return}
 if(!/^[0-9a-fA-F]{32}$/.test(k)){$('famMsg').textContent="That doesn't look like a Steam Web API key. It's 32 letters and numbers.";return}
 $('famBtn').disabled=true;$('famBtn').textContent='Importing…';$('famMsg').textContent='Asking Steam for their games…';
 host.postMessage({type:'familyImport',key:k,who});
};
function onFamily(m){
 $('famBtn').disabled=false;$('famBtn').textContent='Import';
 if(!m.ok){$('famMsg').textContent=m.error||'The import failed.';return}
 if(!m.removed){$('famWho').value='';$('famMsg').textContent=`Found ${m.count} games from ${m.name}. The key wasn't saved. Fetching details, then pick "From your Steam Family" above to add them.`}
 lastScanAt=Date.now();host.postMessage({type:'scan'});
}
function drawFam(){
 const F=scan?.family||[];
 $('famList').innerHTML=F.map(f=>`<div class="famr"><span><b>${esc(f.name)}</b> <span class="mute">· ${f.count} games · imported ${ago(f.at)}</span></span><button type="button" class="sm ghost" data-famrm="${esc(f.steamId)}" data-famn="${esc(f.name)}">Remove</button></div>`).join('');
}
$('famList').addEventListener('click',async e=>{const b=e.target.closest('[data-famrm]');if(!b||!host)return;
 const v=await ask(`Remove ${b.dataset.famn}'s games?`,'<p>They stop showing up as games you can add. Games you already added stay in your library.</p>',[{v:'yes',t:'Remove'}]);
 if(v==='yes'){host.postMessage({type:'familyRemove',steamid:b.dataset.famrm});$('famMsg').textContent=''}});
function rescan(){if(host&&loaded&&Date.now()-lastScanAt>15000){lastScanAt=Date.now();host.postMessage({type:'scan',silent:true})}}

/* ---------- trial window: a separate, empty Play next for trying the first-run screens ---------- */
$('trialBtn').onclick=()=>{if(!host)return toast('The trial window works in the Play next app.');host.postMessage({type:'trial'});toast('Opening a trial window. Close it when you\'re done.')};
function showTrial(){
 document.title='Play next (trial)';$('trialBtn').disabled=true;
 const d=document.createElement('div');d.className='trialbar';d.setAttribute('role','status');
 d.innerHTML='<span><b>Trial window.</b> A fresh, empty Play next. Your real list isn\'t touched.</span><button type="button" class="sm" id="trialClose">Close trial</button>';
 document.body.appendChild(d);$('trialClose').onclick=()=>W('close');
}
/* ---------- boot ---------- */
function boot(saved,set){
 games=Array.isArray(saved)?saved:[];
 if(set&&typeof set==='object')settings={...settings,...set,ctx:{...settings.ctx,...(set.ctx||{})},bgs:Array.isArray(set.bgs)?set.bgs:[]};
 // New user: start without categories and choose up to four. Anyone who already has settings keeps theirs.
 if(!games.length&&!(set&&typeof set==='object'&&'hide' in set))settings.hide=[...BASE_ALL];
 cleanCats(settings);
 if(settings.skin==='classic')settings.skin='arcade';
 if(settings.skin==='midnight')settings.skin='night';
 setNav(settings.nav!==false);
 if(games.length&&!settings.tour){settings.tour=1;saveSettings()}
 syncCats();
 loaded=true;applySkin();render();
 setTimeout(triTip,2500);
}
syncCats();applySkin();render();
if(host){
 host.addEventListener('message',e=>{
  const m=e.data;
  if(m.type==='loaded'){if(m.app)APP=m.app;if(m.trial)showTrial();boot(m.games,m.settings);rescan();queueInfo();setTimeout(autoCheck,3000)}
  else if(m.type==='ach')onAch(m);
  else if(m.type==='dataInfo')onDataInfo(m);
  else if(m.type==='importData')onImportData(m);
  else if(m.type==='importErr')$('dataMsg').textContent=m.message;
  else if(m.type==='backedUp')onBackedUp(m);
  else if(m.type==='exported'){if(m.ok)$('dataMsg').textContent=`Saved as ${m.name}.`}
  else if(m.type==='upd')onUpd(m);
  else if(m.type==='updProg')onUpdProg(m.pct);
  else if(m.type==='updDone')onUpdDone();
  else if(m.type==='updErr')onUpdErr(m);
  else if(m.type==='steam')onSteam(m);
  else if(m.type==='owned')onOwned(m);
  else if(m.type==='family')onFamily(m);
  else if(m.type==='hltb')onHltb(m);
  else if(m.type==='shortcuts')onShortcuts(m.list);
  else if(m.type==='picked')onPicked(m);
  else if(m.type==='coverSaved')onCoverSaved(m.id);
  else if(m.type==='runError')toast(m.message);
  else if(m.type==='info')onInfo(m);
  else if(m.type==='infoCands')onInfoCands(m);
  else if(m.type==='activated'){rescan();autoCheck()}
  else if(m.type==='win')onWin(!!m.max);
  else if(m.type==='bgSaved'){applySkin();if($('themes').open)renderThemes()}
  else if(m.type==='error'){banner(m.what==='save'?'Your last change could not be saved: '+m.message:'Something went wrong: '+m.message);$('scanBtn').disabled=false;$('scanBtn').textContent='Scan Steam library'}
 });
 host.postMessage({type:'load'});W('state');
}else{
 let g=[],s=null;try{g=JSON.parse(localStorage.getItem(LS)||'[]');s=JSON.parse(localStorage.getItem(LS+'-set')||'null')}catch(e){}
 boot(g,s);
}
}
