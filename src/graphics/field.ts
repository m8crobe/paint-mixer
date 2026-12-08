import {absorb, rgb, sample, type RGB} from '../color'
export const W=680,H=404
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)}
const coeff=(hex:string)=>rgb(hex).map(absorb) as RGB
// RGBA-like cells store height and local K/S in three bands.
export class Field {
 data=new Float32Array(W*H*4)
 private scratch=new Float32Array(this.data.length)
 clear(){this.data.fill(0)}
 deposit(x:number,y:number,hex:string,grams:number){
  const radius=6+9*Math.cbrt(grams),color=coeff(hex)
  for(let j=Math.max(1,Math.floor(y-radius*1.2));j<Math.min(H-1,y+radius*1.2);j++)
   for(let i=Math.max(1,Math.floor(x-radius*1.4));i<Math.min(W-1,x+radius*1.4);i++){
    const dx=(i-x)/(radius*1.14),dy=(j-y)/radius,a=Math.atan2(dy,dx)
    const r=Math.hypot(dx,dy)*(1+.08*Math.sin(3*a)+.036*Math.cos(7*a))
    if(r>=1) continue
    const h=(1-r*r)**.62*(2+2*Math.cbrt(grams))*(1+.12*Math.cos(r*24-2*a))
    const k=(j*W+i)*4,prev=this.data[k],total=prev+h
    this.data[k]=total
    for(let c=0;c<3;c++)this.data[k+1+c]=(this.data[k+1+c]*prev+color[c]*h)/total
   }
 }
 seed(){
  this.clear()
  // Three palette-knife pulls. Varying widths, lifted lips and nested veins
  // are sampled into the very same editable field used for added paint.
  const colors=sample.map(p=>rgb(p.hex))
  const blend=(a:RGB,b:RGB,t:number)=>a.map((v,i)=>v+(b[i]-v)*t) as RGB
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const u=(x/W-.50)*1.92,v=(y/H-.49)*1.82+u*.34
   for(let layer=0;layer<3;layer++){
    const center=[-.152,.012,.14][layer], shift=[-.035,.008,.025][layer]
    const a=(u-shift)/[.58,.67,.55][layer]
    if(Math.abs(a)>=1)continue
    const bend=.085*Math.sin(a*3.5+layer*.9)-.025*Math.cos(a*7)
    const taper=(1-a*a)**(.49+.06*layer)
    const width=[.17,.185,.14][layer]*taper*(1+.12*Math.sin(7*a+layer))
    const grain=Math.sin(x*.39+y*.13)*Math.sin(x*.08-y*.27)
    const n=(v-center-bend)/width
    const edge=Math.abs(n)+.013*Math.sin(x*.52+layer)+.007*grain+.026*Math.sin(a*19+n*3)
    if(edge>=1)continue
    const fold=n+.16*Math.sin(a*4.9+n*2+layer)+.07*Math.sin(a*9+n*5)
    const bands=Math.sin(fold*8+a*3.2+layer*1.3)
    const wave=fold*50+2.8*Math.sin(a*4+fold*2)+a*7
    const ridge=(.5+.5*Math.sin(wave))**5, fine=(.5+.5*Math.sin(wave*3.71+a*6))**7
    const lip=Math.exp(-((edge-.9)**2)/.0021)
    const thickness=smooth((1-edge)*12)*(.7+2.1*(1-n*n)+ridge*1.85+fine*.55+lip*2.7+.18*grain)
    const base=layer===0?colors[2]:layer===1?colors[0]:colors[1]
    const vein=layer===0?colors[0]:layer===1?colors[2]:colors[0]
    let tint=blend(base,vein,smooth((bands+.38)*.82)*(.88-.18*Math.sin(a*5)))
    const darkVein=smooth((Math.sin(fold*4.8+a*3+.8)-.23)*2.2)
    tint=blend(tint,layer===1?colors[1]:colors[2],darkVein*(layer===1?.96:.60))
    const k=(y*W+x)*4
    this.data[k]=thickness+this.data[k]*.45
    for(let c=0;c<3;c++)this.data[k+1+c]=absorb(tint[c])
   }
  }
 }
 stroke(x:number,y:number,dx:number,dy:number,fold=false){
  const length=Math.hypot(dx,dy)
  if(length<.01)return
  const steps=Math.ceil(length/7)
  for(let i=1;i<=steps;i++)this.pull(x-dx+dx*i/steps,y-dy+dy*i/steps,dx/steps,dy/steps,fold)
 }
 private pull(x:number,y:number,dx:number,dy:number,fold:boolean){
  const radius=29,len=Math.hypot(dx,dy),data=this.data,old=this.scratch
  const x0=Math.max(1,Math.floor(x-radius)),x1=Math.min(W-2,Math.ceil(x+radius))
  const y0=Math.max(1,Math.floor(y-radius)),y1=Math.min(H-2,Math.ceil(y+radius))
  const margin=15
  for(let j=Math.max(0,y0-margin);j<=Math.min(H-1,y1+margin);j++){
   const start=(j*W+Math.max(0,x0-margin))*4,end=(j*W+Math.min(W,x1+margin+1))*4
   old.set(data.subarray(start,end),start)
  }
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
   const rx=i-x,ry=j-y,r=Math.hypot(rx,ry)/radius
   if(r>=1)continue
   const k=(j*W+i)*4, force=smooth(1-r),shear=fold?Math.sin((rx*dy-ry*dx)/len*.22)*force*.45:0
   const sx=Math.max(0,Math.min(W-2,i-force*dx+dy*shear)),sy=Math.max(0,Math.min(H-2,j-force*dy-dx*shear))
   const ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy
   const first=(iy*W+ix)*4,ids=[first,first+4,first+W*4,first+W*4+4],weights=[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy]
   const retain=fold?.15:.23
   let h=old[k]*retain
   const pigments=([1,2,3].map(c=>old[k+c]*h))
   for(let u=0;u<4;u++){
    const w=old[ids[u]]*weights[u]*(1-retain)
    h+=w
    for(let c=0;c<3;c++)pigments[c]+=old[ids[u]+c+1]*w
   }
   data[k]=h
   for(let c=0;c<3;c++)data[k+c+1]=h>.00001?pigments[c]/h:0
  }
 }
}
