// The homepage's account picker shares its choice with the Journal on the chart.
const roomFigure=$('.accounts-figure')
const accountChoices=[...document.querySelectorAll('.barset button')]
const dollars=n=>'$'+n.toLocaleString('en-US')
function selectAccount(i){
  const b=accountChoices[i]
  if(!b)return
  const balance=Number(b.dataset.balance),room=Number(b.dataset.room)
  accountChoices.forEach((item,j)=>item.setAttribute('aria-pressed',String(i===j)))
  const label=$('.accounts-figure .featured-number')
  label.querySelector('b').textContent=dollars(room)
  label.querySelector('span').textContent='left on '+b.dataset.name
  document.querySelectorAll('.account-math b').forEach((num,j)=>num.textContent=dollars([balance,balance-room,room][j]))
}
accountChoices.forEach((button,index)=>button.onclick=()=>{
  selectAccount(index)
  send('chooseAccount',{index})
})

function visitJournal(view){
  togglePanel(true)
  const target=small.matches?dock:$('.hero')
  if(small.matches)target.scrollIntoView({block:'center'})
  else scrollTo({top:0})
  if(view)send('openView',{view})
  send('engage')
  journalFrame.focus({preventScroll:true})
}
document.querySelectorAll('.jump').forEach(b=>b.onclick=()=>visitJournal(b.dataset.view))
// Other pages link here with ?open=trades and so on.
let openFirst=new URLSearchParams(location.search).get('open')
if(!['accounts','trades','reviews','checklist'].includes(openFirst))openFirst=null
addEventListener('message',event=>{
  const msg=event.data
  if(event.source!==journalFrame.contentWindow||!msg?.sampleJournal||msg.type!=='preview-state')return
  selectAccount(['Sim 1','Sim 2','Sim 3','Sim 4'].indexOf(msg.account))
  if(openFirst){const view=openFirst;openFirst=null;visitJournal(view)}
})
