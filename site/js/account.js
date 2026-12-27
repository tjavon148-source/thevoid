// The customer's page: key, install link and billing. They get here from the link we emailed (/account/#link=...). The pass our service gives back stays in this browser for 30 days, or until they sign out.
;(()=>{
  const KEY='void-account',pass={get:()=>{try{return localStorage.getItem(KEY)}catch{return null}},set:v=>{try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch{}}}
  let link=/^#link=(.+)/.exec(location.hash)?.[1]
  if(link)history.replaceState(null,'',location.pathname)      // out of the address bar and the history at once: the link is as good as the key
  const state=$('#state'),day=s=>new Date(s+'T00:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}),isPlan=x=>x.what==='Monthly'||x.what==='Yearly'
  const about=x=>!isPlan(x)?x.key?x.what+'. It doesn’t run out.':'That payment was refunded, so the key no longer works.'
    :({active:x.what+' plan. Paid until '+day(x.until)+'.',ending:x.what+' plan, cancelled. Works until '+day(x.until)+'.',late:'Your last payment didn’t go through. Everything works for 14 days from '+day(x.until)+'. Update your card at Stripe to keep it.'})[x.state]||x.what+' plan. Ended '+day(x.until)+'. You can still read, edit and export your trades.'
  function card(x){
    const c=$('#card').content.cloneNode(true),q=s=>c.querySelector(s),key=q('input'),show=q('.show'),note=q('.fine'),usual=note.textContent
    q('.about').textContent=about(x)
    if(!x.key){q('.key').remove();const get=q('.get');get.removeAttribute('target');get.href='/pricing/';get.firstChild.data='See plans ';return c}
    if(!x.key.startsWith('VOID2.'))q('.soon')?.remove()
    key.value=x.key;key.id='key-'+x.what.replace(/\W/g,'');q('label').htmlFor=key.id
    show.onclick=()=>{const open=key.type==='password';key.type=open?'text':'password';show.textContent=open?'Hide':'Show';show.setAttribute('aria-pressed',String(open))}
    let timer
    q('.copy').onclick=async()=>{
      let done=true
      try{await navigator.clipboard.writeText(key.value)}catch{done=false}
      if(!done){if(key.type==='password')show.click();key.select()}
      note.textContent=done?'Key copied.':'Couldn’t copy. The key is selected, so press Ctrl + C.'
      clearTimeout(timer);timer=setTimeout(()=>note.textContent=usual,4000)
    }
    return c
  }
  const stuck=(text,which)=>{state.textContent=text;$('#stuck').hidden=false;$('#retry').hidden=which!=='retry';$('#new-link').hidden=which!=='link'}
  async function load(){
    if(!link&&!pass.get())return location.replace('/signin/')
    $('#stuck').hidden=true;state.textContent='Opening your page…'
    let r,d
    try{r=await fetch($('#account').dataset.api+'/account/open',{method:'POST',body:JSON.stringify(link?{link}:{pass:pass.get()})});d=await r.json()}      // sent as plain text, so the browser needs no extra question first
    catch{return stuck('Couldn’t reach our server. Check your internet and try again.','retry')}
    if(d.error){
      if(r.status!==401)return stuck(d.error,'retry')
      if(link)return stuck(d.error,'link')
      pass.set(null);return location.replace('/signin/')
    }
    if(d.pass)pass.set(d.pass)
    link=null
    state.textContent=d.email;$('#cards').replaceChildren(...d.has.map(card))
    if(!d.has.length)$('#cards').append(Object.assign(document.createElement('p'),{textContent:'There’s no Journal on this email. If you paid with a different one, sign out and use that.'}))
    $('#reinstall').hidden=!d.has.some(x=>x.key);$('#plan').hidden=!d.has.some(isPlan);$('#mine').hidden=false
  }
  addEventListener('storage',e=>{if(e.key===KEY||e.key===null)location.reload()})      // signed out, or in as someone else, in another tab: this one follows
  $('#leave').onclick=()=>{pass.set(null);location.replace('/signin/')}
  $('#retry').onclick=load;load()
})()
