// One player. Scrolling picks a chapter, staying put lets the sequence play.
;(()=>{
  const tour=$('#tour'), player=$('.theater'), movies=$('.movies')
  const videos=[...movies.querySelectorAll('video')]
  const tabs=[...tour.querySelectorAll('.chapters button')]
  const play=$('.playback'), full=$('.full-film')
  const captions=[
    ['Stay on your chart','Press Alt + J to see the room left on each account.'],
    ['Drop in your orders','Import a Tradovate CSV. Your trades and room left update.'],
    ['Review the session','Pick a day to see the trades behind your monthly results.']
  ]
  let current=0, inView=false, band=0, stopped=false, progressID=0
  const active=()=>videos[current]
  const title=$('.tour-copy h2'), sub=$('.tour-copy p')
  const updateLabel=()=>{
    const film=active()
    const label=film.error?'Retry':film.ended?'Replay':film.paused?'Play':'Pause'
    play.title=label
    play.setAttribute('aria-label',label+' walkthrough')
    play.querySelector('use').setAttribute('href','#'+(label==='Retry'?'replay':label.toLowerCase()))
    movies.classList.toggle('recover',!!film.error)
    full.disabled=!!film.error
  }
  function progress(){
    cancelAnimationFrame(progressID)
    const v=active()
    tabs[current].style.setProperty('--played',v.currentTime/v.duration||0)
    if(!v.paused&&!document.hidden)progressID=requestAnimationFrame(progress)
  }
  function load(v){
    const base='/media/'+v.dataset.film+'-'+(small.matches?'phone':'desk')
    v.poster=base+'-end.webp'
    film(v,base)
    v.muted=true
    v.playsInline=true
  }
  function run(){
    const v=active()
    if(v.error)load(v)
    if(v.ended)v.currentTime=0
    v.play().catch(()=>{if(v===active())updateLabel()})
  }
  function choose(i,autoplay){
    const v=videos[i]
    if(i!==current){
      active().pause()
      current=i
      title.textContent=captions[i][0]
      sub.textContent=captions[i][1]
      if(!calm.matches)$('.tour-copy').animate(
        [{opacity:.2,transform:'translateY(6px)'},{opacity:1,transform:'none'}],
        {duration:300,easing:'cubic-bezier(.2,.75,.25,1)'})
      videos.forEach((video,k)=>{
        video.classList.toggle('current',i===k)
        video.setAttribute('aria-hidden',String(i!==k))
        tabs[k].setAttribute('aria-pressed',String(i===k))
        tabs[k].style.setProperty('--played',k<i?1:0)
      })
    }
    if(v.readyState)v.currentTime=0
    if(autoplay)run()
    else v.pause()
    progress()
    updateLabel()
  }
  videos.forEach((v,i)=>{
    load(v)
    v.onplay=()=>{if(v===active()){progress();updateLabel()}else v.pause()}
    v.onpause=v.onerror=()=>{if(v===active()){progress();updateLabel()}}
    v.onended=()=>{
      if(v!==active())return
      if(inView&&!stopped&&!calm.matches&&i<videos.length-1&&!document.fullscreenElement&&!v.webkitDisplayingFullscreen)choose(i+1,true)
      else {updateLabel();progress()}
    }
    v.addEventListener('fullscreenchange',()=>{v.controls=!!document.fullscreenElement})
    tabs[i].onclick=()=>{stopped=false;choose(i,true)}
    tabs[i].onkeydown=e=>{
      const step={ArrowRight:1,ArrowLeft:-1}[e.key]
      if(!step)return
      e.preventDefault()
      const target=tabs[(i+step+tabs.length)%tabs.length]
      target.focus();target.click()
    }
  })
  play.onclick=()=>{
    const v=active()
    if(!v.paused){stopped=true;v.pause();return}
    stopped=false
    if(v.ended&&current===2&&!calm.matches)choose(0,true)
    else run()
  }
  movies.onclick=()=>{if(!document.fullscreenElement&&!active().controls)play.click()}
  full.onclick=async()=>{
    const v=active()
    if(v.paused){stopped=false;run()}
    try{
      if(v.requestFullscreen)await v.requestFullscreen()
      else v.webkitEnterFullscreen()
      v.controls=true
    }catch{v.controls=true}
  }
  small.addEventListener('change',()=>{
    videos.forEach(load)
    choose(current,inView&&!calm.matches&&!stopped)
  })
  calm.addEventListener('change',()=>{
    if(calm.matches)active().pause()
    schedule()
  })
  document.querySelectorAll('a[href="#tour"]').forEach(link=>link.addEventListener('click',()=>{
    stopped=false
    choose(0,inView&&!calm.matches)
    band=0
  }))
  function sync(){
    if(document.fullscreenElement||active().webkitDisplayingFullscreen)return
    const rect=player.getBoundingClientRect()
    const bounds=tour.getBoundingClientRect()
    const distance=tour.offsetHeight-player.offsetHeight
    const next=distance>0?Math.min(2,Math.max(0,Math.floor(-bounds.top/distance*3))):0
    const overlap=Math.min(rect.bottom,innerHeight)-Math.max(rect.top,0)
    const visible=overlap/Math.min(innerHeight,rect.height)
    const show=visible>.68&&!document.hidden
    if(!calm.matches){
      const enter=Math.min(1,Math.max(0,visible/.94))
      movies.style.setProperty('--reveal',.88+.12*enter)
      player.style.opacity=Math.min(1,.15+enter*1.15)
    }else{movies.style.removeProperty('--reveal');player.style.opacity=1}
    if(show!==inView){
      inView=show
      if(!show)active().pause()
      else if(!stopped&&!calm.matches&&!active().error&&!active().ended)run()
    }
    if(next!==band&&show&&distance>0){
      const movingForward=next>band
      band=next
      if((movingForward&&next>current)||(!movingForward&&next<current)){
        choose(next,!stopped&&!calm.matches)
      }
    }
    if(visible<=0){
      if(!active().paused)active().pause()
      band=next
      if(bounds.top>=innerHeight&&(current!==0||active().ended)){
        stopped=false
        choose(0,false)
      }
    }
  }
  window.updateTour=sync
  document.addEventListener('fullscreenchange',schedule)
  updateLabel()
  sync()
})()
