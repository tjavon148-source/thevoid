// Not connected yet: this page is only built when "signin" is on in site.config.json, and sending the link still has to be written.
;(()=>{
  const form=$('form'),email=$('#email'),error=$('#email-error')
  const say=t=>{error.textContent=t;error.hidden=!t;email.setAttribute('aria-invalid',String(!!t))}
  email.oninput=()=>{if(!error.hidden)say('')}
  form.onsubmit=e=>{
    e.preventDefault()
    const v=email.value.trim()
    if(!v||!/^\S+@\S+\.\S+$/.test(v)){say(v?'That email looks incomplete. It should look like name@example.com.':'Enter the email you paid with.');email.focus();return}
    $('#to').textContent=v;$('#ask').hidden=true;$('#sent').hidden=false;$('#sent h2').focus()
  }
  $('#again').onclick=()=>{$('#sent').hidden=true;$('#ask').hidden=false;email.focus();email.select()}
})()
