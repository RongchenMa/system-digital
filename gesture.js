// A deliberate open-palm sweep, independent of camera and rendering code.
function createSweepDetector({windowMs=700,cooldownMs=1800,maxGapMs=260,minSpan=.34,minSpeed=.62,minSamples=4}={}){
 let samples=[],lastTrigger=-Infinity,lastTime=-Infinity;
 return {
  reset(){samples=[];lastTime=-Infinity;},
  update({x,y,time,openness=1}){
   if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(time))return null;
   if(time<=lastTime)return null;
   if(time-lastTime>maxGapMs)samples=[];
   lastTime=time;
   if(openness<.45){samples=[];return null;}
   samples=samples.filter(p=>time-p.time<=windowMs);samples.push({x,y,time});
   if(time-lastTrigger<cooldownMs){samples=samples.slice(-1);return null;}
   if(samples.length<minSamples)return null;
   for(let i=0;i<=samples.length-minSamples;i++){
    const first=samples[i],dt=(time-first.time)/1000,dx=x-first.x,dy=y-first.y,span=Math.hypot(dx,dy);
    if(span<minSpan||dt<.12||span/dt<minSpeed)continue;
    let travel=0;for(let j=i+1;j<samples.length;j++)travel+=Math.hypot(samples[j].x-samples[j-1].x,samples[j].y-samples[j-1].y);
    if(span/Math.max(travel,.001)<.72)continue;
    lastTrigger=time;samples=[{x,y,time}];
    return {axis:Math.abs(dx)>=Math.abs(dy)?'x':'y',direction:Math.abs(dx)>=Math.abs(dy)?Math.sign(dx):Math.sign(dy),span,speed:span/dt};
   }
   return null;
  }
 };
}
