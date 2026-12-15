// 内容审计：HTML 标签闭合、答案位置分布、AI 腔用词、篇幅。用法：node tests/audit-content.js
const fs=require('fs'),path=require('path');
global.window={};
for(const f of ['plan','project','days','visuals']) require(path.join(process.cwd(),'web/data')+'/'+f+'.js');
for(const f of fs.readdirSync('web/data/days').filter(f=>/^w\d\d\.js$/.test(f))) require(path.join(process.cwd(),'web/data/days')+'/'+f);
const {DAYS,VISUALS,PLAN}=window;
const VOID=new Set(['br','hr','img','input','meta','link','wbr']);
function balance(h){const st=[];const re=/<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g;let m,bad=[];
 const s=h.replace(/<pre[\s\S]*?<\/pre>/g,'<pre></pre>');
 while((m=re.exec(s))){const t=m[1].toLowerCase();if(VOID.has(t)||m[2])continue;
  if(m[0][1]==='/'){if(st.at(-1)===t)st.pop();else{bad.push('</'+t+'> 期望 </'+(st.at(-1)||'无')+'>');if(st.includes(t)){while(st.pop()!==t);}}}else st.push(t);}
 if(st.length)bad.push('未闭合:'+st.join(','));return bad;}
const issues=[];const pos=[0,0,0,0,0],raw=[0,0,0,0,0];let qn=0;const ai=/赋能|抓手|深入探讨|让我们|总而言之|值得注意的是|毋庸置疑|不言而喻|助力|闭环思维/g;const aiHits={};
// 和 web/app.js 完全相同的确定性打乱，统计用户实际看到的正确答案位置
function perm(n,i,len){let seed=(n*2654435761+i*40503+97)>>>0;const rnd=()=>((seed=(Math.imul(seed,1103515245)+12345)>>>0)/4294967296);const p=[...Array(len).keys()];for(let k=len-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[p[k],p[j]]=[p[j],p[k]];}return p;}
const stats={theory:[],vis:[]};
for(const n of Object.keys(DAYS).map(Number)){const L=DAYS[n],V=VISUALS[n];
 for(const [k,h] of [['theory',L.theory],['task',L.task],['visual',V]]){const b=balance(h);if(b.length)issues.push(`D${n} ${k}: ${b.slice(0,2).join('; ')}`);}
 L.quiz.forEach((q,i)=>{raw[q.ans]++;pos[perm(n,i,q.opts.length).indexOf(q.ans)]++;qn++;});
 const txt=L.theory+L.task+V+JSON.stringify(L.quiz)+L.goal+L.why;let m;while((m=ai.exec(txt)))aiHits[m[0]]=(aiHits[m[0]]||0)+1;
 stats.theory.push(L.theory.replace(/<[^>]+>/g,'').length);stats.vis.push(V.length);
 if(/\[object Object\]|>NaN<|>undefined</.test(L.theory+V+L.task))issues.push(`D${n}: 出现渲染残留`);
}
const avg=a=>Math.round(a.reduce((x,y)=>x+y,0)/a.length);
console.log('HTML 结构问题',issues.length);issues.slice(0,30).forEach(i=>console.log('  '+i));
console.log('题目总数',qn,'网页打乱后正确位置',pos.map((c,i)=>`${'ABCDE'[i]}:${c}`).join(' '));
console.log('题库原始下标（仅供内容作者参考）',raw.map((c,i)=>`${'ABCDE'[i]}:${c}`).join(' '));
console.log('AI 腔用词',aiHits);
console.log('讲解平均字数',avg(stats.theory),'最短',Math.min(...stats.theory),'大图平均字符',avg(stats.vis));
const short=stats.theory.map((v,i)=>[i+1,v]).filter(x=>x[1]<300);console.log('讲解少于300字的天',short.map(x=>x[0]).join(',')||'无');
if(issues.length)process.exit(1);
