import {readFile, writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const context=vm.createContext({window:{}});
for(const file of ['content-th-daily.js','content-en-daily.js','content.js','combat-content.js','speech-manifest.js']) {
  vm.runInContext(await readFile(new URL('../wordcraft/'+file,import.meta.url),'utf8'),context,{filename:file});
}
const C=context.window.WORDCRAFT_CONTENT;
if(C.words.length!==800||(!process.argv.includes('--partial')&&C.sentences.length!==200))throw new Error('Expected the complete 1,000-item curriculum');
const rows=new Map();
function add(lang,text){if(!text)return;const normalized=text.trim().normalize('NFC');rows.set(lang+'|'+normalized,{lang,text:normalized});}
for(const word of C.words){add(word.lang,word.say||word.word);add(word.lang,word.example);}
for(const sentence of C.sentences)add(sentence.lang,sentence.text);
// Preserve spoken game instructions and encouragement already used in the UI.
for(const key of Object.keys(context.window.WORDCRAFT_SPEECH||{})){
  const at=key.indexOf('|');add(key.slice(0,at),key.slice(at+1));
}
const combat=context.window.WordcraftCombatContent;
if(combat?.questions?.length!==104)throw new Error('Expected 104 read-along questions from 52 lessons');
for(const question of combat.questions){
 for(const text of [question.prompt,...question.choices,question.hint,question.explanation,...question.readingChunks])add('th',text);
}
add('th','หนู');
const result=[...rows.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,value])=>value);
await writeFile(new URL('./wordcraft-speech-corpus.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log('Exported',result.length,'unique exact-language speech texts for',C.words.length+C.sentences.length,'learning items and examples.');
