// For affiliates: signing in on the Sign in page, and their own page with link, sales and payouts. The pass our service gives stays in this browser for 30 days.
;(()=>{
  const KEY='void-affiliate',pass={get:()=>{try{return localStorage.getItem(KEY)}catch{return null}},set:v=>{try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch{}}}
  const root=$('#affiliate'),api=(root||$('#affiliates')).dataset.api
  async function ask(what,body){      // sent as plain text, so the browser needs no extra question first
    let r,d
    try{r=await fetch(api+'/affiliate/'+what,{method:'POST',body:JSON.stringify(body)});d=await r.json()}catch{throw Error('Couldn’t reach our server. Check your internet and try again.')}
    if(d.error)throw Object.assign(Error(d.error),{out:r.status===401})
    return d
  }
  if(!root){
    const form=$('#affiliate-form'),code=$('#code'),word=$('#password'),error=$('#affiliate-error'),go=form.querySelector('button')
    const known=()=>{if(location.hash==='#affiliates'&&pass.get())location.replace('/affiliates/')}
    known();addEventListener('hashchange',known)
    const say=(t,at)=>{error.textContent=t;error.hidden=!t;for(const i of [code,word])i.setAttribute('aria-invalid',String(!!t&&(!at||at===i)));if(t)(at||code).focus()}
    code.oninput=word.oninput=()=>{if(!error.hidden)say('')}
    form.onsubmit=async e=>{
      e.preventDefault()
      if(!code.value.trim())return say('Enter your affiliate code.',code)
      if(!word.value.trim())return say('Enter your password.',word)
      go.disabled=true
      try{const d=await ask('in',{code:code.value,password:word.value});pass.set(d.pass);if(!pass.get())throw Error('Your browser is blocking storage for this site, so you can’t stay signed in.');location.href='/affiliates/'}
      catch(x){say(x.message);go.disabled=false}
    }
    return
  }
  const out=()=>{pass.set(null);location.replace('/signin/#affiliates')}
  const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
  const money=c=>'$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),day=t=>new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
  const STATE={new:()=>'New, being counted',waiting:l=>'Clears '+day(l.ready),ready:()=>'Cleared',returned:()=>'Money went back',check:()=>'We’re checking it'}
  const list=(box,rows,none)=>box.replaceChildren(...(rows.length?rows:[el('p',none)]))
  const row=(when,...rest)=>{const r=el('div',null,'receipt'),t=el('time',day(when));r.append(t,...rest);return r}
  function show(d){
    $('#hello').textContent='Hi, '+d.name.split(' ')[0]
    $('#state').textContent=d.off?'Your link is stopped, so new customers don’t count. Customers you already sent still do.':'You earn '+d.rate+'% of what each new customer pays in their first 12 months.'
    $('#link').value=d.link.replace('https://','')
    $('#owed').textContent=money(Math.max(0,d.owed));$('#waiting').textContent=money(d.waiting);$('#paid').textContent=money(d.paid);$('#customers').textContent=d.customers
    $('#clicks').textContent=d.clicks??'';$('#clicks').parentElement.hidden=d.clicks===null
    $('#minus').hidden=d.owed>=0;$('#minus').textContent='A customer got their money back after we paid you, so '+money(-d.owed)+' comes off your next payout.'
    list($('#sales'),d.lines.slice(0,60).map(l=>row(l.at,el('span',l.plan),el('span',STATE[l.state](l),'mut'),el('b',l.cut===null?'':money(l.cut)))),'No sales yet. They show up here soon after someone buys.')
    if(d.lines.length>60)$('#sales').append(el('p','These are the newest 60. The totals count all '+d.lines.length+'.','fine'))
    list($('#payouts'),d.payouts.map(p=>row(p.ts,el('span','Payout'),el('span'),el('b',money(p.cents)))),'Nothing paid out yet. We send what has cleared about once a month.')
    $('#mine').hidden=false
  }
  async function load(turn=0,from=0){
    if(!pass.get())return out()
    $('#again').hidden=true
    try{const d=await ask('data',{pass:pass.get(),from});show(d);if(d.next&&turn<3)load(turn+1,d.next)}
    catch(x){if(x.out)return out();if(turn)return;$('#state').textContent=x.message;$('#again').hidden=false}
  }
  const copy=(button,text)=>button.onclick=async()=>{const was='Copy';try{await navigator.clipboard.writeText(text());button.textContent='Copied'}catch{button.textContent='Couldn’t copy'}setTimeout(()=>button.textContent=was,2500)}
  copy($('#copy-link'),()=>'https://'+$('#link').value);copy($('#copy-words'),()=>$('#words').textContent)
  $('#leave').onclick=out;$('#again').onclick=()=>load();load()
})()
