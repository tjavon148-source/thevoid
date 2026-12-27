// Shows the buyer's key. Stripe sends them here as /thanks/?session_id=..., and the key is made by Stripe's message to our service, so it can take a few seconds.
;(()=>{
  const root=$('#thanks'),id=new URLSearchParams(location.search).get('session_id'),state=$('#code-state'),key=$('#key'),show=$('#show'),note=$('#copied'),usual=note.textContent
  const say=text=>state.textContent=text,support='support@gethevoid.com'
  let tries=0,timer
  show.onclick=()=>{const open=key.type==='password';key.type=open?'text':'password';show.textContent=open?'Hide':'Show';show.setAttribute('aria-pressed',String(open))}
  $('#copy-key').onclick=async()=>{
    let done=true
    try{await navigator.clipboard.writeText(key.value)}catch{done=false}
    if(!done){if(key.type==='password')show.click();key.select()}
    note.textContent=done?'Key copied.':'Couldn’t copy. The key is selected, so press Ctrl + C.'
    clearTimeout(timer);timer=setTimeout(()=>note.textContent=usual,4000)
  }
  async function poll(){
    if(!id)return say('No payment found on this page. If you just paid, open the link from your receipt, or email '+support+'.')
    let d
    try{d=await (await fetch(root.dataset.api+'/purchase?session_id='+encodeURIComponent(id),{cache:'no-store'})).json()}
    catch{return ++tries<20?setTimeout(poll,3000):say('Couldn’t reach our server. Refresh this page, or email '+support+'.')}
    if(d.status==='ready'){
      if(!d.key)return say('Payment confirmed, but your key isn’t ready yet. Refresh this page in a minute, or email '+support+'.')
      say('Payment confirmed. Thank you.');key.value=d.key;$('#plan-note').hidden=!d.monthly;$('#your-key').hidden=false
    }else if(d.status==='ended')say('This plan has ended. Your journal stays on your computer to read, edit and export.')
    else if(d.status==='revoked')say('This purchase was refunded, so the key no longer works.')
    else if(d.status==='pending'&&++tries<45){say('Confirming your payment…');setTimeout(poll,2000)}
    else say('Your payment is still being confirmed. Wait a minute and refresh this page, or email '+support+'.')
  }
  poll()
})()
