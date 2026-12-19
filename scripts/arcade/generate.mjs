// node scripts/arcade/generate.mjs — bake one transparent 15 fps strip per scene.
import { mkdirSync, writeFileSync } from "node:fs";
import { W, box, clipX, frame, line, png, poly, pose } from "./pixels.mjs";
import { amber, bot, cannon, launcher, rail, rocket, coral, crown, gold, gray, heart, ice, ink, lemon,
  mint, pink, silver, star, steel, team, white } from "./sprites.mjs";

const destination = new URL("../../src/ui/arcade/strips/", import.meta.url);
mkdirSync(destination, { recursive: true });
const sides = [1, -1];
const clamp = t => Math.max(0, Math.min(1,t));
const progress = (f, start, end) => clamp((f-start)/(end-start));
const arc = (f, start, end) => Math.sin(Math.PI*progress(f,start,end));
const ease = t => 1-(1-t)**3;
const C = W / 2, floor = 60;

function burst(x,y,age,radius,count,colors) {
  if (age < 0 || age >= 1) return;
  for(let i=0; i<count; i++){
    const a = i * 2.4 + 0.6;
    const dx = Math.cos(a)*radius*(0.6+(i%4)*0.13), dy = Math.sin(a)*radius*0.68;
    const r = ease(age);
    const tail = r-(1-age)*0.36;
    line(colors[i%colors.length],x+dx*tail,y+dy*tail,x+dx*r,y+dy*r,age<0.24?2:1);
  }
}
function flash(x,y,r,c) {
  if (r <= 0) return;
  for (const [radius,fill] of [[r,c],[r*0.63,white]]) {
    const points=[];
    for (let i=0; i<24; i++) {
      const a=i*Math.PI/12;
      const len=radius*(i%2 ? 0.36 : i%4 ? 0.77 : 1.15);
      points.push(x+Math.cos(a)*len,y+Math.sin(a)*len*0.8);
    }
    poly(fill,...points);
  }
}
function check(x,y,s,c = mint) {
  pose(x,y,s,0,()=>{
    box(ink,-13,-13,13,13,6);
    box(c,-11,-11,11,11,5);
    box(steel,-9,-9,9,9,4);
    line(c,-5,0,-2,4,3);
    line(c,-2,4,6,-5,3);
    line(white,-3,2,4,-5);
  },s);
}

// Fixed rails meet the top borders. The narrow piston follows the moving
// weapon, while the rail covers it as it retracts behind the frame.
function mount(side, y, reach, front) {
  const [dark,base,bright,light] = team(side);
  pose(side===1?0:W-1,0,side,0,()=>{
    if(!front) {
      if(y<=0) return;
      box(ink,24,0,33,y);
      box(gray,26,0,31,y);
      line(ice,27,0,27,y);
      line(steel,30,0,30,y,2);
      for(let j=y-5;j>0;j-=5)line(steel,27,j,30,j);
      box(ink,22,y-5,35,y+3,2);
      box(steel,23,y-4,34,y+2,1);
      line(bright,24,y-3,33,y-3);
      return;
    }
    const w=Math.round(46*reach);
    if(w<6)return;
    poly(ink,0,0,w,0,w-6,7,5,7);
    poly(steel,1,1,w-2,1,w-6,5,6,5);
    line(base,0,0,w-1,0);
    line(light,3,1,w-3,1);
    line(gray,8,4,w-8,4);
    if(w>=40) {
      box(ink,21,0,36,7,2);
      box(dark,22,0,35,5,1);
      for(let i=0;i<3;i++)line(bright,24+i*4,4,26+i*4,2,2);
    }
    if(reach<1)star(w-4,1,2,light);
  });
}

function shoot(f,kind) {
  const perfect = kind.startsWith("perfect");
  const banana = kind==="banana", beam=kind.endsWith("beam"), rockets=kind.endsWith("rocket");
  const hit = rockets ? 25 : beam ? 27 : 21;
  const age=f-hit;
  const reach=progress(f,0,4)-progress(age,17,21);
  const deployed=ease(progress(f,4,13))-progress(age,9,17)**2;
  const mountY=Math.round(-20+52*deployed+2*arc(f,11,15));
  const charge=progress(f,12,17);
  const clash=C+Math.round(4*Math.sin((f-17)*0.89));
  for (const side of sides) {
    const [,base,bright,light] = team(side);
    const kick=arc(f,17,23);
    const at=C-side*(14+Math.round(kick*4))-(side<0?1:0);
    mount(side,mountY+(rockets||banana?5:-6),reach,false);
    if(beam) {
      const muzzle=C-side*21;
      rail(muzzle,mountY,side,age>0?1-progress(age,0,4):charge,f);
      if(f>=17 && age<0) {
        const thick=7+Math.round(2*Math.sin(f*2));
        line(base,muzzle,32,clash,32,thick+4);
        line(bright,muzzle,32,clash,32,thick);
        line(white,muzzle,32,clash,32,3);
        for(const s of sides){
          let last=muzzle, y=32;
          for(let j=1;j<=6;j++){
            const u=muzzle+(clash-muzzle)*j/6;
            const v=j===6?32:32+s*(4+Math.sin(j*3.8+f)*3);
            line(light,last,y,u,v);last=u;y=v;
          }
        }
      }
    } else if(rockets) {
      const nose=C-side*(25+kick*4);
      launcher(nose,mountY+7,side,kick);
      if(f>=13&&f<17)star(nose,37,charge*4,gold);
      if(f>=17&&age<=4){
        for(let i=0;i<=6;i++){
          const t=progress(f-i,17,25);
          if(t<=0||t>=1)continue;
          const x=C-side*(25-22*t), y=37-5*t-20*Math.sin(t*Math.PI);
          const r=(7-i)*0.48;
          box(i<2?light:i%2?gray:ice,x-r,y-r,x+r,y+r,r*0.68);
        }
        if(age<0){
          const t=progress(f,17,25);
          rocket(C-side*(25-22*t),37-5*t-20*Math.sin(t*Math.PI),side,-1.02*Math.cos(t*Math.PI),f);
        }
      }
    } else {
      cannon(at,mountY+(banana?6:0),side,kick,f>17?0:Math.round(charge*5),banana);
      if(f>=12&&f<=17) {
        star(at+side*2,32,1+charge*5,light);
        for (let i=0;i<6;i++) {
          const a=i*1.04+f*0.4, r=4+(17-f)*2;
          line(bright,at+Math.cos(a)*r,32+Math.sin(a)*r,at+Math.cos(a)*(r+2),32+Math.sin(a)*(r+2));
        }
      }
      if(f>=18&&age<=0) {
        const tip=C+side*age*4;
        flash(at+side*2,32,(1-age)*2,banana?gold:bright);
        line(base,at,32,tip,32,6);
        line(bright,at,32,tip,32,4);
        line(white,at,32,tip,32,2);
        box(light,tip-4,28,tip+4,36,2);
        box(white,tip-3,30,tip+3,34,2);
      }
    }
    mount(side,mountY,reach,true);
    if(age>=1&&age<12){
      const t=(age-1)/11;
      for(let i=0;i<11;i++){
        const a=i*0.29-1.42;
        const r=9+ease(t)*42;
        const sx=C+side*Math.cos(a)*r,sy=32+Math.sin(a)*r*0.63;
        line(perfect?lemon:light,sx,sy,sx-side*Math.sin(a)*5,sy+Math.cos(a)*4,t<0.4?2:1);
      }
    }
  }
  if(beam&&f>=17&&age<0){
    flash(clash,32,9+Math.sin(f*2)*2,pink);
    for(const s of sides)star(clash+Math.sin(f*1.4)*4,32+s*(11+f%4*3),2,ice);
  }
  if(age>=0){
    burst(C,32,age/17,55,26,perfect?[gold,lemon,white]:[team(1)[3],white,team(-1)[2],lemon]);
    if(rockets){
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4, radius=8+ease(progress(age,0,12))*19;
        const x=C+radius*Math.cos(a),y=32+radius*0.73*Math.sin(a);
        const r=8*(1-progress(age,1,12));
        if(r>=1){
          box(age<3?amber:gray,x-r,y-r,x+r,y+r,r/2);
          box(age<3?gold:silver,x-r+1,y-r,x+r-1,y+r*0.35,r/2);
        }
      }
    }
    flash(C,32,[14,26,27,23,17,11,6][age]??0,perfect?gold:beam?pink:lemon);
  }
  if(perfect&&age>=5&&age<22){
    const scale=1+0.29*arc(age,5,11)-progress(age,16,22)**2;
    pose(C,31,scale,0,()=>{
      for(const s of sides)pose(0,0,s,0,()=>{
        for(let i=0;i<3;i++){
          const top=-6+i*6,end=39-i*7;
          poly(amber,8,top,end,top-5,end-6,top+2,9,top+6);
          poly(gold,8,top,end,top-6,end-5,top,9,top+4);
          line(lemon,9,top,end,top-6);
        }
      });
      box(ink,-16,-16,16,16,9); box(gold,-14,-14,14,14,7);
      box(lemon,-13,-13,13,13,7); box(amber,-11,-11,11,11,6);
      flash(0,0,10,lemon);
    },scale);
    for(const s of sides)star(C+s*32,22+s*9,4*arc(age,s+6,s+18));
  }
}

function dust(x,f) {
  if(f<0 || f>6) return;
  for(const s of sides){
    const dx=x+s*(12+f*2);
    line(gray,dx,60,dx+s*(7-f),60);
    line(silver,dx+2*s,58-f,dx+s*(8-f),58-f,2);
    line(white,dx,57-f,dx+s*(5-f),57-f);
  }
}
function hammer(x,y,angle) {
  pose(x,y,1,angle,()=>{
    box(ink,-3,-35,3,7,1);
    box(gold,-1,-31,1,6);
    box(ink,-14,-42,14,-25,3);
    box(steel,-12,-40,12,-27,2);
    box(gray,-11,-39,11,-36);
    for(const s of sides)pose(0,0,s,0,()=>{
      box(ink,8,-44,16,-23,2);
      box(gold,9,-42,15,-25,1);
      line(lemon,10,-41,14,-41);
      line(amber,9,-27,15,-27,2);
      line(white,13,-37,13,-31,2);
    });
    poly(gold,0,-39,5,-39,1,-35,4,-35,-3,-28,-1,-33,-5,-33);
  });
}
function confetti(age) {
  if(age<0 || age>=1) return;
  for(let i=0;i<48;i++){
    const x = C+Math.sin(i*2.7)*(12+age*(35+(i%5)*11));
    const y = 42-age*(107+i%7*14)+age*age*204;
    if(y>64)continue;
    const c=[mint,gold,coral,lemon,team(1)[3],pink,white][i%7];
    line(c,x,y,x+Math.cos(i+age*12)*2,y+2,2);
  }
}

// Projectors unfold from the floor. The front rim masks the bots as they
// pass through, so no feet, hands or antennae pop into view at the edges.
const gate=14;
function portal(time,side,front) {
  const opening=ease(progress(time,0,6)) - progress(time,14,20)**2;
  if(opening<=0)return;
  const [dark,base,bright,light]=team(side);
  pose(side===1?gate:W-1-gate,floor+1,side,0,()=>{
    const h=Math.round(51*opening);
    const w=Math.round(9*opening);
    if(!front){
      poly(dark,-w,-h+6,0,-h,w,-h+6,w,-5,0,0,-w,-5);
      for(let y=-h+7;y<-5;y+=4)line(base,-w+1,y,w-1,y);
      line(bright,w,-h+7,w,-5,2);
      line(light,0,-h,w,-h+7);
      line(light,0,0,w,-5);
      return;
    }
    line(bright,-w,-h+6,0,-h,2);
    line(light,-w,-h+6,-w,-4,2);
    line(bright,-w,-4,0,0,2);
    if(time>=6&&time<=14){
      line(white,0,-h+2,0,-2);
      for(let i=0;i<6;i++) {
        const y=-4-((time*4+i*17)%43);
        line(i%2?light:bright,-3,y,2+(time+i)%4,y);
      }
    }
    box(ink,-w-2,0,w+2,4,2); box(base,-w,1,w,2);
    box(light,-w/2,1,w/2,2);
    star(0,-h,3,light);
    for(let i=0;i<4;i++)star(-w-2-i%2*2,-(time*3+i*11)%h,1,light);
  });
}

function bouquet(x,y,angle) {
  pose(x,y,1,angle,()=>{
    poly(ink,-9,-11,9,-11,1,4,-2,4);
    poly(gold,-8,-10,8,-10,0,3);
    poly(lemon,-7,-9,-1,-9,0,1);
    line(mint,-3,-9,-9,-14,3);line(mint,3,-8,9,-14,3);
    for(const [dx,dy,c] of [[0,-15,pink],[-6,-11,coral],[6,-11,coral],[0,-9,white]]){
      box(ink,dx-4,dy-4,dx+4,dy+4,3);
      box(c,dx-3,dy-3,dx+3,dy+3,2);
      box(gold,dx-1,dy-1,dx+1,dy+1,1);
      line(white,dx-1,dy-2,dx,dy-2);
    }
    box(coral,-3,-3,3,0,1);
    box(white,-1,-2,1,-1);
  });
}
function boots(x,age) {
  for(const s of sides) {
    box(ink,x+s*6-6,54,x+s*6+5,60,2);
    box(team(1)[1],x+s*6-5,55,x+s*6+4,58,1);
    line(ice,x+s*6+1,56,x+s*6+3,56);
    for(let i=0;i<5;i++){
      const n=(age+6*i)%24;
      const r=3-n/9;
      const sx=x+s*6+Math.sin(n*0.52)*3;
      box(i%2?gray:silver,sx-r,51-n-r,sx+r,51-n+r,r/2);
    }
  }
}

function gag(t, kind, a, b, after) {
  const left=C-22,right=C+22;
  if(kind==="flowers"){
    const offer=progress(t,0,7);
    a.hand=[13+5*offer,-9-5*offer];
    a.mood="love";
    b.mood=t<12?"shock":t<23?"angry":t<36?"shock":"happy";
    const aim=ease(progress(t,10,16))-progress(t,23,29)**2;
    b.hand=[16,-12-13*aim];
    after.push(()=>{
      if(t<18)heart(left,12-Math.sin(t*0.32)*2,0.7*arc(t,0,18)**0.4);
      const fly=progress(t,19,34);
      bouquet(left+13+5*offer+10*fly,50-5*offer-24*arc(t,19,34),0.18+fly*(2*Math.PI-0.4));
      if(aim>0) {
        pose(right-16,48-13*aim,aim,(aim-1)*1.3,()=>{
          box(ink,-18,-5,4,5,2);
          box(steel,-17,-4,3,3,2);
          box(ice,-12,-4,1,-2,1);
          line(coral,-12,1,-4,1);
          box(team(-1)[1],-17,-5,-13,4,1);
          star(-18,0,2+t%3,pink);
        },aim);
      }
      if(t>=19&&t<=22){
        line(coral,C-11,35,left-12,35,10);
        line(white,C-11,35,left-12,35,4);
        flash(left,38,20-(t-19)*3,lemon);
      }
      if(t>=20&&t<48){
        boots(left,t-20);
        burst(left,39,(t-20)/12,34,18,[ice,lemon,team(1)[2]]);
      }
      if(t>=36&&t<46)heart(right,12,0.85);
      if(t>=46)flash(left,38,Math.max(0,20-(t-46)*4),team(1)[3]);
    });
    if(t>=46)a.mood="dizzy";
    return t<20||t>=48;
  }
  if(kind==="gift"){
    const hit=progress(t,18,21)-progress(t,30,34);
    a.mood=t<18?"happy":"dizzy";
    b.mood=t<14?"blink":"happy";
    a.lift=hit*8;
    a.angle=-0.68*hit;
    b.hand=[16,-12];
    after.push(()=>{
      if(t>=44)return;
      const y=-12+61*progress(t,0,9)**2-5*arc(t,9,13)-2*arc(t,15,18)+34*progress(t,38,44)**2;
      dust(C,t-9);
      box(ink,C-10,y-9,C+10,y+9,1);
      box(coral,C-9,y-8,C+9,y+8);
      box(gold,C-2,y-8,C+2,y+8);
      line(lemon,C-8,y+5,C+8,y+5);
      if(t<25){
        pose(C+16*progress(t,18,25),y-10-47*progress(t,18,25),1,progress(t,18,25)*2,()=>{
          box(ink,-12,-3,12,3,1);box(amber,-11,-2,11,2);line(lemon,-10,-2,10,-2);
          for(const s of sides)box(gold,s*4-3,-8,s*4+3,-3,2);
          box(lemon,-2,-6,2,-2,1);
        });
      }
      if(hit>0){
        const x=C-24*hit,y=41-hit*15;
        for(let i=0;i<8;i++){
          line(silver,C+i*(x-C)/8,41+(y-41)*i/8+(i%2?2:-2),
            C+(i+1)*(x-C)/8,41+(y-41)*(i+1)/8+(i%2?-2:2),2);
        }
        box(ink,x-8,y-7,x+7,y+7,3);
        box(coral,x-7,y-6,x+5,y+6,3);
        box(white,x-4,y-5,x+1,y-4);
        box(pink,x-2,y+1,x+5,y+4,2);
        line(lemon,x+5,y-4,x+5,y+5,2);
      }
      if(t>=21)burst(left-5,27,(t-21)/12,31,16,[lemon,white,gold]);
      if(t>=32)dust(left,t-32);
      if(t>=33)for(let i=0;i<3;i++)star(left+Math.cos(i*2.1+t*0.4)*12,13+Math.sin(i*2.1+t*0.4)*3,2);
    });
    return true;
  }
  // An empty battery, a helpful friend and rather too much voltage.
  const powered=progress(t,13,26);
  const launch=progress(t,27,34)**2,fall=progress(t,39,45)**2;
  a.mood=t<17?"blink":t<26?"happy":"shock";
  b.mood=t<26?"happy":"shock";
  a.height=0.76+0.24*powered-0.25*arc(t,44,49);
  a.lift=78*(launch-fall);
  b.hand=[16,-11-6*arc(t,8,28)];
  after.push(()=>{
    if(t<27){
      box(ink,left-10,7,left+10,17,2);box(silver,left+9,10,left+11,14);
      box(ice,left-9,8,left+9,16,1);box(steel,left-8,9,left+8,15);
      for(let i=0;i<=powered*3;i++)box(powered>0?mint:coral,left-7+i*4,10,left-5+i*4,14);
    }
    if(t>=9&&t<28){
      for(let i=0;i<6;i++){
        const x=C-10+i*4,y=t%3;
        line(i%2?lemon:mint,x,40+(i%2?-3:3)+y,x+4,40+(i%2?3:-3)+y,2);
      }
    }
    if(t>=27&&t<=34){
      for(const s of sides){
        const x=left+s*6,y=floor-a.lift;
        poly(gold,x-4,y,x+4,y,x,y+13+t%3*3);
        poly(white,x-2,y,x+2,y,x,y+9);
      }
      dust(left,t-27);
    }
    if(t>=34&&t<42)star(left,7,5*arc(t,34,42));
    if(t>=45)dust(left,t-45);
  });
  return true;
}

// Feet stay on the same baseline between the shared entrance and exit.
function skit(time,kind,special) {
  const end=special?86:78;
  const door=Math.min(time,end-time);
  for(const s of sides)portal(door,s,false);
  const mask=door<15?gate:0;
  clipX(mask,W-mask,()=>{
    const eventEnd=end-18;
    const t=time-18;
    let f;
    if(time<18) f=10*progress(time,5,18);
    else if(time>eventEnd) f=30+8*progress(time,eventEnd,end-5);
    else f=10+20*t/(eventEnd-18);
    actors(f,kind,t,special);
  });
  for(const s of sides)portal(door,s,true);
}

function actors(f,kind,t,special) {
  const enter = progress(f,0,7), exit = progress(f,30,38);
  const spread = 22+56*((1-enter)**2+exit**2);
  const walk = f<7 || f>30;
  const stride = walk ? Math.round(Math.sin(f*1.7)*4) : 0;
  let left = C-spread, right = C+spread;
  const a = { stride,lift: Math.abs(stride),angle: walk?0.12:0 };
  const b = { ...a, stride:-stride };
  if(f>=7 && f<9) a.height=b.height=1-0.12*arc(f,7,9);
  if(f>=9 && f<=10) a.mood=b.mood="blink";
  let drawLeft=true,drawRight=true;
  const after = [];
  if(special){
    if(t>=0&&t<=50)drawLeft=gag(t,kind,a,b,after);
    else if(kind==="flowers"){
      if(t<0)after.push(()=>bouquet(left+13,50-a.lift,0.18));
      else after.push(()=>bouquet(right-16,45-b.lift,-0.22));
    }
  } else if (kind==="bump") {
    const wind = arc(f,7,13), hit = progress(f,12,15)-progress(f,19,23);
    const spring = arc(f,19,28);
    left-=4*wind+6*spring; right+=4*wind+6*spring;
    a.hand=b.hand=[14+3*hit-5*wind,-11-8*hit-3*wind];
    a.angle=b.angle=0.09*hit-0.18*wind;
    a.lift=b.lift=a.lift+spring*8;
    if(f>=15 && f<29) a.mood=b.mood="happy";
    if(f>=15) after.push(()=>{
      burst(C,41,(f-15)/10,41,20,[lemon,white,gold]);
      flash(C,41,Math.max(0,13-(f-15)*3),gold);
      star(C,27,6*arc(f,16,25));
    });
  } else if (kind==="miss") {
    const lunge=progress(f,11,16)-progress(f,24,29);
    const fall=progress(f,14,18)-progress(f,23,28);
    const dodge=progress(f,10,14)-progress(f,25,30);
    left+=lunge*12;
    right+=dodge*14;
    a.angle=1.57*fall-0.25*arc(f,7,12);
    a.hand=[14+12*lunge-14*fall,-11-6*lunge];
    a.lift+=arc(f,11,18)*10+fall*4;
    b.angle=-dodge*0.23;
    b.lift+=arc(f,10,17)*10;
    if(lunge>0) a.mood=f>=17?"dizzy":"angry";
    if(dodge>0) b.mood=f>=17?"happy":"shock";
    if(f>=17 && f<=26)after.push(()=>{
      dust(C+9,f-17);
      for(let i=0;i<3;i++)star(C+9+Math.cos(i*2.1+f*0.5)*12,28+Math.sin(i*2.1+f*0.5)*4,2);
    });
  } else if(kind==="hammer"){
    if(f>=7 && f<29){
      const swing=progress(f,12,16)**2;
      const squash=progress(f,15,17)-progress(f,20,23);
      const bounce=arc(f,22,29);
      const hx=left+16,hy=50-9*swing;
      const angle=0.25-0.58*arc(f,7,13)+1.54*swing;
      a.hand=[16,hy-floor];
      a.mood=swing===1?"happy":"angry";
      b.mood=f<16?"shock":"dizzy";
      b.height=1-0.67*squash;
      b.lift+=bounce*14;
      if(f<16)hammer(hx,hy,angle);
      else if(f<=20)after.push(()=>hammer(hx,hy,angle));
      if(f>=16)after.push(()=>{
        dust(right,f-16);
        burst(right,43,(f-16)/8,34,13,[gold,white,lemon]);
        if(f>=22) star(right+15,14,3*arc(f,22,29));
      });
    }
  } else if(kind==="pop"){
    if(f>=10 && f<=26){
      const t=arc(f,10,15);
      a.height=b.height=1-0.32*t;
      a.mood=b.mood=f<14?"angry":"shock";
      a.hand=b.hand=[16,-17];
      if(f>=15 && f<=22)drawLeft=drawRight=false;
      a.lift=b.lift=arc(f,22,29)*9;
      if(f>=23)a.mood=b.mood="happy";
    }
    if(f>=15)after.push(()=>{
      for(const s of sides) flash(C+s*20,42,Math.max(0,21-(f-15)*4),team(s)[2]);
      confetti((f-15)/17);
    });
  } else if(kind==="truce"){
    const shake=progress(f,7,11)-progress(f,17,20);
    a.hand=b.hand=[14+3*shake,-11-3*shake+shake*Math.sin(f*1.7)*2];
    a.back=[-12,-9-11*progress(f,14,19)];
    if(f>26)a.back=[-12,-9];
    if(f>=10 && f<28) a.mood=b.mood="happy";
    if(f>=17 && f<=26) {
      a.mood="angry";
      if(f>=22) b.mood="shock";
      after.push(()=>{
        const x=left-14,y=34;
        box(ink,x-5,y-12,x+3,y+3,1);
        box(steel,x-4,y-11,x+2,y,1);
        box(silver,x-4,y-10,x-2,y);
        box(gold,x-5,y-10,x+3,y-8);
        if(f>=22){
          line(mint,x,y-11,x,y-20);
          heart(x,y-22);
        }
      });
    }
  } else if(kind==="hug"){
    const t=progress(f,9,14)-progress(f,25,29);
    left+=t*9; right-=t*9;
    a.angle=b.angle=0.05*t;
    a.hand=b.hand=[14-2*t,-11-3*t];
    a.lift=b.lift=a.lift+arc(f,9,15)*5;
    if(t>0)a.mood=b.mood="love";
    if(f>=13 && f<30)after.push(()=>{
      heart(C,19-(f-13)*0.6,arc(f,12,31)**0.4);
      for(const s of sides)star(C+s*12,12,3*arc(f,13,26));
    });
  } else if(kind.startsWith("crown")){
    const side=kind==="crown-blue"?1:-1;
    const king=side===1?a:b, fan=side===1?b:a;
    if(f>=8 && f<15)crown(C-side*22, -4+29*progress(f,8,15)**2,-0.12);
    if(f>=15){
      king.crowned=true;
      king.height=1-0.15*arc(f,14,19);
      king.lift+=arc(f,19,27)*8;
      king.mood="happy";
      fan.mood="shock";
      if(f<28)fan.height=1-0.28*arc(f,15,27);
      after.push(()=>{
        for(const s of sides)star(C-side*22+s*14,13,5*arc(f,14,25));
        burst(C-side*22,18,(f-15)/10,37,12,[lemon,gold,white]);
      });
    }
  }
  for (const [x, body, side] of [[left,a,1],[right,b,-1]]) {
    const width = 13 - Math.round(body.lift * 0.4);
    box(ink,x-width,floor,x+width,floor+2,1);
    line(team(side)[0],x-width+3,floor+1,x+width-3,floor+1);
    dust(x,f-6);
  }
  // A gentle idle bob keeps the reaction readable during longer holds.
  if(t>0&&f<30){
    if(!a.lift&&a.height===undefined)a.lift=Math.max(0,Math.sin(t*0.42));
    if(!b.lift&&b.height===undefined)b.lift=Math.max(0,Math.sin(t*0.42+1.6));
  }
  if(drawRight)bot(-1,right,floor,b);
  if(drawLeft)bot(1,left,floor,a);
  for(const draw of after) draw();
}

function undo(f) {
  const x = C-22-62*(1-ease(progress(f,0,9)))-62*progress(f,16,26)**2;
  const scrub = arc(f,7,19);
  const y=43-Math.sin(f*2)*8*scrub;
  if(f<17)check(C+6,41,1.15*(1-progress(f,9,17)));
  bot(1,x,floor,{stride:Math.round(Math.sin(f*1.4)*4),hand:[16,y-floor],mood:f<17?"angry":"happy"});
  box(ink,x+17,y-5,x+27,y+4,1);
  box(ice,x+18,y-4,x+26,y+3,1);
  box(pink,x+18,y-4,x+21,y+3);
  burst(C+6,41,(f-12)/9,28,12,[mint,white]);
}

const shots = ["shot","beam","rocket","perfect","perfect-beam","perfect-rocket","banana"];
const gags = ["flowers","gift","battery"];
for(const kind of [...shots,...gags,"bump","miss","hammer","pop","truce","hug","crown-blue","crown-red","undo"]) {
  const fire = shots.includes(kind);
  const special = gags.includes(kind);
  const length = fire ? (kind.endsWith("beam")?49:kind.endsWith("rocket")?47:43)
    : kind==="undo" ? 27 : special ? 87 : 79;
  const frames = Array.from({length},(_,i)=>frame(()=> {
    if(fire) shoot(i,kind);
    else if(kind==="undo") undo(i);
    else skit(i,kind,special);
  }));
  writeFileSync(new URL(kind+".png",destination),png(frames));
}
