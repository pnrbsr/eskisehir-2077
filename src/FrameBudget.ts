export function pixelRatio(width:number,height:number,native:number,mobile:boolean,quality:number,scale:number){
  const ceiling=mobile?[.9,1.25,1.65]:[.85,1,1.5];
  const pixels=mobile?[420000,820000,1350000]:[1100000,2100000,3800000];
  return Math.min(native,ceiling[quality],Math.sqrt(pixels[quality]/(width*height)))*scale;
}

export class FrameBudget {
  ms=20;
  scale=1;
  private previous=0;
  private next=0;
  private samples=0;
  update(now:number,mobile:boolean){
    const elapsed=now-this.previous;
    this.previous=now;
    // Ignore tab switches and paused frames. Require sustained load before resizing.
    if(elapsed<=0||elapsed>=200)return;
    this.ms+=.1*(Math.min(100,elapsed)-this.ms);
    if(++this.samples<10||now<this.next)return;
    this.samples=0;
    const slow=this.ms>(mobile?34:24), fast=this.ms<(mobile?24:18);
    if(slow)this.scale=Math.max(.6,this.scale-.1);
    else if(fast)this.scale=Math.min(1,this.scale+.05);
    this.next=now+(slow?700:1500);
  }
}
