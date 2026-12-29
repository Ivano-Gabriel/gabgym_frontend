import React,{useEffect,useRef} from 'react';

// A rising field of heat, distorted at three scales. Keep the pixel buffer small
// on high-DPI phones and render only while the streak is actually visible.
export default function Ember(){
 const ref=useRef(null);
 useEffect(()=>{
  const canvas=ref.current;
  if(!window.matchMedia)return;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const w=canvas.width,h=canvas.height;
  const pixels=ctx.createImageData(w,h),data=pixels.data;
  const noise=new Float32Array(65536);
  for(let i=0;i<noise.length;i++)noise[i]=Math.random()-.5;
  function sample(x,y){
   const ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy;
   const j=(ix+iy*256)&65535;
   return (1-b)*(noise[j]*(1-a)+noise[(j+1)&65535]*a)+b*(noise[(j+256)&65535]*(1-a)+noise[(j+257)&65535]*a);
  }
  const colors=[[250,123,8,0],[255,133,6,155],[255,186,30,245],[251,124,5,255],[255,168,12,255],[255,228,86,255],[255,252,190,255],[255,255,246,255]];
  const palette=Array.from({length:256},(_,i)=>{
   const v=i*6.999/255,k=Math.floor(v);
   return colors[k].map((n,j)=>n+(colors[k+1][j]-n)*(v-k));
  });
  function draw(t){
   let n=0;
   for(let j=0;j<h;j++){
    const z=1-j/h,flow=z*5-t*3.6;
    const bend=.105*Math.sin(z*8-t*2.3)*z+.08*z;
    const width=.405*Math.pow(Math.max(.001,1-z),.83)*Math.min(1,Math.sqrt(Math.max(0,z-.05)*6));
    for(let i=0;i<w;i++){
     const x=(i/w-.5)*.92-bend;
     const swirl=sample(x*5+t*.45,flow);
     const veins=sample(12*x+swirl*2,flow*1.8);
     const u=x+(swirl*.48+veins*.17)*(.16+z*.66);
     const fine=sample(32*u,flow*3.4);
     const strand=sample(14*u+veins*1.6,flow*.85);
     const heat=(width-Math.abs(u)+.101*veins+.037*fine)*2.87+.065+swirl*.22+strand*.44;
     const c=palette[Math.min(255,Math.max(0,Math.floor(heat*255)))];
     data[n++]=c[0];data[n++]=c[1];data[n++]=c[2];
     data[n++]=c[3]*Math.min(1,Math.max(0,(z-.046)*48),(1-z)*9);
    }
   }
   ctx.putImageData(pixels,0,0);
   for(let i=0;i<10;i++){
    const phase=(i*.619+t*(.49+.013*i))%1;
    ctx.fillStyle='rgba(255,210,86,'+(.95-phase*.95)+')';
    ctx.beginPath();
    ctx.ellipse(w*(.5+.36*Math.sin(i*7.5+phase*.8)+.04*Math.sin(t*5+i)),h*(.87-.84*phase),.52+i%3*.18,1.4+phase,-.37,0,Math.PI*2);
    ctx.fill();
   }
  }
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible=true,frame,last=-100;
  function loop(ms){
   if(ms-last>=49){draw(ms/1750);last=ms;}
   frame=requestAnimationFrame(loop);
  }
  function sync(){
   cancelAnimationFrame(frame);
   if(document.hidden||!visible)return;
   if(reduce.matches)draw(.4);else frame=requestAnimationFrame(loop);
  }
  const observer=window.IntersectionObserver&&new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync();});
  observer?.observe(canvas);document.addEventListener('visibilitychange',sync);
  reduce.addEventListener?.('change',sync);sync();
  return ()=>{observer?.disconnect();cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',sync);reduce.removeEventListener?.('change',sync);};
 },[]);
 return <canvas ref={ref} width="124" height="154" aria-hidden="true" className="ember"/>;
}
