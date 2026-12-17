(function(root){
  'use strict';
  const VERSION=1;
  const finite=(v,f=0,max=1e9)=>Number.isFinite(Number(v))?Math.max(0,Math.min(max,Number(v))):f;
  function fresh(){return {version:VERSION,score:0,stars:0,wood:8,stone:5,crystal:0,round:0,biome:0,kills:0,crafted:0,independent:0,spellingIndependent:0,assisted:0,bosses:0,gathered:0,sentences:0,biomeKills:[0,0,0,0],bossCleared:[],owned:[],seenMonsters:[],builds:[],craftProgress:{},words:{},recent:[],history:[],combat:root.WordcraftCombatRules?root.WordcraftCombatRules.fresh():null,achievements:[],lastLang:'',lastLangCount:0,settings:{language:'mixed',difficulty:'auto',focus:'all',speechSource:'auto',voiceTh:'',voiceEn:'',music:true,muted:false,volume:.7,sfxVolume:.85,musicVolume:.75,largeText:true,reducedMotion:false,quality:'high',support:'auto'},createdAt:new Date().toISOString()};}
  function normalize(raw,content){
    const s=fresh();if(!raw||typeof raw!=='object'||raw.version!==VERSION)return s;
    for(const k of ['score','stars','wood','stone','crystal','round','kills','crafted','independent','spellingIndependent','assisted','bosses','gathered','sentences'])s[k]=Math.floor(finite(raw[k],s[k]));
    s.biome=Math.floor(finite(raw.biome,0,3));s.lastLang=['th','en'].includes(raw.lastLang)?raw.lastLang:'';s.lastLangCount=finite(raw.lastLangCount,0,3);
    if(root.WordcraftCombatRules)s.combat=root.WordcraftCombatRules.normalize(raw.combat,root.WordcraftCombatContent,root.WordcraftCombatFX?.moves||[]);
    const ids=new Set(content.words.map(w=>w.id));const recipeIds=new Set(content.recipes.map(r=>r.id));const monsterIds=new Set(content.monsters.map(m=>m.id));
    const list=(a,set,max=1000)=>Array.isArray(a)?[...new Set(a.filter(x=>typeof x==='string'&&(!set||set.has(x))))].slice(0,max):[];
    s.owned=list(raw.owned,recipeIds);s.seenMonsters=list(raw.seenMonsters,monsterIds);s.bossCleared=Array.isArray(raw.bossCleared)?[...new Set(raw.bossCleared.filter(n=>Number.isInteger(n)&&n>=0&&n<4))]:[];
    s.biomeKills=[0,1,2,3].map(i=>Math.floor(finite(raw.biomeKills?.[i],0)));s.recent=list(raw.recent,ids,8);
    s.achievements=list(raw.achievements,new Set(content.achievements.map(a=>a.id)));
    if(raw.words&&typeof raw.words==='object')for(const id of ids){const r=raw.words[id];if(r&&typeof r==='object'){const n=s.words[id]={};for(const k of ['attempts','correct','independent','recallIndependent','assisted','hints','listenErrors','spellErrors','dueAt','lastRound','firstListenCorrect','fullIndependent'])n[k]=Math.floor(finite(r[k],0));n.correct=Math.min(n.correct,n.attempts);n.independent=Math.min(n.independent,n.correct);n.fullIndependent=Math.min(n.fullIndependent,n.independent);n.recallIndependent=Math.min(n.recallIndependent,n.correct);n.assisted=Math.min(n.assisted,n.correct-n.independent);n.firstListenCorrect=Math.min(n.firstListenCorrect,n.attempts);}}
    if(raw.craftProgress&&typeof raw.craftProgress==='object')for(const r of content.recipes)if(!s.owned.includes(r.id)&&raw.craftProgress[r.id])s.craftProgress[r.id]=Math.floor(finite(raw.craftProgress[r.id],0,r.words-1));
    if(Array.isArray(raw.builds))s.builds=raw.builds.slice(0,180).filter(b=>b&&['wood','stone','crystal','gold'].includes(b.type)).map(b=>({x:Number.isFinite(b.x)?Math.max(-32,Math.min(32,b.x)):0,y:Number.isFinite(b.y)?Math.max(0,Math.min(12,b.y)):0,z:Number.isFinite(b.z)?Math.max(-32,Math.min(32,b.z)):0,type:b.type,biome:Math.floor(finite(b.biome,0,3))}));
    if(Array.isArray(raw.history))s.history=raw.history.slice(-120).filter(r=>r&&ids.has(r.wordId)).map(r=>({wordId:r.wordId,lang:content.words.find(w=>w.id===r.wordId).lang,independent:!!r.independent,hints:finite(r.hints,0,99),listenErrors:finite(r.listenErrors,0,99),spellErrors:finite(r.spellErrors,0,99),mode:r.mode==='gap'?'gap':'spell',at:typeof r.at==='string'?r.at.slice(0,32):'',round:finite(r.round)}));
    const p=raw.settings||{};for(const k of ['music','muted','largeText','reducedMotion'])if(typeof p[k]==='boolean')s.settings[k]=p[k];s.settings.volume=finite(p.volume,.55,1);
    for(const k of ['sfxVolume','musicVolume'])if(typeof p[k]==='number'||typeof p[k]==='string'&&p[k].trim())s.settings[k]=finite(p[k],s.settings[k],1);
    for(const [k,choices] of Object.entries({language:['mixed','th','en'],difficulty:['auto','1','2','3'],focus:['all','th-clusters','th-ho-nam','daily'],speechSource:['auto','device'],quality:['high','low'],support:['auto','always','independent']}))if(choices.includes(p[k]))s.settings[k]=p[k];
    for(const k of ['voiceTh','voiceEn'])if(typeof p[k]==='string')s.settings[k]=p[k].slice(0,512);
    if(typeof raw.createdAt==='string')s.createdAt=raw.createdAt.slice(0,32);return s;
  }
  function shuffle(items,rng=Math.random){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function level(s,lang,content){if(s.settings.difficulty!=='auto')return Number(s.settings.difficulty);const mastered=content.words.filter(w=>w.lang===lang&&((s.words[w.id]?.fullIndependent||0)>=1||(s.words[w.id]?.recallIndependent||0)>=1));const middle=mastered.filter(w=>w.level===2).length;const recent=s.history.filter(h=>h.lang===lang).slice(-5);const difficult=recent.length>=4&&recent.filter(h=>h.listenErrors>0||h.spellErrors>0||h.hints>1).length>=3;return Math.max(1,(mastered.length>=22&&middle>=6?3:mastered.length>=8?2:1)-(difficult?1:0));}
  function matchesFocus(word,focus='all'){
    if(focus==='th-clusters')return word.lang==='th'&&['th-cluster-r','th-cluster-l','th-cluster-w'].includes(word.skill);
    if(focus==='th-ho-nam')return word.lang==='th'&&word.skill==='th-ho-nam';
    if(focus==='daily')return !!word.tags?.includes('daily');
    return true;
  }
  function pickWord(s,content,rng=Math.random,forceLang){
    const focus=s.settings.focus||'all';let lang=focus.startsWith('th-')?'th':forceLang||s.settings.language;if(lang==='mixed'){lang=s.lastLangCount>=2?(s.lastLang==='th'?'en':'th'):(rng()<.5?'th':'en');if(s.round===0)lang='th';}
    let eligible=content.words.filter(w=>w.lang===lang&&matchesFocus(w,focus));if(!eligible.length)eligible=content.words.filter(w=>w.lang===lang);
    // Specialised groups can begin above level 1. Keep the selected group and
    // start at its easiest available level instead of silently changing topic.
    const max=Math.max(level(s,lang,content),Math.min(...eligible.map(w=>w.level)));const all=eligible.filter(w=>w.level<=max);let pool=all.filter(w=>!s.recent.includes(w.id));if(!pool.length)pool=all;
    const due=all.filter(w=>s.words[w.id]&&(s.words[w.id].dueAt||0)<=s.round&&s.round-s.words[w.id].lastRound>=3);const unseen=pool.filter(w=>!s.words[w.id]);
    let candidates=due.length&&(rng()<.55||!unseen.length)?due:unseen.length?unseen:pool;
    if(candidates===due)candidates=[...due].sort((a,b)=>(s.words[a.id].independent-s.words[b.id].independent)||(s.words[a.id].dueAt-s.words[b.id].dueAt)).slice(0,10);
    return candidates[Math.floor(rng()*candidates.length)];
  }
  function tier(s,content,type){return content.recipes.filter(r=>r.type===type&&s.owned.includes(r.id)).reduce((n,r)=>Math.max(n,r.tier),0);}
  function canCraft(s,recipe){return !!recipe&&!s.owned.includes(recipe.id)&&s.stars>=recipe.unlockStars&&Object.entries(recipe.cost).every(([k,n])=>s[k]>=n);}
  function buyCraft(s,recipe){if(!canCraft(s,recipe))return false;for(const [k,n]of Object.entries(recipe.cost))s[k]-=n;s.owned.push(recipe.id);s.crafted++;return true;}
  function record(s,word,result,content){
    const independent=!!result.listenPlayed&&!result.guided&&!result.hints&&!result.listenErrors&&!result.spellErrors&&!result.voiceFallback&&!result.spellModeled;
    const recallIndependent=!result.guided&&!result.spellModeled&&!result.hints&&!result.spellErrors&&result.mode!=='gap';
    const r=s.words[word.id]||{attempts:0,correct:0,independent:0,recallIndependent:0,assisted:0,hints:0,listenErrors:0,spellErrors:0,dueAt:0,lastRound:0,firstListenCorrect:0,fullIndependent:0};
    r.attempts++;r.correct++;r.hints+=result.hints||0;r.listenErrors+=result.listenErrors||0;r.spellErrors+=result.spellErrors||0;if(result.listenPlayed&&!result.listenErrors&&!result.guided&&!result.voiceFallback&&!result.listenHadHelp)r.firstListenCorrect++;
    if(recallIndependent){r.recallIndependent=(r.recallIndependent||0)+1;s.spellingIndependent=(s.spellingIndependent||0)+1;}
    if(independent){r.independent++;s.independent++;if(result.mode!=='gap')r.fullIndependent++;}else{r.assisted++;s.assisted++;}
    const reward=35+(independent?20:0)+word.level*5+tier(s,content,'weapon')*2+tier(s,content,'pet')*3;
    s.score+=reward;s.stars++;s.round++;r.lastRound=s.round;r.dueAt=s.round+(independent?Math.min(30,5+r.independent*5):3);s.words[word.id]=r;
    s.recent=[...s.recent.filter(x=>x!==word.id),word.id].slice(-8);s.lastLangCount=s.lastLang===word.lang?s.lastLangCount+1:1;s.lastLang=word.lang;
    s.history.push({wordId:word.id,lang:word.lang,independent,hints:result.hints||0,listenErrors:result.listenErrors||0,spellErrors:result.spellErrors||0,mode:result.mode||'spell',at:new Date().toISOString(),round:s.round});s.history=s.history.slice(-120);
    return {independent,recallIndependent,reward};
  }
  function metrics(s){return {kills:s.kills,crafted:s.crafted,independent:s.independent,learned:Object.values(s.words).filter(w=>w.fullIndependent>=2).length,builds:s.builds.length,score:s.score,bosses:s.bosses};}
  root.WordcraftRules={VERSION,fresh,normalize,shuffle,level,matchesFocus,pickWord,tier,canCraft,buyCraft,record,metrics};
})(typeof window!=='undefined'?window:globalThis);
