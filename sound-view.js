// Store offsets as fractions of the plot dimensions so resizing keeps the view.
function soundView(field,redraw){
  let z=1,u=0,v=0,box,frame;
  const get=id=>document.getElementById(id);
  const clamp=(a,min,max)=>Math.max(min,Math.min(max,a));
  function change(factor=1,cx=.5,cy=.5,dx=0,dy=0){
    const next=clamp(z*factor,1,8);
    u=clamp(cx+(u-cx)*next/z+dx,1-next,0);
    v=clamp(cy+(v-cy)*next/z+dy,1-next,0);
    z=next;
    field.classList.toggle('zoomed',z>1);
    get('soundScale').textContent=Math.round(z*100)+'%';
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;redraw();});
  }
  get('zoomIn').onclick=()=>change(1.5);
  get('zoomOut').onclick=()=>change(1/1.5);
  get('fitSound').onclick=()=>change(1/z);
  field.onkeydown=e=>{
    const keys={'+':[1.5],'=':[1.5],'-':[1/1.5],'0':[1/z],Home:[1/z],
      ArrowLeft:[1,.5,.5,.15,0],ArrowRight:[1,.5,.5,-.15,0],
      ArrowUp:[1,.5,.5,0,.15],ArrowDown:[1,.5,.5,0,-.15]};
    if(e.metaKey||e.ctrlKey||e.altKey||!Object.hasOwn(keys,e.key))return;
    e.preventDefault();change(...keys[e.key]);
  };
  function position(e){
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(field.getScreenCTM().inverse());
    return {x:(pt.x-box.left)/box.w,y:(pt.y-box.top)/box.h};
  }
  field.addEventListener('wheel',e=>{
    // Ordinary scrolling across the page should not unexpectedly zoom it.
    if(!e.ctrlKey&&!e.metaKey&&document.activeElement!==field)return;
    e.preventDefault();
    const p=position(e);
    change(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-150,150)*.004),p.x,p.y);
  },{passive:false});
  const pointers=new Map();
  let moved=false;
  field.onpointerdown=e=>{
    if(e.button!==0||pointers.size>=2)return;
    moved=pointers.size>0;
    pointers.set(e.pointerId,e);
    if(moved)for(const id of pointers.keys())field.setPointerCapture(id);
  };
  field.onpointermove=e=>{
    const last=pointers.get(e.pointerId);
    if(!last)return;
    if(!moved&&Math.hypot(e.clientX-last.clientX,e.clientY-last.clientY)<5)return;
    moved=true;
    field.setPointerCapture(e.pointerId);
    const a=position(last),b=position(e);
    if(pointers.size===2){
      const other=[...pointers.values()].find(t=>t.pointerId!==e.pointerId);
      const distance=t=>Math.hypot(t.clientX-other.clientX,t.clientY-other.clientY);
      const p=position(other);
      change(distance(e)/Math.max(1,distance(last)),(a.x+p.x)/2,(a.y+p.y)/2,(b.x-a.x)/2,(b.y-a.y)/2);
    }else if(z>1)change(1,0,0,b.x-a.x,b.y-a.y);
    pointers.set(e.pointerId,e);
  };
  field.onpointerup=field.onpointercancel=e=>pointers.delete(e.pointerId);
  field.addEventListener('click',e=>{
    if(moved){e.preventDefault();e.stopPropagation();}
  },true);
  return (left,top,right,bottom)=>{
    const w=right-left,h=bottom-top;
    box={left,top,w,h};
    return {x:t=>left+u*w+(t-left)*z,y:t=>top+v*h+(t-top)*z};
  };
}
