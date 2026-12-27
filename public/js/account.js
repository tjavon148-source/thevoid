// Mockup only: a made-up account and a made-up key.
;(()=>{
  const key=$('#key'),show=$('#show'),note=$('#copied'),usual=note.textContent
  show.onclick=()=>{const open=key.type==='password';key.type=open?'text':'password';show.textContent=open?'Hide':'Show';show.setAttribute('aria-pressed',String(open))}
  let timer
  $('#copy').onclick=async()=>{
    let done=true
    try{await navigator.clipboard.writeText(key.value)}catch{done=false}
    if(!done){if(key.type==='password')show.click();key.select()}
    note.textContent=done?'Key copied.':'Couldn’t copy. The key is selected, so press Ctrl + C.'
    clearTimeout(timer);timer=setTimeout(()=>note.textContent=usual,4000)
  }
  $('#delete').onclick=()=>$('#sure').showModal()
  const notes={install:'In the real site this opens the Journal in the Chrome Web Store.',receipt:'In the real site this opens your Stripe receipt.',manage:'In the real site this opens your plan on Stripe, where you can change your card or cancel.',yearly:'In the real site this opens Stripe, where you can switch to $192 a year. Days you’ve already paid for count toward it.'}
  const plans={owner:['$20 a month. Renews on January 12, 2027.','Change card or cancel'],late:['Your last payment didn’t go through. Everything works until January 26, 2027.','Update card'],ending:['Cancelled. Everything works until January 12, 2027. After that you can still read, edit and export your trades.','Start again']}
  document.querySelectorAll('[data-note]').forEach(b=>b.addEventListener('click',()=>{$('#off p').textContent=notes[b.dataset.note]}))
  document.querySelectorAll('.preview-switch button').forEach(b=>b.onclick=()=>{
    document.querySelectorAll('.preview-switch button').forEach(o=>o.setAttribute('aria-pressed',String(o===b)))
    const none=b.dataset.view==='empty',plan=plans[b.dataset.view];$('#owner').hidden=none;$('#empty').hidden=!none
    if(plan){[$('#plan-state').textContent,$('#manage').textContent]=plan;$('#plan').classList.toggle('late',b.dataset.view==='late');$('#yearly').hidden=b.dataset.view!=='owner'}
    ;scrollTo({top:0})
  })
})()
