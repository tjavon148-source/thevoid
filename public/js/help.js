// Filters the answers as you type. Nothing is sent anywhere.
;(()=>{
  const box=$('#find'),groups=[...document.querySelectorAll('.answers section')],items=[...document.querySelectorAll('.answers details')],setup=$('#setup')
  box.oninput=()=>{
    const words=box.value.toLowerCase().split(/\s+/).filter(Boolean)
    let n=0
    items.forEach(d=>{const hit=words.every(w=>(d.textContent+' '+d.closest('section').querySelector('h2').textContent).toLowerCase().includes(w));d.hidden=!hit;n+=hit;d.open=words.length>0&&hit;})
    groups.forEach(g=>g.hidden=![...g.querySelectorAll('details')].some(d=>!d.hidden))
    setup.hidden=words.length>0
    $('#found').textContent=!words.length?'':n?`${n} ${n===1?'answer':'answers'}`:'No answers match. Try another word, or email us below.'
  }
})()
