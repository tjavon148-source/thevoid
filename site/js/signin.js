// Customers: type the email you paid with and get a link by email. Someone who is still signed in goes straight to their page.
;(()=>{
  const form=$('#ask form'),email=$('#email'),error=$('#email-error'),go=form.querySelector('button')
  try{if(!location.hash&&localStorage.getItem('void-account'))return location.replace('/account/')}catch{}
  const say=t=>{error.textContent=t;error.hidden=!t;email.setAttribute('aria-invalid',String(!!t))}
  email.oninput=()=>{if(!error.hidden)say('')}
  form.onsubmit=async e=>{
    e.preventDefault()
    const v=email.value.trim()
    if(!/^\S+@\S+\.\S+$/.test(v)){say(v?'That email looks incomplete. It should look like name@example.com.':'Enter the email you paid with.');email.focus();return}
    go.disabled=true
    let d
    try{d=await (await fetch(form.dataset.api+'/account/link',{method:'POST',body:JSON.stringify({email:v})})).json()}
    catch{d={error:'Couldn’t reach our server. Check your internet and try again.'}}
    go.disabled=false
    if(d.error){say(d.error);email.focus();return}
    $('#to').textContent=v;$('#ask').hidden=true;$('#sent').hidden=false;$('#sent h2').focus()
  }
  $('#again').onclick=()=>{$('#sent').hidden=true;$('#ask').hidden=false;email.focus();email.select()}
})()
