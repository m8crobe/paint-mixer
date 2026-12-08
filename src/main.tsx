import {createRoot} from 'react-dom/client'
import {useEffect,useRef} from 'react'
import {Field,W,H} from './graphics/field'
import {canvasRenderer} from './graphics/canvas'
function Prototype(){
 const board=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const c=board.current!,f=new Field();f.seed()
  const renderer=canvasRenderer(c,f);renderer.draw()
  let last:[number,number]|null=null
  c.onpointerdown=e=>{last=[e.offsetX,e.offsetY];c.setPointerCapture(e.pointerId)}
  c.onpointermove=e=>{if(last){f.stroke(e.offsetX,e.offsetY,e.offsetX-last[0],e.offsetY-last[1]);last=[e.offsetX,e.offsetY];renderer.draw()}}
  c.onpointerup=()=>{last=null}
  return ()=>renderer.dispose()
 },[])
 return <canvas ref={board} width={W} height={H}/>
}
createRoot(document.querySelector('#root')!).render(<Prototype/>)
