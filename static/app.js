'use strict'
const $=s=>document.querySelector(s),main=$('main')
let S,page='home',next='write',edit={},topic='College life',goal='Just listen',query='',result=null
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const paths={write:'M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4 M13 20h8',book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',people:'M15 21v-2a6 5 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q6 3 0 7M18 15q4 1 4 6',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 15v2',arrow:'M4 12h16m-6-6 6 6-6 6',spark:'M12 2Q13 11 22 12 13 13 12 22 11 13 2 12 11 11 12 2'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
const b=(label,to,cls='quiet',id='')=>'<button type="button" class="'+cls+'" data-to="'+to+'" data-id="'+id+'">'+label+'</button>'
const link=(label,to)=>b(label,to,page===to?'active':'quiet')
const field=(label,name,value='',max=100,required=true)=>'<label>'+label+(max>100?'<textarea name="'+name+'" maxlength="'+max+'" '+(required?'required':'')+'>'+esc(value)+'</textarea>':'<input name="'+name+'" maxlength="'+max+'" value="'+esc(value)+'" '+(required?'required':'')+'>')+'</label>'
const check=(label,name,required=false,on=false)=>'<label class="check"><input type="checkbox" name="'+name+'" '+(required?'required ':'')+(on?' checked':'')+'>'+label+'</label>'
const select=(label,name,list,val)=>'<label>'+label+'<select name="'+name+'">'+list.map(x=>'<option '+(x===val?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'
const form=(a,html,label,id='')=>'<form data-action="'+a+'" data-id="'+id+'">'+html+'<button class="primary">'+label+'</button></form>'
const prefs=(t=topic,g=goal)=>'<div class="row">'+select('Topic','topic',S.topics,t)+select('What support would help?','goal',S.goals,g)+'</div>'
const title=(t,p='')=>'<h1>'+t+'</h1><p>'+p+'</p>'
const privacy='Leave out names, contact details, links and anything that could identify someone.'
const help=()=>'<aside>In immediate danger in India? Call <a href="tel:112">112</a>.'+(S.line?' For mental health support, call Tele-MANAS at <a href="tel:14416">14416</a>.':'')+' Elsewhere, contact local emergency services. This pilot is not monitored live. A response is never guaranteed.</aside>'
function home(){
return '<section class="hero"><canvas aria-hidden="true"></canvas><div class="copy"><small>'+icon('spark')+' STUDENT PEER SUPPORT</small><h1>Real people.<br>Shared experience.<br><em>A way forward.</em></h1><p>Talk to students who’ve been through something similar. Share at your own pace, without using your real name.</p><div class="actions">'+b('Get started '+icon('arrow'),'write','primary')+b('How it works','how','outline')+'</div><div class="note">'+icon('lock')+' Private by default &nbsp; · &nbsp; 18+ student pilot</div></div></section><section class="cards">'+[['write','Express yourself','Put your thoughts into words in a private space.'],['book','Read experiences','Explore what helped other students through tough times.'],['people','Find a peer','Connect with someone who understands your situation.']].map(([k,t,p])=>b('<span>'+icon(k)+'</span>'+icon('arrow')+'<strong>'+t+'</strong><span>'+p+'</span>',k,'card')).join('')+'</section>'}
const storyFields={helped:'What helped?',unhelpful:'What didn’t help?',lesson:'What did you learn?',boundaries:'What boundaries matter to you?'}
function writer(){
let e=edit,x=JSON.parse(e.extra||'{}'),story=e.kind==='story',reply=e.kind==='reply'
return title(story?'Share an experience':reply?'Reply to the group':'Express yourself',privacy)+form('entry', (reply?'':prefs(e.topic,e.goal)+field('Title','title',e.title))+field(story?'What happened?':'What’s on your mind?','body',e.body,2000)+(story?Object.entries(storyFields).map(([k,l])=>field(l,k,x[k],600)).join(''):'')+(reply?'':field('Institution (optional, always private)','campus',e.campus,80,false)+select('Who can see this?','visibility',['private','community'],e.visibility))+'<p>Review your words before submitting. Community posts go to moderators first. Editing a post removes it from view until reviewed again.</p>'+check('I agree to share this with the community under my alias. Required for community posts only.','consent',reply)+(story?check('Allow my “What helped” excerpt to be sent to OpenAI for the guide after approval.','ai'):''),'Save '+(story?'experience':reply?'reply':'entry'),e.id)}
function body(e){
return '<small>'+esc(e.topic)+' · '+esc(e.status||e.alias)+'</small><h2>'+esc(e.title)+'</h2><p>'+esc(e.body)+'</p>'+Object.entries(JSON.parse(e.extra||'{}')).map(([k,v])=>'<strong>'+storyFields[k]+'</strong><p>'+esc(v)+'</p>').join('')}
function screen(){
switch(page){
case 'home':return home()
case 'join':return title('Your own space','We generate a public alias and a private sign-in key. No email needed. Your account is pseudonymous. Use only fictional details during testing.')+form('join',check('I’m 18 or older and agree to the community guidelines.','adult',true)+b('Read guidelines','rules'),'Create my space')+b('Already have a key? Sign in','login')
case 'login':return title('Welcome back')+form('login','<label>Private sign-in key<input type="password" autocomplete="current-password" name="key" required></label>','Sign in')
case 'key':return title('Save your private key','Store this in a password manager. Anyone with this key can access your account. It cannot be recovered.')+'<code>'+esc(result.key)+'</code>'+b('I saved it. Continue','continue','primary')
case 'write':return writer()
case 'mine':return title('My space',esc(S.me.alias))+b('New entry','write','primary')+(S.mine.map(e=>'<article>'+body(e)+b('Edit','edit','outline',e.id)+b('Delete','delete-entry','quiet',e.id)+'</article>').join('')||'<p>Your private entries will appear here.</p>')+account()
case 'how':return title('How it works','Create a private space with a generated alias. Write privately or send a post for review. Choose a topic and the kind of support you want. A peer must accept before either of you can send messages.')+b('Get started','write','primary')
case 'privacy':return title('Privacy','Your alias hides your name from peers. It does not make you untraceable. Local operators can access stored data. Private entries and campus details stay out of community feeds and AI requests. Reported messages can be reviewed. Activity counts use a browser cookie and account events. Delete your account in My space. Backups may persist up to 30 days under the pilot policy.')
case 'rules':return title('Community guidelines',privacy+' Listen first. Ask before giving suggestions. Respect boundaries and keep shared stories confidential. No harassment, graphic content, medical instructions or requests to meet off-platform. Report concerns and block unwanted contact. Moderators can reject posts or suspend accounts. Appeal in My space.')
default:return more()
}}
function render(){
let u=S.me
$('header').innerHTML=b('<i></i>Waynexora','home','logo')+'<nav>'+(u?link('Write','write'):link('How it works','how'))+link('Experiences','book')+link('Find a peer','people')+link('Communities','groups')+(u?link('Chat','chat')+link('Guide','guide'):'')+'</nav><div>'+(u?b('My space','mine','outline'):b('Sign in','login')+b('Join pilot','join','primary'))+'</div>'
$('footer').innerHTML=b('Privacy','privacy')+b('Guidelines','rules')+b('Urgent help','help')+(u?b('Feedback','feedback')+b('Sign out','logout')+(u.role!=='member'?b('Review','review'):''):'')
main.className=page==='home'?'':'inner'
main.innerHTML=u?.suspended?title('Account suspended')+account():page==='help'?help():screen()
if($('canvas'))orbit($('canvas'))
}
function notice(msg=''){$('#notice').textContent=msg}
async function api(a,d){
let r=await fetch('/api/'+a,d?{method:'POST',headers:{'X-Waynexora':'1','Content-Type':'application/json'},body:JSON.stringify(d)}:{}),out=await r.json()
if(!r.ok)throw Error(out.error||'Please try again.')
return out}
function go(to){
notice()
if(!S.me&&!['home','join','login','how','rules','privacy','help','book'].includes(to)){next=to;to='join'}
page=to;render();main.focus({preventScroll:true});window.scrollTo(0,0)}
async function load(to){
S=await api('state');go(to)}
async function send(a,d){
let r=await api(a,d)
result=r
await load(({join:'key',login:'mine',entry:'mine',logout:'home','delete-account':'home',request:'chat',guide:'guide'})[a]||page)
if(r.urgent){main.insertAdjacentHTML('afterbegin',help())}
else if(!['join','login','logout','guide','delete-account'].includes(a))notice('Saved.')}
document.addEventListener('click',async ev=>{
let el=ev.target.closest('[data-to]');if(!el)return
let a=el.dataset.to,id=Number(el.dataset.id)
try{
if(a==='continue'){result=null;return go(next)}
if(a==='edit'){edit=S.mine.find(x=>x.id===id);return go('write')}
if(a==='write')edit={}
if(a==='logout')return await send(a,{})
if(a.startsWith('delete-')){if(confirm('Permanently delete this and associated data?'))await send(a,{id,confirm:true});return}
if(await special(a,id))return
go(a)
}catch(e){notice(e.message)}})
document.addEventListener('submit',async ev=>{
ev.preventDefault()
let f=ev.target,a=f.dataset.action,d=Object.fromEntries(new FormData(f))
for(let c of f.querySelectorAll('[type=checkbox]'))d[c.name]=c.checked
if(f.dataset.id)d.id=Number(f.dataset.id)
if(a==='entry'){d.kind=edit.kind||'problem';if(d.kind==='reply')Object.assign(d,{parent:edit.parent,visibility:'community',title:'Reply',topic:edit.topic,goal})}
let submit=f.querySelector('button.primary');submit.disabled=true;notice('Working…')
try{if(a==='filter'){topic=d.topic;goal=d.goal||goal;query=d.query||'';return go(page)}
await send(a,d)}catch(e){notice(e.message)}finally{submit.disabled=false}})
load('home').catch(()=>notice('Unable to load your space. Refresh to try again.'))
function special(){return false}function account(){return b('Delete account','delete-account')}
