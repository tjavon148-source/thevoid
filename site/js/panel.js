// The sample is a recording with made-up trades (public/sample). It holds no Journal code.
const dock = $('.dock'), journalFrame = $('#journal iframe')
const send = (action,extra={}) => journalFrame.contentWindow.postMessage({sampleHost:true,action,...extra},location.origin)
const large=()=>document.body.classList.contains('enlarged')
function fitPanel(){
  const w=$('#journal').clientWidth, h=$('#journal').clientHeight
  const scale=large()?Math.min(1,w/380):Math.min(1,w/460)
  journalFrame.style.width=Math.round(w/scale)+'px'
  journalFrame.style.height=Math.round(h/scale)+'px'
  journalFrame.style.transform='scale('+scale+')'
}
new ResizeObserver(fitPanel).observe($('#journal'))
function enlarge(value){
  document.body.classList.toggle('enlarged',value)
  fitPanel()
  send('resize',{large:value})
}
addEventListener('message',e=>{
  if(e.source!==journalFrame.contentWindow||!e.data?.sampleJournal)return
  const {type,text,dy}=e.data
  if(type==='sample-reset')document.querySelector('.reset-demo').click()
  if(type==='tj-close')togglePanel(false)
  if(type==='sample-escape')large()?enlarge(false):togglePanel(false)
  if(type==='sample-label')$('.pill small').textContent=text
  if(type==='tj-toggle-large')enlarge(!large())
  if(type==='sample-expand')enlarge(true)
  if(type==='scroll'&&Number.isFinite(dy)&&!large())scrollBy({top:dy,behavior:'instant'})
})
function useJournal(action){
  togglePanel(true)
  send(action)
  journalFrame.focus({preventScroll:true})
}
$('#gear').onclick=()=>useJournal('settings')
$('#plus').onclick=()=>useJournal('log')
$('.reset-demo').onclick=()=>{
  if(large())enlarge(false)
  journalFrame.src='/sample/'
}
dock.addEventListener('click',e=>{if(large()&&e.target===dock)enlarge(false)})
dock.addEventListener('pointerleave',()=>{if(!large())send('leave')})
journalFrame.onload=fitPanel
fitPanel()
