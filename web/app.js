const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const logo=`<svg class="logo" viewBox="0 0 40 40" fill="none"><path d="M20 3 34 8v11c0 9-6 15-14 18C12 34 6 28 6 19V8l14-5Z" stroke="#8ce1bd" stroke-width="2"/><path d="M20 10c-8 4-9 12-2 17 8-4 10-12 2-17Z" fill="#8ce1bd"/><path d="m14 20 4 4 8-9" stroke="#163c34" stroke-width="2" stroke-linecap="round"/></svg>`;
let state={role:null,selected:'TM-0001',cases:[],filter:'All',query:'',tab:'Overview',dark:localStorage.getItem('trustmint_theme')!=='light',lang:'English',chat:[],modal:null,revision:0,lastSync:null,online:false,pollBusy:false};
const t=(en,hi,mr)=>state.lang==='हिंदी'?hi:state.lang==='मराठी'?mr:en;
const API_BASE=location.port==='5500'?'http://127.0.0.1:8000':'';
function cash(n){return '₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0})}
function getCase(id=state.selected){return state.cases.find(x=>x.id===id)||state.cases[0]}
function toast(s){let e=document.createElement('div');e.className='toast';e.textContent=s;document.body.appendChild(e);setTimeout(()=>e.remove(),3600)}
function topbar(){return `<header class="topbar wrap"><div class="brand">${logo}<span>TRUST<em>MINT</em></span></div><div class="top-actions"><span class="status ${state.online?'':'offline'}" id="landing-sync"><i class="dot"></i><span>${state.online?'LIVE · UPDATED JUST NOW':'DEMO · CONNECTING'}</span></span><select class="select" id="lang"><option ${state.lang==='English'?'selected':''}>English</option><option ${state.lang==='हिंदी'?'selected':''}>हिंदी</option><option ${state.lang==='मराठी'?'selected':''}>मराठी</option></select><button class="btn small" id="theme-landing">${state.dark?'☼ Light':'☾ Dark'}</button><button class="btn small" id="login">Sign in</button></div></header>`}
function landing(){return `${topbar()}<main class="wrap landing"><section class="hero"><div><span class="eyebrow">A kinder way to recover</span><h1>Building trust.<br><span style="color:var(--mint)">Simplifying</span> recovery.</h1><p>One shared case record for banks, field teams and borrowers. Clear priorities for lenders. Respect, transparency and a path forward for every person.</p><div class="cta"><button class="btn primary" id="try">Try the live demo ↗</button><button class="btn" onclick="document.querySelector('#how').scrollIntoView({behavior:'smooth'})">Explore the platform</button></div><p class="notice">Synthetic demo · Simulated messaging &amp; payments · No real borrower data</p></div><div class="hero-art"><div class="orb"></div><svg class="shield" viewBox="0 0 100 110" fill="none"><path d="M50 8 84 20v28c0 24-14 41-34 52C30 89 16 72 16 48V20L50 8Z" stroke="currentColor" stroke-width="5"/><path d="m33 53 12 12 25-28" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg><div class="floatcard fc1">ILLUSTRATIVE SAMPLE<b>Synthetic portfolio</b></div><div class="floatcard fc2"><span class="tag high">HIGH PRIORITY</span><b>TM-0042</b></div><div class="floatcard fc3">CASE UPDATED<b>Payment confirmed ✓</b></div><div class="floatcard fc4">AI GUIDANCE<b>Digital first · Human reviewed</b></div></div></section><section id="how" class="story"><div class="sectionhead"><div><span class="eyebrow">From fragmented to coordinated</span><h2 style="margin-top:9px">One case. One trail. Full visibility.</h2></div><p>Replace scattered sheets and disconnected visits with a shared, real-time record across every recovery channel.</p></div><div class="pillars"><article class="tile"><div class="icon">⌕</div><h3>Prioritise with context</h3><p>Every case has a transparent risk score, clear reasons and a next step. Digital self-cure comes before an unnecessary visit.</p></article><article class="tile"><div class="icon">◎</div><h3>Equip every field team</h3><p>A mobile-first worklist with case history, city-tagged simulated visits, borrower notes and safe follow-up tracking.</p></article><article class="tile"><div class="icon">♡</div><h3>Make recovery humane</h3><p>Borrowers see exactly what is due, review every contact and ask for support in a language that feels familiar.</p></article></div><div class="flow"><span>Bank &amp; NBFC</span><i>→</i><span>Shared case record</span><i>→</i><span>AI + human review</span><i>→</i><span>Agent / digital</span><i>→</i><span>Borrower</span></div></section><section class="features"><div class="sectionhead"><div><span class="eyebrow">Made for responsible recovery</span><h2 style="margin-top:9px">The whole picture, in one place.</h2></div></div><div class="featuregrid"><article class="tile"><div class="icon">◷</div><h3>Fair contact limits</h3><p>Quiet hours, consent checks, duplicate prevention and weekly frequency caps.</p></article><article class="tile"><div class="icon">⌖</div><h3>Field visibility</h3><p>Agent assignments come from synthetic cases; visit records use city tags and no live GPS.</p></article><article class="tile"><div class="icon">↗</div><h3>Verified outcomes</h3><p>Payments only close a case after confirmation. Promises and broken commitments stay visible.</p></article><article class="tile"><div class="icon">文</div><h3>Local language</h3><p>Reminder copy and the assistant greeting preview English, Hindi and Marathi; the rest of this prototype is in English.</p></article></div></section><footer class="footer"><span>© 2026 TRUSTMINT · Quasar 5.0 · Team Veloura</span><span>Demo only. All names and records are synthetic.</span></footer></main>`}
function signIn(){return `<div class="login"><div class="login-left"><div class="brand">${logo}<span>TRUST<em>MINT</em></span></div><div class="loginbox"><span class="eyebrow">Welcome to the demo</span><h2 style="font-size:34px;margin:12px 0">Choose your view.</h2><p class="muted">Explore one shared recovery journey from every side.</p><div class="rolelist"><button class="role" data-role="Manager"><span>📊 <b>Manager</b><small>Portfolio, allocation &amp; compliance</small></span><span>↗</span></button><button class="role" data-role="Agent"><span>⌖ <b>Field agent</b><small>Prioritised mobile worklist</small></span><span>↗</span></button><button class="role" data-role="Borrower"><span>♡ <b>Borrower</b><small>Clear dues &amp; repayment support</small></span><span>↗</span></button></div><button class="btn ghost" id="back">← Back to home</button></div><p class="notice">All data is fictional. Payments and contact channels are simulated.</p></div><div class="login-right"><div style="max-width:420px"><div class="eyebrow">TRUSTMINT · TRUSTED RECOVERY</div><h2 style="font-size:42px;margin:18px 0">Good recovery starts with a better conversation.</h2><p class="muted" style="line-height:1.7">Bring banks, field teams and borrowers together with clarity, accountability and respect at every step.</p><div class="flow" style="flex-wrap:wrap;justify-content:flex-start;margin-top:30px"><span>Consent first</span><span>Human reviewed</span><span>Fully auditable</span></div></div></div></div>`}
function sidebar(){let items=state.role==='Manager'?[['◫','Overview'],['⌕','Case queue'],['✉','Reminders'],['⌖','Agent map'],['◷','Compliance'],['✧','AI insights']]:state.role==='Agent'?[['⌖','My worklist'],['▤','Case history'],['♙','My progress']]:[['♡','My account'],['▤','Payment history'],['◷','Contact history'],['?','Get support']];return `<aside class="sidebar"><div class="sidebrand brand">${logo}<span>TRUST<em>MINT</em></span></div><div class="navlabel">WORKSPACE</div>${items.map((it,i)=>`<button class="navbtn ${state.tab===it[1]?'active':''}" data-tab="${it[1]}"><span>${it[0]}</span>${it[1]}</button>`).join('')}<div class="sidebottom"><div class="panel" style="padding:13px"><div class="eyebrow">Fair practice</div><p class="notice">Respectful contact. Clear records. Support when you need it.</p></div><button class="navbtn" id="switch">⇄ Switch demo role</button></div></aside>`}
function nav(){let items=state.role==='Manager'?[['◫','Overview','Overview'],['⌕','Queue','Case queue'],['✉','Remind','Reminders'],['◷','Audit','Compliance']]:state.role==='Agent'?[['⌖','Worklist','My worklist'],['▤','History','Case history'],['♙','Progress','My progress'],['◷','Audit','History']]:[['♡','Account','My account'],['▤','Payments','Payment history'],['◷','Contacts','Contact history'],['?','Support','Get support']];return items.map(([ic,txt,tab])=>`<button class="navbtn ${state.tab===tab?'active':''}" data-tab="${tab}"><span>${ic}</span>${txt}</button>`).join('')}
function head(){return `<div class="mainhead"><div><b>${state.role==='Manager'?'Portfolio workspace':state.role==='Agent'?'Field operations':'My account'}</b><div class="notice">${state.role==='Borrower'?'Your information, clearly explained':'Mumbai region · Shared live portfolio'}</div></div><div class="profile"><span class="status ${state.online?'':'offline'}" id="sync-indicator"><i class="dot"></i><span id="sync-copy">${state.online?'Live · checked just now':'Connecting…'}</span></span><button class="btn small" id="theme-toggle">${state.dark?'☼ Light':'☾ Dark'}</button><button class="btn small" id="logout">Sign out</button><div class="avatar">${state.role==='Manager'?'MV':state.role==='Agent'?'AD':'AM'}</div></div></div>`}
function riskbar(){let counts=['High','Watch','Low'].map(b=>state.cases.filter(c=>c.band===b).length),total=state.cases.length||1;return `<div class="stackbar">${counts.map((x,i)=>`<i style="width:${x/total*100}%"></i>`).join('')}</div><div class="legend"><span><i class="swatch coral"></i>High ${counts[0]}</span><span><i class="swatch amber"></i>Watch ${counts[1]}</span><span><i class="swatch"></i>Low ${counts[2]}</span></div>`}
function explain(x){let max=Math.max(1,...x.factors.map(f=>f.value));return `<div class="barrows">${x.factors.map(f=>`<div class="barrow" style="grid-template-columns:116px 1fr 32px"><span>${f.name}</span><div class="barbg"><div class="barfill" style="width:${Math.min(100,f.value/max*100)}%;background:${x.band==='High'?'var(--coral)':x.band==='Watch'?'var(--amber)':'var(--mint)'}"></div></div><b>${Math.round(f.value)}</b></div>`).join('')}</div>`}
function timeline(x,borrower=false){let ev=x.timeline||[];return `<div class="timeline">${ev.slice(0,8).map(e=>`<div class="event"><i class="eventdot"></i><div><b>${esc(e.kind)} · ${esc(e.channel)}</b><p>${esc(e.note)}</p><p>${borrower?'TRUSTMINT team':esc(e.actor)} · ${new Date(e.created).toLocaleString()}</p></div></div>`).join('')}${!ev.length?'<div class="empty">No contact yet. Your history will appear here, clearly and in one place.</div>':''}</div>`}
function caseDetail(x,asAgent=false){if(!x)return '';return `<div><section class="panel"><div class="panelhead"><div><span class="eyebrow">${x.id} · ${x.city}</span><h3 style="margin-top:6px">${esc(x.name)}</h3></div><span class="tag ${x.band.toLowerCase()}">${x.band} · ${x.score}</span></div><div class="casegrid"><div class="casevalue"><small>Outstanding</small><b>${cash(x.due)}</b></div><div class="casevalue"><small>Overdue</small><b>${x.dpd} days</b></div><div class="casevalue"><small>Missed EMIs</small><b>${x.missed}</b></div><div class="casevalue"><small>Assigned to</small><b>${x.agent||'Unassigned'}</b></div></div><h3 style="font-size:13px;margin-bottom:11px">Why this score</h3>${explain(x)}<p class="notice">${x.factors[0].name} contributes most to the score. This guidance supports a human decision and never changes a borrower's terms.</p><div style="padding:11px;background:#8ce1bd0c;border-radius:12px;margin-top:12px"><span class="eyebrow">Suggested action · human review</span><p style="margin:6px 0;font-size:13px">${x.action}. ${x.band==='Low'?'Try a respectful digital nudge first.':'Review the case context before acting.'}</p><div class="actionrow"><button class="btn small primary" onclick="acceptRecommendation()">Accept · send nudge</button><button class="btn small" onclick="openAction('Modify recommendation')">Modify</button><button class="btn small ghost" onclick="decision('Dismiss')">Dismiss</button></div></div><div class="actionrow">${asAgent?`<button class="btn small" onclick="logAction('Visit','Field')">⌖ Log visit</button><button class="btn small" onclick="logAction('Call','Phone')">☎ Log call</button><button class="btn small" onclick="openPromise()">＋ Promise to pay</button><button class="btn small" onclick="logAction('Digital request','App')">↗ Request digital reminder</button>`:`<button class="btn small" onclick="openAssign('${x.id}')">Assign agent</button><button class="btn small" onclick="openAction('Reminder preview')">Preview reminder</button>`}</div></section><section class="panel" style="margin-top:13px"><div class="panelhead"><h3>Shared case timeline</h3><span class="tag neutral">${x.timeline.length} events</span></div>${timeline(x)}</section></div>`}
function applyTheme(){document.documentElement.dataset.theme=state.dark?'dark':'light'}function toggleTheme(){state.dark=!state.dark;localStorage.setItem('trustmint_theme',state.dark?'dark':'light');render()}
function updateSyncDisplay(){let el=$('#sync-copy'),pill=$('#sync-indicator');let age=state.lastSync?Math.max(0,Math.floor((Date.now()-state.lastSync)/1000)):null;if(el&&pill){el.textContent=state.online?`Live · checked ${age<2?'just now':age+'s ago'}`:'Reconnecting…';pill.classList.toggle('offline',!state.online)}let landing=$('#landing-sync');if(landing){landing.querySelector('span span').textContent=state.online?`LIVE · UPDATED ${age<2?'JUST NOW':age+'S AGO'}`:'DEMO · CONNECTING';landing.classList.toggle('offline',!state.online)}}
function updateReminderPreview(){let x=getCase($('#remCase')?.value),lang=$('#remLanguage')?.value||'English',ch=$('#remChannel')?.value||'WhatsApp';if(!x)return;let msg=lang==='हिंदी'?`नमस्ते ${x.name.split(' ')[0]}, आपके खाते में ${cash(x.due)} बकाया है। यदि आपको भुगतान में सहायता चाहिए, तो हमारी टीम मदद के लिए उपलब्ध है।` :lang==='मराठी'?`नमस्कार ${x.name.split(' ')[0]}, तुमच्या खात्यावर ${cash(x.due)} बाकी आहे. परतफेडीसाठी मदत हवी असल्यास आमची टीम उपलब्ध आहे.`:`Hello ${x.name.split(' ')[0]}, ${cash(x.due)} is currently due on your account. If you need help with repayment, our team is here to support you.`;msg+=`\n\nChannel: ${ch} · This is a respectful demo reminder.`;$('#remText').value=msg}
async function sendReminderPage(){let id=$('#remCase')?.value||state.selected;state.selected=id;try{let r=await api('/api/action',{case_id:id,kind:'Reminder',channel:$('#remChannel').value,note:$('#remText').value});toast(r.message);await refresh()}catch(e){toast(e.message)}}
function openModal(title,content){state.modal=1;let d=document.createElement('div');d.className='modalback';d.id='modalback';d.innerHTML=`<div class="modal"><div class="modalhead"><h3>${title}</h3><button class="btn small" onclick="closeModal()">✕</button></div>${content}</div>`;document.body.appendChild(d)}function closeModal(){$('#modalback')?.remove();state.modal=null}
function openAssign(id=state.selected){state.selected=id;openModal('Assign case',`<p class="notice">Match workload and location. Reassignment updates the shared record.</p><label>Field agent</label><select id="assignagent"><option>Aditi</option><option>Sameer</option><option>Neha</option><option>Kunal</option><option>Riya</option><option>Irfan</option><option>Dev</option><option>Priya</option></select><button class="btn primary" onclick="assignCase()">Save assignment</button>`)}
async function assignCase(){try{let r=await api('/api/assign',{case_id:state.selected,agent:$('#assignagent').value});closeModal();toast(r.message);await refresh()}catch(e){toast(e.message)}}
function openAction(title){let x=getCase();openModal(title,`<p class="notice">Preview the respectful message before it is logged. Contact checks run on send.</p><label>Channel</label><select id="channel"><option>WhatsApp</option><option>SMS</option><option>Email</option><option>Call script</option></select><label>Message preview</label><textarea id="actionnote" rows="4">Hello ${esc(x.name.split(' ')[0])}, this is a friendly reminder that ${cash(x.due)} is currently due on your account. If you need support or a little flexibility, reply and our team will be happy to help.</textarea><button class="btn primary" onclick="logAction('Reminder',document.querySelector('#channel').value,document.querySelector('#actionnote').value)">Send simulated reminder</button>`)}
async function acceptRecommendation(){try{await api('/api/action',{case_id:getCase().id,kind:'AI recommendation accepted',channel:'Human review',note:'Accepted digital-first recommendation'});await logAction('Reminder','WhatsApp')}catch(e){toast(e.message)}}
async function savePromise(){try{let r=await api('/api/promise',{case_id:getCase().id,amount:$('#pamount').value,date:$('#pdate').value});closeModal();toast(r.message);await refresh()}catch(e){toast(e.message)}}
function openRequest(kind){let plan=kind==='Payment plan',x=getCase('TM-0001');openModal(kind==='Report conduct'?'Report inappropriate conduct':'Request repayment support',`<p class="notice">Your request goes to the manager for a human response. No fees or account terms change automatically.</p>${plan?`<label>Number of monthly instalments to discuss</label><select id="planmonths" onchange="updatePlanEstimate()"><option value="2">2 months</option><option value="3" selected>3 months</option><option value="4">4 months</option><option value="6">6 months</option></select><div id="planestimate" class="casevalue" style="margin:5px 0 13px"><small>Estimated monthly amount · for discussion only</small><b>${cash(x.due/3)}</b></div>`:''}<label>Anything you would like us to know?</label><textarea id="reqnote" rows="4" placeholder="Share a good time to contact you or any context that may help…"></textarea><button class="btn primary" onclick="sendRequest('${kind}')">Submit request</button>`)}
function updatePlanEstimate(){let n=Number($('#planmonths')?.value||3),x=getCase('TM-0001');if($('#planestimate'))$('#planestimate').innerHTML=`<small>Estimated monthly amount · for discussion only</small><b>${cash(x.due/n)}</b>`}
async function sendRequest(kind){let note=$('#reqnote')?.value.trim()||kind;if(kind==='Payment plan'){let n=Number($('#planmonths')?.value||3),x=getCase('TM-0001');note=`Borrower would like to discuss ${n} monthly payments of about ${cash(x.due/n)}. ${note}`}try{let r=await api('/api/request',{case_id:'TM-0001',kind,note});closeModal();toast(r.message);await refresh()}catch(e){toast(e.message)}}
async function duplicate(){let x=getCase();try{await api('/api/action',{case_id:x.id,kind:'Reminder',channel:'WhatsApp',note:'Demo duplicate contact attempt'});await api('/api/action',{case_id:x.id,kind:'Reminder',channel:'WhatsApp',note:'Duplicate attempt'})}catch(e){toast(e.message)}}
async function decision(d){try{await api('/api/action',{case_id:getCase().id,kind:'AI recommendation '+d,channel:'Human review',note:d+' recommendation after review'});toast('Human decision recorded: '+d);await refresh()}catch(e){toast(e.message)}}
document.addEventListener('click',e=>{if(e.target.closest('#theme-toggle,#theme-landing'))toggleTheme()});


// The no-password role picker creates a tab-scoped demo session. The API also
// enforces each session's case scope; this remains a prototype, not real auth.
state.sessionToken=sessionStorage.getItem('trustmint_session')||'';
state.detailOpen=false;
state.lastPoll=0;
state.eventSource=null;

function tmDateText(date=new Date()){
  return date.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
}
function tmDateInput(date){
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
function tmHistoryView(){
  if(state.role==='Manager')return 'compliance';
  if(state.role==='Agent')return 'activity';
  return state.tab==='Payment history'?'payments':'contacts';
}
async function api(url,body){
  const headers={};
  if(state.sessionToken)headers.Authorization='Bearer '+state.sessionToken;
  const options={headers};
  if(body!==undefined){options.method='POST';headers['Content-Type']='application/json';options.body=JSON.stringify(body)}
  try{
    const response=await fetch(API_BASE+url,options);
    const raw=await response.text();
    let result={};
    try{result=raw?JSON.parse(raw):{}}catch{throw Error('The local server returned an unreadable response.')}
    if(!response.ok)throw Error(result.reason||result.error||('Request failed ('+response.status+').'));
    return result;
  }catch(error){
    if(error instanceof TypeError)throw Error('The local demo server is not reachable. Start it with python run.py.');
    throw error;
  }
}
function trend(){
  const now=new Date(),months=[];
  for(let offset=5;offset>=0;offset--){
    const date=new Date(now.getFullYear(),now.getMonth()-offset,1);
    const amount=state.cases.reduce((sum,account)=>sum+(account.payments||[]).reduce((subtotal,payment)=>{
      const paid=new Date(payment.created);
      return subtotal+(paid.getFullYear()===date.getFullYear()&&paid.getMonth()===date.getMonth()?Number(payment.amount):0);
    },0),0);
    months.push({label:date.toLocaleDateString(undefined,{month:'short'}),amount});
  }
  const max=Math.max(1,...months.map(item=>item.amount));
  const coords=months.map((item,index)=>({x:20+index*96,y:106-(item.amount/max*82)}));
  const path=coords.map(point=>'L'+point.x+' '+point.y).join(' ');
  const points=coords.map(point=>'<circle cx="'+point.x+'" cy="'+point.y+'" r="3" fill="#d5ffe9"/>').join('');
  const labels=months.map(item=>'<span>'+esc(item.label)+'</span>').join('');
  return '<svg viewBox="0 0 520 125" style="width:100%;height:140px;margin-top:12px"><defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#8ce1bd" stop-opacity=".28"/><stop offset="1" stop-color="#8ce1bd" stop-opacity="0"/></linearGradient></defs><path d="M20 106 '+path+' L500 125 L20 125Z" fill="url(#fill)"/><path d="M20 106 '+path+'" fill="none" stroke="#8ce1bd" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+points+'</svg><div class="legend" style="justify-content:space-between">'+labels+'</div>';
}
function agentpanel(){
  const grouped={};
  state.cases.forEach(account=>{if(account.agent)grouped[account.agent]=(grouped[account.agent]||0)+1});
  const people=Object.entries(grouped).sort((a,b)=>b[1]-a[1]);
  const rows=people.length?people.map(([name,count])=>'<div class="agentrow"><div class="agentinfo"><div class="avatar">'+esc(name[0])+'</div><div><b>'+esc(name)+'</b><div class="notice">Synthetic assignment · '+count+' case'+(count===1?'':'s')+'</div></div></div><span class="tag">'+count+' cases</span></div>').join(''):'<div class="empty">No cases are assigned yet.</div>';
  return '<div class="panel"><div class="panelhead"><h3>Agent workload</h3><span class="tag neutral">From assigned cases</span></div><div class="mapbox" aria-label="Decorative synthetic activity map"><i class="pin"></i><i class="pin"></i><i class="pin"></i><i class="pin"></i></div><p class="notice">Synthetic Mumbai overview · pins are decorative and do not show live GPS.</p><div class="agentlist">'+rows+'</div></div>';
}
function queue(){
  const cases=state.cases.filter(account=>(state.filter==='All'||account.band===state.filter)&&
    (account.name+' '+account.id+' '+account.city).toLowerCase().includes(state.query.toLowerCase())).slice(0,15);
  const rows=cases.map(account=>'<tr><td class="namecell">'+esc(account.name)+'<small>'+esc(account.id)+' · '+esc(account.city)+'</small></td><td>'+cash(account.due)+'</td><td>'+account.dpd+' days</td><td><span class="tag '+account.band.toLowerCase()+'">'+account.band+' · '+account.score+'</span><small style="display:block;color:var(--muted);margin-top:4px">'+esc(account.factors[0].name)+' · '+Math.round(account.factors[0].value)+' pts</small></td><td>'+esc(account.action)+'</td><td>'+esc(account.agent||'—')+'</td><td><button class="linkbtn" data-open="'+esc(account.id)+'">Review ↗</button></td></tr>').join('');
  const requestRows=getCase()?.requests||[];
  const requestPanel='<section class="panel" style="margin-top:13px"><div class="panelhead"><h3>Borrower support requests</h3></div>'+(requestRows.length?requestRows.map(request=>'<div class="event"><i class="eventdot"></i><div><b>'+esc(request.kind)+' · '+esc(request.state)+'</b><p>'+esc(request.note)+'</p><p>'+new Date(request.created).toLocaleString()+'</p></div></div>').join(''):'<div class="empty">No support requests on this case.</div>')+'</section>';
  const detail=state.role==='Manager'&&state.detailOpen&&getCase()?'<section class="panel" style="margin-top:15px"><div class="panelhead"><h3>Case review · '+esc(getCase().id)+'</h3><button class="btn small" data-close-review>Close</button></div>'+caseDetail(getCase(),false)+requestPanel+'</section>':'';
  return '<section class="panel queue"><div class="panelhead"><div><h3>Priority case queue</h3><div class="notice">Ranked by rule-based risk and urgency · AI suggests, people decide</div></div><div class="filters"><select class="select" id="riskfilter"><option '+(state.filter==='All'?'selected':'')+'>All</option><option '+(state.filter==='High'?'selected':'')+'>High</option><option '+(state.filter==='Watch'?'selected':'')+'>Watch</option><option '+(state.filter==='Low'?'selected':'')+'>Low</option></select><input class="search" id="search" placeholder="⌕ Search name or case" value="'+esc(state.query)+'"></div></div><div class="tablewrap"><table><thead><tr><th>Borrower / case</th><th>Outstanding</th><th>Days late</th><th>Risk &amp; reason</th><th>Suggested next step</th><th>Assigned</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div></section>'+detail;
}
function tmMetric(label,value,caption){
  return '<div class="metric"><label>'+label+'</label><strong>'+value+'</strong><small>'+caption+'</small></div>';
}
function manager(){
  const accounts=state.cases;
  const due=accounts.reduce((sum,account)=>sum+Number(account.due||0),0);
  const payments=accounts.flatMap(account=>account.payments||[]);
  const current=new Date();
  const recovered=payments.filter(payment=>{const date=new Date(payment.created);return date.getFullYear()===current.getFullYear()&&date.getMonth()===current.getMonth()}).reduce((sum,payment)=>sum+Number(payment.amount),0);
  const totalRecovered=payments.reduce((sum,payment)=>sum+Number(payment.amount),0);
  const rate=due+totalRecovered?Math.round(totalRecovered/(due+totalRecovered)*100):0;
  const high=accounts.filter(account=>account.band==='High').length;
  const agents=[...new Set(accounts.map(account=>account.agent).filter(Boolean))];
  const cityMap={};
  accounts.forEach(account=>{const entry=cityMap[account.city]||(cityMap[account.city]={count:0,due:0});entry.count++;entry.due+=Number(account.due||0)});
  const cityRows=Object.entries(cityMap).sort((a,b)=>b[1].due-a[1].due).slice(0,3).map(([city,data])=>'<div class="sentcard"><b>'+data.count+'</b><small>'+esc(city)+' · '+cash(data.due)+' due</small></div>').join('');
  const channels={};
  accounts.flatMap(account=>account.timeline||[]).filter(event=>['Reminder','Call','Visit'].includes(event.kind)).forEach(event=>{channels[event.channel]=(channels[event.channel]||0)+1});
  const totalContacts=Object.values(channels).reduce((sum,count)=>sum+count,0);
  const channelRows=Object.entries(channels).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([channel,count],index)=>'<div class="barrow"><span>'+esc(channel)+'</span><div class="barbg"><div class="barfill" style="width:'+Math.round(count/Math.max(1,totalContacts)*100)+'%;'+(index===1?'background:var(--amber)':index===2?'background:var(--coral)':'')+'"></div></div><b>'+count+'</b></div>').join('');
  const active=agents.length;
  return '<div class="page-title"><div><span class="eyebrow">'+tmDateText()+'</span><h2 style="margin-top:7px">Manager workspace</h2><p>One shared synthetic portfolio · rule-based scoring, with human review.</p></div><button class="btn primary" onclick="openAssign()">＋ Assign cases</button></div><div class="metrics">'+
    tmMetric('Overdue accounts',accounts.length,'Synthetic case records')+
    tmMetric('Outstanding amount',cash(due),'Across visible portfolio')+
    tmMetric('Recovered this month',cash(recovered),'Confirmed demo payments')+
    tmMetric('Recovery rate',rate+'%','Confirmed payments ÷ original due')+
    tmMetric('Agents assigned',active,'Across current assignments')+
    '</div><div class="dashgrid"><div class="panel"><div class="panelhead"><div><h3>Confirmed collections</h3><div class="notice">Recorded demo payments · monthly totals</div></div><span class="tag">Last 6 months</span></div>'+trend()+'</div><div class="panel"><div class="panelhead"><h3>Portfolio risk mix</h3><span class="notice">'+accounts.length+' cases</span></div>'+riskbar()+'<div style="margin-top:20px;padding-top:17px;border-top:1px solid var(--line)"><div class="panelhead"><h3 style="font-size:14px">Recent contact activity</h3></div><div class="barrows">'+(channelRows||'<div class="empty">No contact activity recorded.</div>')+'</div></div></div></div><div class="dashgrid"><div class="panel"><div class="panelhead"><h3>Overdue accounts by city</h3><span class="tag neutral">Aggregated · synthetic</span></div><div class="sentiment">'+(cityRows||'<div class="empty">No city data.</div>')+'</div><p class="notice">Counts and balances are calculated from the synthetic cases shown above.</p></div>'+agentpanel()+'</div>'+queue()+'<section class="panel" style="margin-top:15px"><div class="panelhead"><div><h3>Recent audit trail</h3><div class="notice">Every saved action is recorded with a case and demo role.</div></div></div><div id="audit" class="timeline">Loading latest actions…</div></section>';
}
function agent(){
  const accounts=state.cases;
  const current=getCase();
  const visits=accounts.flatMap(account=>account.timeline||[]).filter(event=>event.kind==='Visit').length;
  const promises=accounts.filter(account=>account.promise).length;
  const recovered=accounts.flatMap(account=>account.payments||[]).reduce((sum,payment)=>sum+Number(payment.amount),0);
  const cards=accounts.map((account,index)=>'<div class="casecard '+(account.id===state.selected?'selected':'')+'" data-select="'+esc(account.id)+'"><div style="display:flex;justify-content:space-between;align-items:start"><div><span class="eyebrow">STOP '+String(index+1).padStart(2,'0')+' · '+esc(account.city)+'</span><h3 style="margin:6px 0">'+esc(account.name)+'</h3><div class="notice">'+esc(account.id)+' · '+account.dpd+' days overdue</div></div><span class="tag '+account.band.toLowerCase()+'">'+account.band+' '+account.score+'</span></div><div style="margin-top:12px;display:flex;justify-content:space-between"><span class="notice">'+esc(account.action)+'</span><b>'+cash(account.due)+'</b></div></div>').join('');
  return '<div class="page-title"><div><span class="eyebrow">'+tmDateText()+' · Mumbai demo</span><h2 style="margin-top:7px">Your agent worklist</h2><p>Assigned cases ranked by explainable risk. Location data is synthetic.</p></div><span class="tag">● Synced</span></div><div class="metrics">'+
    tmMetric('Assigned cases',accounts.length,'Only cases assigned to this demo agent')+
    tmMetric('Visits logged',visits,'From the shared case history')+
    tmMetric('Promises tracked',promises,'Recorded for assigned cases')+
    tmMetric('Recovered',cash(recovered),'Confirmed demo payments')+
    '</div><div class="agentcase" style="margin-top:15px"><div><div class="panelhead"><h3>Priority route · '+accounts.length+' cases</h3><button class="btn small" onclick="toast(\'Route planning uses synthetic case data.\')">↗ Route preview</button></div><div style="display:grid;gap:10px">'+(cards||'<div class="empty">No cases are assigned to this demo agent.</div>')+'</div></div>'+caseDetail(current,true)+'</div>';
}
function borrower(){
  const account=getCase('TM-0001');
  if(!account)return '<div class="empty">This borrower demo has no linked case.</div>';
  const principal=Math.round(account.due*.82),charges=account.due-principal;
  const firstEmi=new Date();firstEmi.setDate(firstEmi.getDate()+7);
  const secondEmi=new Date(firstEmi);secondEmi.setMonth(secondEmi.getMonth()+1);
  const emi=Math.round(account.loan/36);
  const paymentRows=(account.payments||[]).map(payment=>'<div class="event"><i class="eventdot"></i><div><b>'+(payment.amount===null?'Payment confirmed':cash(payment.amount)+' · Payment confirmed')+'</b><p>Receipt '+esc(payment.receipt)+'</p><p>'+new Date(payment.created).toLocaleString()+'</p></div></div>').join('');
  const requestRows=(account.requests||[]).map(request=>'<div class="event"><i class="eventdot"></i><div><b>'+esc(request.kind)+' · '+esc(request.state)+'</b><p>'+esc(request.note)+'</p><p>'+new Date(request.created).toLocaleString()+'</p></div></div>').join('');
  return '<div class="page-title"><div><span class="eyebrow">Personal loan · demo account</span><h2 style="margin-top:7px">Hello, '+esc(account.name.split(' ')[0])+'.</h2><p>Here is your account, clearly explained.</p></div><select class="select" id="lang2"><option '+(state.lang==='English'?'selected':'')+'>English</option><option '+(state.lang==='हिंदी'?'selected':'')+'>हिंदी</option><option '+(state.lang==='मराठी'?'selected':'')+'>मराठी</option></select></div><div class="borrowerhero"><div><span class="eyebrow">Total amount currently due</span><strong>'+cash(account.due)+'</strong><span class="notice">Loan balance '+cash(account.loan)+' · '+account.dpd+' days past due</span></div><button class="btn primary" onclick="payNow()">Pay now · demo</button></div><div class="borrowergrid"><div><section class="panel"><div class="panelhead"><h3>How we calculated your due</h3><span class="tag neutral">Plain language</span></div><div class="schedule"><div><span>Missed instalments · estimate</span><b>'+cash(principal)+'</b></div><div><span>Overdue charges · estimate</span><b>'+cash(charges)+'</b></div><div><span>Total outstanding</span><b>'+cash(account.due)+'</b></div></div><p class="notice">The split is an illustrative demo estimate. Contact support if you think the total is incorrect.</p><div class="panelhead" style="margin:20px 0 10px"><h3>Upcoming instalments · demo</h3></div><div class="schedule"><div><span>'+firstEmi.toLocaleDateString(undefined,{day:'numeric',month:'short'})+' · EMI</span><b>'+cash(emi)+'</b></div><div><span>'+secondEmi.toLocaleDateString(undefined,{day:'numeric',month:'short'})+' · EMI</span><b>'+cash(emi)+'</b></div></div></section><section class="panel" style="margin-top:13px"><div class="panelhead"><h3>Ask TRUSTMINT</h3><span class="tag">Keyword-matching demo</span></div><p class="notice">Explainable scoring now, trained model next. The assistant matches common questions to preset replies.</p><div class="chatbox" id="chat"><div class="bubble">'+(state.lang==='हिंदी'?'नमस्ते। मैं आपकी बकाया राशि और भुगतान विकल्प समझने में मदद कर सकता हूँ।':state.lang==='मराठी'?'नमस्कार. तुमची थकबाकी आणि परतफेड पर्याय समजून घेण्यास मी मदत करू शकतो.':'Hello. I can explain your due, EMI details or repayment support options using your account information.')+'</div>'+state.chat.map(message=>'<div class="bubble '+(message.who==='me'?'me':'')+'">'+esc(message.text)+'</div>').join('')+'</div><div class="chatinput"><input id="chatinput" placeholder="Ask about your due or options…"><button class="btn primary small" id="sendchat">Send</button></div></section></div><div><section class="panel"><div class="panelhead"><h3>Recent account activity</h3><span class="tag neutral">Your case only</span></div>'+timeline(account,true)+'</section><section class="panel" style="margin-top:13px"><div class="panelhead"><h3>Payment history</h3></div>'+(paymentRows?'<div class="timeline">'+paymentRows+'</div>':'<div class="empty">No confirmed payments yet. A receipt will appear here after a simulated payment.</div>')+'</section><section class="panel" style="margin-top:13px"><div class="panelhead"><h3>Your support requests</h3></div>'+(requestRows?'<div class="timeline">'+requestRows+'</div>':'<div class="empty">No requests submitted.</div>')+'</section><section class="panel" style="margin-top:13px"><div class="panelhead"><div><h3>Need a little flexibility?</h3><div class="notice">Our team can discuss options with you.</div></div></div><div class="actionrow"><button class="btn small" onclick="openRequest(\'Extension\')">Ask for extension</button><button class="btn small" onclick="openRequest(\'Payment plan\')">Payment plan</button><button class="btn small" onclick="openRequest(\'Restructuring\')">Restructuring</button></div><button class="btn small danger" style="margin-top:14px" onclick="openRequest(\'Report conduct\')">⚑ Report inappropriate conduct</button><p class="notice">This role sees only its own demo account. Messages and payments are simulated.</p></section></div></div>';
}
function remindersPage(){
  const account=getCase(),events=account?.timeline||[];
  const weekly=events.filter(event=>['Reminder','Call','Visit'].includes(event.kind)&&Date.now()-new Date(event.created).getTime()<7*864e5).length;
  const options=state.cases.slice(0,40).map(item=>'<option value="'+esc(item.id)+'" '+(item.id===account?.id?'selected':'')+'>'+esc(item.name)+' · '+esc(item.id)+'</option>').join('');
  return '<div class="page-title"><div><span class="eyebrow">Respectful digital follow-up</span><h2 style="margin-top:7px">Reminder centre</h2><p>Preview a personal message, then send through the simulated channel. Contact limits and consent are checked before saving.</p></div></div><p class="notice">Quiet hours use the laptop running the server: 8 am–7 pm local time.</p><div class="dashgrid"><section class="panel"><div class="panelhead"><h3>Message preview</h3><span class="tag neutral">Synthetic channel</span></div><label class="notice">Borrower</label><select class="select" id="remCase" style="width:100%;margin:7px 0 14px">'+options+'</select><div class="grid g2"><div><label class="notice">Channel</label><select class="select" id="remChannel" style="width:100%;margin:7px 0 14px"><option>WhatsApp</option><option>SMS</option><option>Email</option><option>Call script</option></select></div><div><label class="notice">Language</label><select class="select" id="remLanguage" style="width:100%;margin:7px 0 14px"><option>English</option><option>हिंदी</option><option>मराठी</option></select></div></div><label class="notice">Review and edit before sending</label><textarea id="remText" rows="5" style="width:100%;margin:7px 0 12px;border:1px solid var(--line);border-radius:11px;background:#122129;color:var(--text);padding:12px"></textarea><div class="actionrow"><button class="btn small primary" id="sendReminder">Send simulated reminder</button><button class="btn small" id="refreshPreview">Refresh preview</button></div><p class="notice">The manager reviews and chooses whether to send. No real message is sent.</p></section><section><div class="panel"><div class="panelhead"><h3>Contact-limit guard</h3><span class="tag '+(weekly>=3?'high':'neutral')+'">'+weekly+' / 3 this week</span></div><div class="barbg" style="height:10px"><div class="barfill" style="width:'+Math.min(100,weekly/3*100)+'%;background:'+(weekly>=3?'var(--coral)':'var(--amber)')+'"></div></div><p class="notice" style="margin-top:13px">The server blocks opted-out borrowers, contact outside 8 am–7 pm, a fourth contact in seven days, or the same channel within 24 hours.</p><p class="notice">Consent: <b style="color:'+(account?.consent?'var(--mint)':'var(--coral)')+'">'+(account?.consent?'Contact allowed':'Do not contact')+'</b></p></div><div class="panel" style="margin-top:14px"><div class="panelhead"><h3>Recent case activity</h3></div>'+timeline(account||{})+'</div></section></div>';
}
function secondary(){
  if(state.tab==='Case queue')return '<div class="page-title"><div><span class="eyebrow">Prioritised by risk and urgency</span><h2 style="margin-top:7px">Case queue</h2><p>Select a case to review score reasons, contact history and next steps.</p></div><button class="btn primary" onclick="openAssign()">＋ Assign cases</button></div>'+queue();
  if(state.tab==='Reminders')return remindersPage();
  if(state.role==='Agent'&&state.tab==='My progress'){
    const visits=state.cases.flatMap(account=>account.timeline||[]).filter(event=>event.kind==='Visit').length;
    return '<div class="page-title"><div><span class="eyebrow">Field team progress</span><h2 style="margin-top:7px">Your progress</h2><p>Outcomes and promises recorded in the shared case system.</p></div></div><div class="metrics">'+tmMetric('Assigned cases',state.cases.length,'Visible to this agent')+tmMetric('Visits logged',visits,'From case history')+tmMetric('Promises tracked',state.cases.filter(account=>account.promise).length,'Current assigned cases')+'</div>';
  }
  if(state.role==='Borrower'&&state.tab==='Get support')return '<div class="page-title"><div><span class="eyebrow">We are here to help</span><h2 style="margin-top:7px">Repayment support</h2><p>Ask the team to review a flexible option or report a concern. A person will follow up.</p></div></div><section class="panel"><div class="actionrow"><button class="btn" onclick="openRequest(\'Extension\')">Ask for extension</button><button class="btn" onclick="openRequest(\'Payment plan\')">Request a payment plan</button><button class="btn" onclick="openRequest(\'Restructuring\')">Discuss restructuring</button><button class="btn danger" onclick="openRequest(\'Report conduct\')">Report inappropriate conduct</button></div><p class="notice">Requests attach only to this demo account. No account terms change automatically.</p></section>';
  if(['Compliance','History','Contact history','Case history','Payment history'].includes(state.tab))return '<div class="page-title"><div><span class="eyebrow">One shared trail</span><h2 style="margin-top:7px">'+esc(state.tab)+'</h2><p>Loaded automatically from the cases this demo role can access.</p></div></div><section class="panel"><div id="audit" class="timeline"><div class="empty">Loading history…</div></div></section>';
  if(state.tab==='Agent map'||state.tab==='Work'||state.tab==='Cases')return '<div class="page-title"><div><span class="eyebrow">Shared recovery activity</span><h2 style="margin-top:7px">Agent workload</h2><p>Assignment counts from the synthetic portfolio.</p></div></div>'+agentpanel();
  return '<div class="page-title"><div><span class="eyebrow">Explainable, reviewed by people</span><h2 style="margin-top:7px">AI insights</h2><p>Explainable scoring now, trained model next. No automatic penalties.</p></div></div><div class="metrics">'+tmMetric('Cases scored',state.cases.length,'Visible to this role')+tmMetric('High risk',state.cases.filter(account=>account.band==='High').length,'Manual review recommended')+tmMetric('Digital-first',state.cases.filter(account=>account.action==='Digital reminder').length,'Rule-based suggestion')+tmMetric('Scoring method','Rules','No ML model in this prototype')+'</div><div class="dashgrid" style="margin-top:15px"><section class="panel"><div class="panelhead"><h3>Risk contributors</h3></div>'+riskbar()+'<p class="notice">Risk uses days late, missed EMIs, payment burden and outstanding balance. It shows the top three reasons and a suggested next step.</p></section><section class="panel"><div class="panelhead"><h3>Human review controls</h3></div><p class="notice">Accept, modify and dismiss controls record a human decision. The score is an explainable rule-based cue.</p></section></div>';
}
function app(){
  const body=state.role==='Manager'?(state.tab==='Overview'?manager():secondary()):state.role==='Agent'?(state.tab==='My worklist'?agent():secondary()):(state.tab==='My account'?borrower():secondary());
  let buttons='';
  if(state.role==='Manager')buttons='<button class="btn" onclick="highRisk()">⚑ Simulate high-risk</button><button class="btn" onclick="duplicate()">↻ Trigger blocked duplicate</button>';
  if(state.role==='Agent')buttons='<button class="btn" onclick="logAction(\'Visit\',\'Field\')">⌖ Agent logs a visit</button><button class="btn" onclick="logAction(\'Call\',\'Phone\')">☎ Agent logs a call</button>';
  if(state.role==='Borrower')buttons='<button class="btn" onclick="payNow()">₹ Simulate borrower payment</button>';
  return '<div class="app-shell">'+sidebar()+'<main class="main">'+head()+'<div class="content">'+body+'</div></main></div><div class="mobilebar">'+nav()+'</div><button class="btn demo" id="demotoggle">✦ Demo mode</button><div class="demopanel hidden" id="demopanel"><div class="eyebrow" style="margin:3px 5px 9px">Judge scenarios · synthetic only</div>'+buttons+'</div>';
}
function render(){
  applyTheme();
  document.documentElement.lang=state.lang==='English'?'en':state.lang==='हिंदी'?'hi':'mr';
  $('#app').innerHTML=state.role?app():(sessionStorage.getItem('signin')?signIn():landing());
  wire();
  if(!state.role&&!sessionStorage.getItem('signin')){
    document.querySelector('.hero > div')?.insertAdjacentHTML('afterbegin','<p class="notice" style="color:var(--mint)">Compact prototype · Python standard library + SQLite · synthetic records only</p>');
    const sampleMetric=document.querySelector('.fc1');
    if(sampleMetric)sampleMetric.innerHTML='ILLUSTRATIVE SAMPLE<b>Synthetic portfolio</b>';
    const languageCard=[...document.querySelectorAll('.featuregrid .tile')].find(card=>card.querySelector('h3')?.textContent==='Local language');
    if(languageCard){languageCard.querySelector('h3').textContent='Language preview';languageCard.querySelector('p').textContent='Reminder copy and the assistant greeting can be previewed in English, Hindi and Marathi. Other labels and assistant replies remain in English.'}
    const borrowerCopy=document.querySelector('.pillars article:last-child p');
    if(borrowerCopy)borrowerCopy.textContent='Borrowers see their own demo dues, review contacts, and request support. The language preview is limited to selected reminder copy and the assistant greeting.';
    const agentCopy=document.querySelector('.pillars article:nth-child(2) p');
    if(agentCopy)agentCopy.textContent='A mobile-first worklist with case history, city-tagged simulated visits, borrower notes and safe follow-up tracking.';
    const fieldFeature=[...document.querySelectorAll('.featuregrid .tile')].find(card=>card.querySelector('h3')?.textContent==='Field visibility');
    if(fieldFeature)fieldFeature.querySelector('p').textContent='Agent assignment counts come from the synthetic cases. Visit records use a city tag; no live GPS is collected.';
  }
  if(!state.role&&sessionStorage.getItem('signin'))document.querySelector('.loginbox')?.insertAdjacentHTML('beforeend','<p class="notice">No password is used. Role selection opens a local demo view; this is not production authentication.</p><p class="notice">Explainable scoring now, trained model next. The assistant uses keyword matching. Language preview changes reminder copy and the greeting only; other labels and replies remain English.</p>');
  const profileAvatar=document.querySelector('.profile .avatar');
  if(profileAvatar)profileAvatar.textContent=state.role==='Manager'?'M':state.role==='Agent'?'A':'B';
  const footer=document.querySelector('.footer span');
  if(footer)footer.textContent='© '+new Date().getFullYear()+' TRUSTMINT · Quasar 5.0 · Team Veloura';
  if(state.role==='Manager'&&state.tab==='Reminders')updateReminderPreview();
  if((state.role==='Manager'&&['Overview','Compliance'].includes(state.tab))||
     (state.role==='Agent'&&['History','Case history'].includes(state.tab))||
     (state.role==='Borrower'&&['Payment history','Contact history'].includes(state.tab)))loadAudit();
  updateSyncDisplay();
}
async function selectRole(role){
  try{
    const session=await api('/api/session',{role});
    state.sessionToken=session.token;
    sessionStorage.setItem('trustmint_session',state.sessionToken);
    state.role=session.role;
    state.tab=role==='Manager'?'Overview':role==='Agent'?'My worklist':'My account';
    state.selected=role==='Borrower'?'TM-0001':'';
    state.detailOpen=false;
    await refresh(true);
    if(role==='Agent'||role==='Manager')state.selected=state.cases[0]?.id||'';
    connectStream();
    render();
  }catch(error){toast(error.message)}
}
function wire(){
  $('#try')?.addEventListener('click',()=>{sessionStorage.setItem('signin','1');render()});
  $('#login')?.addEventListener('click',()=>{sessionStorage.setItem('signin','1');render()});
  $('#back')?.addEventListener('click',()=>{sessionStorage.removeItem('signin');render()});
  $('#lang')?.addEventListener('change',event=>{state.lang=event.target.value;render()});
  $('#lang2')?.addEventListener('change',event=>{state.lang=event.target.value;render()});
  document.querySelectorAll('[data-role]').forEach(button=>button.onclick=()=>selectRole(button.dataset.role));
  $('#logout')?.addEventListener('click',async()=>{try{await api('/api/session',{role:null})}catch{}state.role=null;state.sessionToken='';state.cases=[];sessionStorage.removeItem('trustmint_session');sessionStorage.setItem('signin','1');state.eventSource?.close();render()});
  $('#switch')?.addEventListener('click',()=>$('#logout')?.click());
  $('#demotoggle')?.addEventListener('click',()=>$('#demopanel')?.classList.toggle('hidden'));
  document.querySelectorAll('[data-tab]').forEach(button=>button.onclick=()=>{state.tab=button.dataset.tab;render()});
  $('#riskfilter')?.addEventListener('change',event=>{state.filter=event.target.value;render()});
  $('#search')?.addEventListener('input',event=>{state.query=event.target.value;const position=event.target.selectionStart;render();$('#search')?.focus();$('#search')?.setSelectionRange(position,position)});
  document.querySelectorAll('[data-open]').forEach(button=>button.onclick=()=>{state.selected=button.dataset.open;state.detailOpen=true;render()});
  document.querySelectorAll('[data-close-review]').forEach(button=>button.onclick=()=>{state.detailOpen=false;render()});
  document.querySelectorAll('[data-select]').forEach(button=>button.onclick=()=>{state.selected=button.dataset.select;render()});
  $('#sendchat')?.addEventListener('click',chatSend);
  $('#chatinput')?.addEventListener('keydown',event=>{if(event.key==='Enter')chatSend()});
  $('#remCase')?.addEventListener('change',event=>{state.selected=event.target.value;render()});
  $('#refreshPreview')?.addEventListener('click',updateReminderPreview);
  $('#remChannel')?.addEventListener('change',updateReminderPreview);
  $('#remLanguage')?.addEventListener('change',updateReminderPreview);
  $('#sendReminder')?.addEventListener('click',sendReminderPage);
}
async function refresh(silent=false){
  if(!state.role)return;
  try{
    const result=await api('/api/cases');
    state.cases=result.cases.sort((a,b)=>(Number(b.score)||0)-(Number(a.score)||0)||Number(b.dpd||0)-Number(a.dpd||0));
    state.revision=result.revision??state.revision;
    state.lastSync=Date.now();
    state.online=true;
    if(!silent)render();
    updateSyncDisplay();
  }catch(error){
    state.online=false;updateSyncDisplay();
    if(!silent)toast(error.message);
  }
}
async function pollChanges(){
  if(!state.role||document.visibilityState==='hidden'||state.eventSource?.readyState===1)return;
  if(Date.now()-state.lastPoll<12000)return;
  state.lastPoll=Date.now();
  try{
    const result=await api('/api/changes?since='+state.revision);
    if(result.changed){await refresh(false);toast('New activity synced to this role’s shared case view.')}
    else{state.online=true;state.lastSync=Date.now();updateSyncDisplay()}
  }catch{state.online=false;updateSyncDisplay()}
}
function connectStream(){
  state.eventSource?.close();
  if(!state.sessionToken)return;
  const url=API_BASE+'/api/stream?since='+encodeURIComponent(state.revision)+'&token='+encodeURIComponent(state.sessionToken);
  state.eventSource=new EventSource(url);
  state.eventSource.onopen=()=>{state.online=true;state.lastSync=Date.now();updateSyncDisplay()};
  state.eventSource.onmessage=async()=>{await refresh(false);toast('A change synced to the shared case record.')};
  state.eventSource.onerror=()=>{state.online=false;updateSyncDisplay()};
}
async function loadAudit(){
  const target=$('#audit');
  if(!target)return;
  try{
    const view=tmHistoryView();
    const rows=await api('/api/history?view='+encodeURIComponent(view));
    if(!Array.isArray(rows)){target.innerHTML='<div class="empty">'+esc(rows.error||'History is unavailable.')+'</div>';return}
    target.innerHTML=rows.length?rows.map(row=>{
      const title=row.action||row.kind||'Payment';
      const detail=view==='payments'?(row.amount===null?'Payment confirmed · receipt '+esc(row.receipt):cash(row.amount)+' · receipt '+esc(row.receipt)):(row.detail||row.note||'');
      const caseLabel=state.role==='Borrower'?'':(row.case_id?' · '+esc(row.case_id):'');
      const who=state.role==='Borrower'?'TRUSTMINT team':esc(row.actor||'');
      return '<div class="event"><i class="eventdot"></i><div><b>'+esc(title)+caseLabel+'</b><p>'+esc(detail)+'</p><p>'+who+' · '+new Date(row.created).toLocaleString()+'</p></div></div>';
    }).join(''):'<div class="empty">No matching activity yet. New entries appear here automatically.</div>';
  }catch(error){target.innerHTML='<div class="empty">'+esc(error.message)+'</div>'}
}
async function logAction(kind,channel='Field',note=''){
  const account=getCase();
  if(!account)return;
  try{
    const result=await api('/api/action',{case_id:account.id,kind,channel,note:note||'Follow-up recorded'});
    closeModal();toast(result.message);await refresh();
  }catch(error){toast(error.message)}
}
function openPromise(){
  const date=new Date();date.setDate(date.getDate()+7);
  openModal('Record a promise to pay','<p class="notice">Capture the agreed amount and date. Missed promises remain visible for manager follow-up.</p><label>Agreed amount</label><input id="pamount" type="number" min="0.01" max="'+getCase().due+'" step="0.01" value="'+getCase().due+'"><label>Promised payment date</label><input id="pdate" type="date" value="'+tmDateInput(date)+'"><button class="btn primary" onclick="savePromise()">Save promise</button>');
}
async function payNow(){
  const account=getCase('TM-0001');
  if(!account||Number(account.due)<=0){toast('This demo account is already paid. A receipt is available in Payment history.');return}
  if(!confirm('Demo payment only. Confirm simulated payment of '+cash(account.due)+'? No money will move.'))return;
  try{const result=await api('/api/pay',{case_id:account.id,amount:account.due});toast('Payment confirmed · receipt '+result.receipt);await refresh()}
  catch(error){toast(error.message)}
}
async function highRisk(){
  try{
    const result=await api('/api/scenario/high-risk',{});
    state.selected=result.case_id;state.detailOpen=true;
    toast(result.message);await refresh(false);
  }catch(error){toast(error.message)}
}
function chatSend(){
  const input=$('#chatinput'),message=input?.value.trim();
  if(!message)return;
  state.chat.push({who:'me',text:message});
  const account=getCase('TM-0001'),question=message.toLowerCase();
  let reply;
  if(/due|amount|owe|balance|थक|बाकी/.test(question))reply='Your current demo balance is '+cash(account.due)+'. It includes '+cash(Math.round(account.due*.82))+' in missed instalments and '+cash(Math.round(account.due*.18))+' in overdue charges. The account shows '+account.dpd+' days past due. If this does not look right, you can ask our team to review it.';
  else if(/emi|install|किस्त/.test(question)){const date=new Date();date.setDate(date.getDate()+7);reply='Your next demo EMI is about '+cash(Math.round(account.loan/36))+' on '+date.toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'})+'. These schedule details are illustrative.'}
  else if(/help|support|hardship|extension|plan|मदद|सहायता/.test(question))reply='We can ask the bank team to discuss an extension, restructuring or a partial payment plan. Use the support request buttons and a person will review it.';
  else reply='I can explain the amount due, EMI details, charges or repayment support options using your account data. If you are facing difficulty, I can connect you with the bank team for hardship support.';
  state.chat.push({who:'bot',text:reply});render();
}
async function init(){
  state.sessionToken=sessionStorage.getItem('trustmint_session')||'';
  try{
    const saved=await api('/api/session');
    if(saved.role){state.role=saved.role;await refresh(true)}
    else{state.sessionToken='';sessionStorage.removeItem('trustmint_session')}
  }catch{state.online=false}
  render();
  if(state.role)connectStream();
}

setInterval(pollChanges,1000);setInterval(updateSyncDisplay,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollChanges()});init();

