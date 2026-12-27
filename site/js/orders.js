// The sample session as Tradovate exports it: two filled orders per trade.
// [account, [time, side, price], [time, side, price], contracts, result]
;(()=>{
  const TRADES=[
    [2,['08:50','Buy',21390.25],['09:06','Sell',21385],3,-31.5],
    [0,['09:08','Buy',21402],['09:12','Sell',21390.25],4,-94],
    [1,['09:30','Buy',21413.75],['09:35','Sell',21408.5],6,-63],
    [0,['09:52','Sell',21425.5],['09:58','Buy',21432],3,-39],
    [2,['10:14','Sell',21437.25],['10:21','Buy',21450.25],4,-104],
    [3,['10:32','Sell',21309],['10:40','Buy',21315.5],6,-78],
    [1,['10:54','Sell',21320.75],['11:03','Buy',21328.25],9,-135]]
  const ACCOUNTS=[['Eval A','50K',1841],['Eval B','50K',710],['Eval C','150K',4365],['Funded','100K',2641]]
  const box=$('#sort'),board=$('.sort-board'),steps=[...document.querySelectorAll('.sort-steps li')]
  const usd=(n,c)=>'$'+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:c?2:0,maximumFractionDigits:c?2:0})
  const add=(cls,html)=>{const e=document.createElement('div');e.className=cls;e.innerHTML=html;board.append(e);return e}
  const accounts=ACCOUNTS.map(([name,size])=>add('acct',`<div><span>${name}<small>${size}</small></span><b></b></div><i></i>`))
  const rows=TRADES.map(([who,a,b,qty,net])=>({who,net,
    plate:add('plate',''),
    parts:[a,b].map(o=>add('order',`<time>${o[0]}</time>${o[1]} ${qty}<b>${o[2].toLocaleString('en-US',{minimumFractionDigits:2})}</b>`)),
    result:add('net',`−${usd(net,true)}<small>${ACCOUNTS[who][0]}</small>`)}))
  const total=ACCOUNTS.map((_,i)=>TRADES.filter(t=>t[0]===i).reduce((a,t)=>a+t[4],0)),most=Math.max(...ACCOUNTS.map((a,i)=>a[2]-total[i]))
  const clamp=v=>Math.min(1,Math.max(0,v)),part=(p,a,b)=>clamp((p-a)/(b-a)),ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,mix=(a,b,t)=>a+(b-a)*t
  let W=0,H=0,frame=0
  const put=(e,x,y,o)=>{e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;e.style.opacity=o.toFixed(3)}
  let D
  const slot=rows.map((r,i)=>rows.slice(0,i).filter(x=>x.who===r.who).length)
  function size(){
    W=board.clientWidth;H=board.clientHeight;if(!W)return
    // On phones the two halves of a trade sit above each other, so prices are never cut off
    const tight=W<520,pad=tight?5:10,gap=tight?3:12,netW=tight?82:120,rowH=H/7,acctH=H/4
    const oh=Math.min(H/14-4,tight?(rowH-8-pad*2-gap)/2:38),cw=tight?W-netW-pad*2-8:(W-netW-gap*2-pad*2)/2
    D={tight,pad,gap,netW,rowH,acctH,oh,cw}
    for(const r of rows){
      for(const e of r.parts){e.style.width=cw+'px';e.style.height=oh+'px'}
      r.plate.style.width=W+'px';r.plate.style.height=rowH-8+'px';r.result.style.width=netW+'px';r.tall=r.result.offsetHeight
    }
    accounts.forEach(e=>{e.style.width=W+'px';e.style.height=acctH+'px'})
    draw()
  }
  function draw(p=at){
    if(!D)return
    const {tight,pad,gap,netW,rowH,acctH,oh,cw}=D,left=ACCOUNTS.map((a,i)=>a[2]-total[i]),show=ease(part(p,.67,.75))
    rows.forEach((r,i)=>{
      // Pair up one by one, let go of the orders, move the results to their account, take them off one by one
      const pair=ease(part(p,.08+i*.035,.26+i*.035)),drop=part(p,.6,.66),go=ease(part(p,.61,.74)),take=ease(part(p,.78+i*.022,.84+i*.022))
      const rowY=i*rowH,listX=(W-cw)/2,bend=Math.sin(pair*Math.PI)*(tight?0:26)
      put(r.plate,0,rowY,part(pair,.6,1)*(1-drop))
      r.parts.forEach((e,k)=>{
        const x=tight?pad:pad+k*(cw+gap),y=rowY+(tight?pad+k*(oh+gap):(rowH-8-oh)/2)
        put(e,mix(listX,x,pair)+bend*(k?1:-1),mix((i*2+k)*H/14,y,pair),1-drop)
      })
      const seen=part(pair,.75,1),ay=Math.min((r.who+.5)*acctH+(tight?30:34),(r.who+1)*acctH-24)
      put(r.result,mix(W-netW-pad-4,slot[i]*(tight?76:96),go)+(1-seen)*8,mix(rowY+(rowH-8-r.tall)/2,ay,go)-take*22,seen*(1-part(take,.15,.65)))
      r.result.style.setProperty('--name',1-part(go,0,.4));r.result.style.textAlign=go>.5?'left':'right'
      left[r.who]+=r.net*take
    })
    accounts.forEach((e,i)=>{
      put(e,0,i*acctH,show)
      e.querySelector('b').textContent=usd(Math.round(left[i]))+' left'
      const bar=e.querySelector('i');bar.style.setProperty('--full',(ACCOUNTS[i][2]-total[i])/most);bar.style.setProperty('--left',left[i]/most)
    })
    const marks=[part(p,0,.08),part(p,.08,.5),part(p,.6,.97)],now=p<.08?0:p<.6?1:2
    steps.forEach((s,i)=>{s.style.setProperty('--done',marks[i]);s.classList.toggle('on',i===now)})
  }
  // Plays by itself once it's on screen. With motion off it stays on the finished trades.
  const again=$('#sort-again'),LONG=7500
  let at=calm.matches?.58:0,seen=calm.matches
  const show=p=>{cancelAnimationFrame(frame);at=p;draw()}
  function play(){
    show(0);seen=true;const begin=performance.now()+500
    const step=t=>{at=clamp((t-begin)/LONG);draw();if(at<1)frame=requestAnimationFrame(step)}
    frame=requestAnimationFrame(step)
  }
  box.show=show
  again.hidden=calm.matches;again.onclick=()=>{if(small.matches)box.scrollIntoView({block:'center'});play()}
  calm.addEventListener('change',()=>{again.hidden=calm.matches;show(calm.matches?.58:1);seen=true})
  new IntersectionObserver(([e])=>{if(e.isIntersecting&&!seen)play()},{threshold:.6}).observe(box)
  new ResizeObserver(size).observe(board);document.fonts?.ready.then(size)
  size()
})()
