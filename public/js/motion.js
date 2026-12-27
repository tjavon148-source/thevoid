const pill = $('.pill')
function togglePanel(force) {
  const open = force ?? pill.getAttribute('aria-expanded') !== 'true'
  pill.setAttribute('aria-expanded',open)
  $('#journal').inert = !open
  if (!open) {if(document.body.classList.contains('enlarged')) enlarge(false);pill.focus({preventScroll:true})}
}
pill.onclick = () => togglePanel()

document.addEventListener('keydown',event => {
  if ($('dialog').open || document.fullscreenElement || scrollY > $('.hero').offsetHeight*.8) return
  if (event.altKey && event.code==='KeyJ') {
    event.preventDefault()
    togglePanel()
  } else if (event.key==='Escape') togglePanel(false)
})

// Decorative one-minute sample candles. Limit drawing to a few frames per second.
const canvas = $('canvas'), ctx = canvas.getContext('2d')
let width,height,dpr,frame=0,travel=0
function measure(){
  width=canvas.clientWidth
  height=canvas.clientHeight
  dpr=Math.min(2,devicePixelRatio)
  canvas.width=width*dpr;canvas.height=height*dpr
  ctx.setTransform(dpr,0,0,dpr,0,0)
}
function paint(t){
  const w=width,h=height,m=small.matches
  const step=m?7:Math.max(8,w/145),count=Math.floor((w-(m?0:92))/step)
  const curve=m?[.77,.68,.74,.59,.64,.68,.58,.63,.59,.65,.57,.62,.53]:
  [.78,.825,.815,.875,.829,.85,.795,.82,.877,.844,.866,.84,.79,.827,.744,.645,.68,.565,.44,.48,.355,.41,.45,.37,.47,.505,.385,.425,.30,.345,.245]
  let seed=71
  function rng(){seed=(seed*16807)%2147483647;return seed/2147483647}
  function y(i){
    const f=i/count*(curve.length-1),j=Math.floor(f)
    return h*(curve[j]+((curve[j+1]??curve[j])-curve[j])*(f-j)+(rng()-.5)*.05-travel*.09) + (!m && w<1150 && f<18 ? 28*Math.sin(f*Math.PI/18) : 0)
  }
  ctx.clearRect(0,0,w,h)
  ctx.font='11px Consolas,monospace'
  ctx.textAlign='right'
  ctx.fillStyle='#ffffff0c'
  const xStep=step*(m?10:12)
  for(let x=0;x<w;x+=xStep)ctx.fillRect(Math.round(x),0,1,h-38)
  for(let i=0;i<=10;i++){
    const yy=Math.round(h-38-i*(h-38)/11)
    ctx.fillStyle='#ffffff0d'
    ctx.fillRect(0,yy,w,1)
    if(!m){
      ctx.fillStyle='#868e95'
      if(i>9 || Math.abs(yy-h*(.245-travel*.09))<49) continue;ctx.fillText((21380+20*i).toLocaleString('en-US')+'.00',w-15,yy+4)
    }
  }
  if(!m){
    ctx.textAlign='center';ctx.fillStyle='#838991'
    for(let i=1;i*xStep<w-70;i++){
      const mins=8*60+12*i
      ctx.fillText(String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0'),i*xStep,h-15)
    }
  }
  let a=y(0),b
  for(let i=1;i<=count;i++){
    const x=i*step,body=step*.64
    b=y(i)+(i===count?Math.sin(t/1040)*5+Math.sin(t/370)*2:0)
    const top=Math.min(a,b),wick=rng()*h*.024+2
    ctx.fillStyle=b<a?'#f1e9d8':'#788693'
    ctx.fillRect(Math.floor(x),top-wick,1,Math.abs(a-b)+wick+rng()*h*.026)
    ctx.fillRect(x-body/2,top,body,Math.max(1.6,Math.abs(a-b)))
    a=b
  }
  if(!m){
    ctx.strokeStyle='#efe1c451';ctx.lineWidth=1;ctx.setLineDash([3,4])
    ctx.beginPath();ctx.moveTo(0,b);ctx.lineTo(w,b);ctx.stroke();ctx.setLineDash([])
    ctx.fillStyle='#e9dfcc'
    ctx.beginPath();ctx.roundRect(w-80,b-11,82,22,4);ctx.fill()
    ctx.fillStyle='#101214';ctx.textAlign='center'
    const price=Math.round((21380+(1-b/(h-38))*220)*4)/4
    ctx.fillText(price.toLocaleString('en-US',{minimumFractionDigits:2}),w-40,b+4)
  }
  const base=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
  const shade=ctx.createLinearGradient(0,0,0,h)
  shade.addColorStop(0,base+'f5');shade.addColorStop(.18,base+'77')
  shade.addColorStop(.42,base+'00');shade.addColorStop(.94,base+'00');shade.addColorStop(1,base+'55')
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
  const veil=ctx.createLinearGradient(0,0,m?0:w*.65,m?h:0)
  veil.addColorStop(0,base+'91');veil.addColorStop(m?.48:.55,base+'77');veil.addColorStop(1,base+'00')
  ctx.fillStyle=veil;ctx.fillRect(0,0,w,h)
}
function update(){
  frame=0
  const previousTravel=travel
  travel=Math.min(1,scrollY/Math.max(innerHeight,620))
  $('.ambient').style.opacity=1-travel*.87
  if(!calm.matches && (travel<1 || previousTravel!==travel))paint(performance.now())
  window.updateTour?.()
}
function schedule(){if(!frame)frame=requestAnimationFrame(update)}
function resize(){measure();paint(0);schedule()}
addEventListener('scroll',schedule,{passive:true})
addEventListener('resize',resize)
document.addEventListener('visibilitychange',schedule)
resize()
setInterval(()=>{if(!calm.matches && !document.hidden && travel<.95)paint(performance.now())},100)
