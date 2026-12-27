// Shared by every page: menu, buy buttons, and the small working examples.
const $ = selector => document.querySelector(selector)
const small = matchMedia('(max-width:800px)')
const calm = matchMedia('(prefers-reduced-motion:reduce)')
const menuButton=$('.menu-toggle')
function menu(open){
  menuButton.setAttribute('aria-expanded',String(open))
  $('.menu-toggle path').setAttribute('d',open?'M5 5l14 14M19 5 5 19':'M3 8h18M3 16h18')
}
menuButton.onclick=()=>menu(menuButton.getAttribute('aria-expanded')!=='true')
document.addEventListener('click',e=>{
  if(!menuButton.contains(e.target))menu(false)
})
document.addEventListener('focusin',e=>{
  if(!e.target.closest('header'))menu(false)
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && menuButton.getAttribute('aria-expanded')==='true'){
    e.stopImmediatePropagation()
    menu(false)
    menuButton.focus()
  }
},true)
matchMedia('(max-width:880px)').addEventListener('change',()=>menu(false))
document.querySelectorAll('button[data-buy]').forEach(b=>b.onclick=()=>$('#off').showModal())
// iPhones and Safari only play video that comes in parts; everything else gets the plain file.
const film=(v,base)=>{const parts=/^Apple/.test(navigator.vendor)&&v.canPlayType('application/vnd.apple.mpegurl')&&!v.error;v.src=base+(parts?'.m3u8':'.mp4')}

// Past the first screen the top bar shrinks to icons. It opens again near the top.
;(()=>{
  const bar=$('header'),size=()=>{const was=bar.classList.contains('small'),now=scrollY>innerHeight*(was?.7:.75);if(now!==was){bar.classList.toggle('small',now);bar.classList.add('moved')}}
  addEventListener('scroll',size,{passive:true});addEventListener('resize',size);size()
})()

// Someone came through an affiliate's link (/go/name, or ?ref=name): this browser remembers the name for 30 days, and the buy button passes it on to Stripe. The last link wins.
;(()=>{
  const KEY='void-ref',real=c=>/^[a-z0-9][a-z0-9-]{1,18}[a-z0-9]$/.test(c)?c:'',buy=$('#purchase')
  const here=real((/^\/go\/([^/]+)/.exec(location.pathname)?.[1]||new URLSearchParams(location.search).get('ref')||'').toLowerCase())
  if(here)try{localStorage.setItem(KEY,JSON.stringify({ref:here,at:Date.now()}))}catch{}
  if(!buy?.href)return
  const kept=()=>{try{const k=JSON.parse(localStorage.getItem(KEY));return k&&Date.now()-k.at<30*864e5?real(String(k.ref)):''}catch{return here}}
  const dress=()=>{const ref=kept(),add=url=>{const u=new URL(url);if(u.host==='buy.stripe.com'){u.searchParams.delete('client_reference_id');if(ref)u.searchParams.set('client_reference_id',ref)}return u.href};buy.dataset.month=add(buy.dataset.month);buy.dataset.year=add(buy.dataset.year);buy.href=add(buy.href)}
  dress();for(const e of ['pointerdown','click'])buy.addEventListener(e,dress)      // looked up again on the press: another tab may have opened another link since
})()

// Monthly or yearly: the price, the button and the renewal line always change together
document.querySelectorAll('.billing').forEach(group=>{
  const soon=$('.renews').textContent.startsWith('Not on sale yet'),start=n=>soon?'Not on sale yet. When it opens: '+n+' to start, then ':n+' today, then '
  const after=$('.renews').textContent.match(/Cancel (?:from|on) .*? by email\. /)[0]+'You can still read, edit and export your trades afterwards.'
  const plans={
    month:['$20',['a month, plus sales tax where it applies.','Cancel any time.'],'$20 a month',start('$20')+'$20 every month until you cancel. '+after],
    year:['$192',['a year, 20% off, plus sales tax where it applies.','That’s $16 a month.'],'$192 a year',start('$192')+'$192 every year until you cancel. We email you before it renews. '+after]
  }
  const all=[...group.children]
  all.forEach(b=>b.onclick=()=>{
    const [price,lines,label,renews]=plans[b.dataset.every]
    all.forEach(o=>o.setAttribute('aria-pressed',String(o===b)))
    $('.price b').textContent=price;$('.price span').replaceChildren(lines[0],document.createElement('br'),lines[1])
    $('#purchase span').textContent=(soon?'Not on sale yet · ':'Get the Journal · ')+label;$('.renews').textContent=renews
    const buy=$('#purchase');if(buy.dataset[b.dataset.every])buy.href=buy.dataset[b.dataset.every]
  })
})

// Two-way switches such as Tags / Days
document.querySelectorAll('.segmented[data-swap]').forEach(group=>{
  const parts=group.dataset.swap.split(',').map(s=>$(s)),choices=[...group.children]
  const pick=i=>{
    choices.forEach((el,k)=>el.setAttribute('aria-pressed',String(k===i)))
    parts.forEach((el,k)=>el.hidden=k!==i)
    dispatchEvent(new Event('scroll'))
  }
  choices.forEach((b,i)=>b.onclick=()=>pick(i))
  // A link to a part that's behind another tab opens its tab first
  const follow=hash=>{const i=parts.findIndex(el=>el.id&&'#'+el.id===hash);if(i>=0)pick(i);return parts[i]}
  document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a)follow(a.hash)},true)
  addEventListener('hashchange',()=>follow(location.hash)?.scrollIntoView())
  if(location.hash)follow(location.hash)?.scrollIntoView({behavior:'instant'})
})
// Silent clips: load when close, play only while on screen, stay still for people who turn motion off.
document.querySelectorAll('video[data-clip]').forEach(v=>{
  const base='/media/'+v.dataset.clip+'-'+(small.matches?'phone':'desk')
  v.poster=base+'-end.webp'
  const button=v.parentElement.querySelector('button')
  let held=calm.matches
  const label=()=>{const t=v.paused?'Play':'Pause';button.classList.toggle('playing',!v.paused);button.setAttribute('aria-label',t+' clip');button.querySelector('use').setAttribute('href','#'+t.toLowerCase())}
  v.onplay=v.onpause=label
  button.onclick=()=>{if(!v.src)film(v,base);held=!v.paused;held?v.pause():v.play().catch(label)}
  new IntersectionObserver(([e])=>{
    if(e.isIntersecting&&!held){if(!v.src)film(v,base);v.play().catch(label)}
    else if(!e.isIntersecting)v.pause()
  },{threshold:.45}).observe(v)
  label()
})
// The rail on Features marks the part you're reading.
;(()=>{
  const links=[...document.querySelectorAll('.rail a')]
  if(!links.length)return
  const parts=links.map(a=>$(a.hash))
  const mark=()=>{let at=0;parts.forEach((p,i)=>{if(p.checkVisibility()&&p.getBoundingClientRect().top<innerHeight*.45)at=i});links.forEach((a,i)=>i===at?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'))}
  addEventListener('scroll',mark,{passive:true});mark()
  const checks=[...document.querySelectorAll('.plan-list input')],label=$('.featured-number')
  checks.forEach(c=>c.onchange=()=>{const n=checks.filter(x=>x.checked).length;label.querySelector('b').textContent=n+' of 5';label.querySelector('span').textContent=n===5?'complete':'required checks';label.classList.toggle('positive',n===5)})
})()

// Changing pages. The old page slides away first; the next page reads void-from and slides in.
;(()=>{
  const root=document.documentElement,order=['/','/features/','/pricing/','/whats-new/','/help/','/signin/','/account/']
  const nameOf=path=>path.replace(/index\.html$|^\/go\/.*/,m=>m[0]==='/'?'/':''),here=nameOf(location.pathname)
  const settle=()=>root.classList.remove('turning')
  setTimeout(settle,700)
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href]')
    if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||calm.matches)return
    const to=nameOf(a.pathname)
    if(a.protocol!==location.protocol||a.host!==location.host||!order.includes(to)||to===here)return
    e.preventDefault()
    if(root.classList.contains('leaving'))return
    settle()
    root.style.setProperty('--dir',order.indexOf(here)<order.indexOf(to)?1:-1)
    root.classList.add('leaving')
    setTimeout(()=>{location.href=a.href},170)
  })
  addEventListener('pagehide',()=>{try{sessionStorage.setItem('void-from',here)}catch{}})
  addEventListener('pageshow',e=>{if(e.persisted)root.classList.remove('leaving','turning')})
})()

// Phones: hand the link over to a computer through the phone's own share menu, or copy it.
document.querySelectorAll('[data-send]').forEach(b=>{
  const url='https://gethevoid.com/',say=b.parentElement.querySelector('[role=status]')
  b.onclick=async()=>{
    say.textContent=''
    if(navigator.share){
      try{await navigator.share({title:'The Void Journal',url});return}catch(e){if(e.name==='AbortError')return}
    }
    try{await navigator.clipboard.writeText(url);say.textContent='Link copied. Send it to yourself and open it on your computer.'}
    catch{say.textContent='On your computer, go to gethevoid.com'}
  }
})
