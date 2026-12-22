const $=id=>document.getElementById(id)
const feed=$('feed'), statusLine=$('status')
let ctx, preview=false, rows=[], timer, generation=0
function play(join){
  startAudio()
  if(!ctx)return
  const notes=join?[523,659,784,1047]:[880,620,880,620,880,620]
  notes.forEach((hz,i)=>{
    const start=ctx.currentTime+i*(join?.12:.24)
    const osc=ctx.createOscillator(), gain=ctx.createGain()
    osc.type=join?'sine':'triangle'
    osc.frequency.value=hz
    gain.gain.setValueAtTime(0,start)
    gain.gain.linearRampToValueAtTime(join?.26:.72,start+.015)
    gain.gain.exponentialRampToValueAtTime(.001,start+(join?.55:.42))
    osc.connect(gain).connect(ctx.destination)
    osc.start(start)
    osc.stop(start+.6)
  })
}
function startAudio(){
  const Audio=window.AudioContext || window.webkitAudioContext
  if(!Audio)return
  ctx??=new Audio()
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
}
for(const event of ['click','keydown','touchend']){
  document.addEventListener(event,startAudio,true)
}
function focusRow(){
  const i=Math.round(feed.scrollTop/(feed.clientHeight*22/70))
  Array.from(feed.children).forEach((el,j)=>{
    el.classList.toggle('active',i===j)
    if(preview && i===j && j!==focusRow.last){
      focusRow.last=j
      play(rows[j].kind==='join')
    }
  })
}
feed.onscroll=focusRow
window.onresize=focusRow
const key=e=>[e.id,e.time,e.kind].join('/')
function render(events){
  $('login').hidden=true
  $('back').hidden=false
  $('empty').hidden=!!events.length
  feed.hidden=!events.length
  const prior=new Set(rows.map(key))
  const fresh=events.filter(e=>!prior.has(key(e)))
  const changed=fresh.length || rows.length!==events.length
  rows=events
  if(!changed)return
  feed.replaceChildren(...events.map(e=>{
    const el=document.createElement('article'), name=document.createElement('a')
    const action=document.createElement('b'), stamp=document.createElement('time')
    stamp.textContent=new Date(e.time).toLocaleString('ru-RU')
    name.textContent=e.name
    if(!preview && /^\d+$/.test(e.id))name.href='max://user/'+e.id
    action.className=e.kind
    action.textContent=({join:'подписался',leave:'отписался',removed:'удалён из канала'})[e.kind]
    el.append(stamp,name,action)
    return el
  }))
  feed.scrollTop=0
  focusRow()
  if(!preview && fresh.length && !first){
    play(fresh.every(e=>e.kind==='join'))
    feed.firstChild.animate([{opacity:0,transform:'translateY(-35px)'},{opacity:1,transform:'none'}],400)
  }
}
let first=true
const sessionKey='max-pulse.live'
function reset(msg){
  try{sessionStorage.removeItem(sessionKey)}catch{}
  generation++
  clearTimeout(timer)
  preview=false
  first=true
  rows=[]
  feed.replaceChildren()
  feed.hidden=$('back').hidden=$('empty').hidden=true
  $('login').hidden=false
  $('code').value=''
  statusLine.textContent=msg
}
$('back').onclick=()=>reset('Нет подключения')
$('demo').onclick=()=>{
  generation++
  clearTimeout(timer)
  preview=true
  focusRow.last=-1
  statusLine.textContent='Демо · Листайте вверх и вниз'
  render(['Анна Миронова','Илья Котов','Ирина Орлова','Денис Морозов','Олег Крылов'].map((name,i)=>({
    name,time:Date.now()-i*92000,kind:i%2?'leave':'join'
  })))
  feed.focus()
}
async function poll(token,run){
  try{
    const res=await fetch('https://8080-agrgxs2dr57zb2ml6uuuzturbq.instabox.tech/connect/live',{
      method:'POST',body:token,credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)
    })
    if(run!==generation)return
    if(res.status===403)return reset('Запросите новый код через /live')
    if(!res.ok)throw Error()
    const data=await res.json()
    if(run!==generation)return
    statusLine.textContent='● В эфире · '+(data.title||'MAX')
    if(first){
      try{sessionStorage.setItem(sessionKey,token)}catch{}
    }
    render(data.events)
    first=false
  }catch{
    if(run!==generation)return
    statusLine.textContent='Нет связи · Повтор через 5 секунд'
  }
  timer=setTimeout(()=>poll(token,run),5000)
}
$('login').onsubmit=e=>{
  e.preventDefault()
  connect($('code').value.trim())
}
function connect(token){
  if(!/^[\w-]{32}$/.test(token))return reset('Проверьте код из сообщения бота')
  $('login').hidden=true
  $('code').value=''
  statusLine.textContent='Подключение…'
  $('back').hidden=false
  clearTimeout(timer)
  poll(token,++generation)
}

let saved
try{saved=sessionStorage.getItem(sessionKey)}catch{}
if(saved)connect(saved)
