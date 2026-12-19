import { box, color, line, poly, pose } from "./pixels.mjs";

const colors = list => list.split(" ").map(color);
export const [ink, steel, gray, silver, ice, white, gold, lemon, amber, coral, pink, mint] =
  colors("060b1b 202b49 536687 95acca d5e6f5 ffffff ffa41b fff58a b54b19 ff365e ff96b7 42ffc2");
const blue = colors("173a9b 236afa 19bfff 63f4ff");
const red = colors("98214b f22d50 ff5c53 ffa576");
export const team = side => side === 1 ? blue : red;

export function star(x, y, size, c = lemon) {
  if (size < 1) return;
  line(c, x-size, y, x+size, y);
  line(c, x, y-size-1, x, y+size+1);
  box(white, x-1, y-1, x+1, y+1, 1);
}
export function heart(x, y, scale = 1) {
  pose(x,y,scale,0,() => {
    poly(ink, -6,-3,-4,-5,-2,-5,0,-3,2,-5,4,-5,6,-3,6,0,0,6,-6,0);
    poly(coral, -5,-3,-4,-4,-2,-4,0,-2,2,-4,4,-4,5,-3,5,0,0,5,-5,0);
    line(pink,-4,-1,0,3);
    line(white,-4,-2,-3,-3);
  },scale);
}
export function crown(x,y,angle = 0) {
  pose(x,y,1,angle,() => {
    poly(ink,-10,-10,-4,-6,0,-12,4,-6,10,-10,8,1,-8,1);
    poly(gold,-9,-8,-4,-4,0,-10,4,-4,9,-8,7,0,-7,0);
    poly(lemon,-9,-8,-4,-4,0,-10,0,-3,-7,-3);
    box(amber,-7,-2,7,-1);
    box(lemon,-6,-2,6,-2);
    box(coral,-1,-5,1,-3,1);
    line(white,-6,0,-3,0);
    for(const a of [-1,1]) box(lemon,a*9-1,-9,a*9+1,-7,1);
  });
}
function face(mood, c) {
  for (const s of [-1,1]) pose(3+4*s,-23,s,0,() => {
    if (mood === "happy") {
      line(c,-2,1,0,-1,2); line(c,0,-1,2,1,2);
    } else if (mood === "dizzy") {
      line(lemon,-2,-2,2,2); line(lemon,-2,2,2,-2);
    } else if (mood === "angry") {
      line(c,-1,1,2,-1,2); line(white,1,0,2,-1);
    } else if (mood === "blink") {
      line(c,-1,0,2,0);
    } else if (mood === "love") {
      line(coral,-2,-1,0,1,2); line(coral,0,1,2,-1,2);
    } else {
      const r = mood === "shock" ? 2 : 1;
      box(c,-r,-2,r,2,1);
      box(white,-r,-1,0,0);
      if (mood === "shock") box(ink,0,-1,1,1);
    }
  });
  if (mood === "happy" || mood === "love") {
    line(pink,-5,-20,-3,-20); line(pink,10,-20,11,-20);
  }
}

// The scout has triangular antennae. The brawler has ram horns and a split brow.
function helmet(side, mood) {
  const [dark, base, bright, light] = team(side);
  if (side === 1) {
    for (const s of [-1,1]) pose(s*9,-31,s,0,() => {
      poly(ink,-7,0,5,-10,6,3,-4,3);
      poly(bright,-4,0,4,-7,4,0);
      poly(dark,-1,0,3,-4,3,1);
      line(white,2,-6,4,-8);
    });
  } else {
    poly(ink,-10,-29,-11,-36,3,-39,8,-33,6,-28);
    poly(base,-8,-29,-9,-35,2,-37,6,-33,6,-30);
    line(bright,-8,-35,2,-37);
    poly(ink,7,-29,16,-38,15,-26,11,-23);
    poly(gold,10,-29,14,-34,14,-27);
  }
  box(ink,-15,-34,14,-13,5);
  box(dark,-14,-32,13,-14,4);
  box(base,-13,-33,12,-16,4);
  poly(bright,-13,-25,-13,-28,-8,-33,8,-33,12,-29,6,-28,-5,-28);
  line(white,-7,-33,7,-33);
  line(light,-11,-30,-8,-32);
  poly(ice,-10,-27,-6,-31,10,-31,13,-28,13,-20,9,-16,-4,-16,-10,-20);
  box(white,-5,-31,10,-28,1);
  box(steel,-8,-28,13,-17,3);
  box(ink,-7,-27,12,-18,2);
  poly(steel,-5,-27,8,-27,6,-26,-4,-26,-7,-23,-7,-25);
  line(dark,-4,-18,10,-18);
  if (side < 0) {
    poly(ink,-8,-29,1,-29,3,-26,6,-29,13,-29,10,-31,-6,-31);
    line(gold,2,-30,4,-30);
  } else {
    line(base,2,-32,4,-29,2); line(light,4,-32,6,-29);
  }
  poly(silver,-8,-19,-3,-16,10,-16,8,-14,-3,-14);
  line(white,-3,-16,9,-16);
  line(steel,0,-15,4,-15);
  box(ink,-16,-27,-9,-18,2);
  box(base,-15,-26,-10,-19,1);
  line(light,-14,-25,-14,-21);
  line(white,-12,-23,-12,-21);
  if (side < 0) {
    poly(ink,-11,-26,-18,-29,-18,-38,-14,-33,-8,-31);
    poly(gold,-11,-28,-16,-30,-17,-35,-14,-32,-10,-31);
    line(lemon,-17,-35,-14,-32);
  }
  face(mood, side === 1 ? light : color("ffb454"));
}

function glove(x,y,side) {
  const [dark,base,bright,light] = team(side);
  box(ink,x-5,y-5,x+5,y+5,2);
  box(dark,x-4,y-4,x+4,y+4,2);
  box(base,x-4,y-4,x+4,y+2,1);
  box(bright,x-3,y-4,x+3,y-1,1);
  line(light,x-2,y-4,x+2,y-4);
  line(white,x-3,y-3,x-2,y-3);
  line(dark,x+1,y,x+1,y+2);
  line(dark,x+3,y,x+3,y+1);
}
export function bot(side, x, floor, opts = {}) {
  const { angle = 0, stride = 0, lift = 0, height = 1, mood = "ready",
    hand = [14,-11], back = [-12,-9], crowned = false } = opts;
  const [dark,base,bright,light] = team(side);
  // Pivot around the pelvis so a landing can squash while keeping the feet planted.
  pose(x, floor-lift-7*height, side, angle, () => {
    pose(0,7,1,0,() => {
      for (const s of [-1,1]) {
        const fx = s*(6+stride), fy = Math.min(0,s*stride);
        line(ink,s*4,-9,fx,fy-3,6);
        box(ink,fx-5,fy-5,fx+6,fy,1);
        box(dark,fx-4,fy-4,fx+5,fy-1,1);
        box(base,fx-4,fy-4,fx+2,fy-2,1);
        line(silver,fx+2,fy-3,fx+4,fy-3);
        line(bright,fx-3,fy-4,fx+1,fy-4);
      }
      box(ink,-10,-18,10,-5,3);
      box(gray,-8,-17,8,-7,2);
      poly(ice,-8,-15,9,-15,6,-8,-3,-8);
      poly(white,-5,-14,7,-14,5,-11,-2,-11);
      box(dark,0,-13,5,-8,1);
      box(light,1,-12,4,-9,1);
      line(white,2,-11,3,-11);
      helmet(side,mood);
      for (const [hx,hy] of [back,hand]) {
        const shoulder = hx < 0 ? -8 : 8;
        line(ink,shoulder,-12,hx,hy,6);
        line(gray,shoulder,-13,hx,hy,3);
        glove(hx,hy,side);
      }
      if (crowned) crown(0,-35,-0.12);
    });
  },height);
}

// Draw the weapon from the muzzle backwards, so both barrels aim at the same point.
export function cannon(x,y,side,kick,charge,banana) {
  const [dark,base,bright,light] = team(side);
  pose(x,y,side,-kick*0.2,() => {
    if (banana) return pose(0,0,0.68,0,()=>{
      poly(ink,-54,-16,-45,-16,-41,-8,-32,-4,-22,-3,-10,-8,-5,-13,0,-10,-3,0,-10,8,-24,13,-36,11,-48,3,-53,-9);
      poly(gold,-52,-14,-46,-14,-42,-7,-32,-2,-21,-1,-9,-7,-5,-11,-2,-9,-5,0,-12,7,-25,11,-36,9,-46,2);
      poly(lemon,-51,-13,-47,-13,-43,-6,-31,0,-21,0,-9,-6,-3,-9,-10,1,-20,6,-32,6,-44,0);
      line(white,-35,1,-23,2,2); box(amber,-53,-16,-47,-13,1); box(amber,-5,-13,-1,-10,1);
    },0.68);
    // Rubber grip and trigger guard.
    poly(ink,-29,2,-14,2,-16,10,-22,10,-24,16,-32,16,-34,14);
    poly(steel,-28,5,-16,5,-17,9,-23,9,-25,15,-32,14);
    line(base,-28,7,-30,13,2);
    line(bright,-29,8,-30,10);
    line(silver,-20,7,-18,7);
    // Raised sight, luminous power cells and vented shroud.
    box(ink,-31,-12,-17,-7,2);
    box(gray,-29,-11,-19,-9,1);
    line(light,-26,-10,-21,-10);
    box(ink,-39,-6,-2,7,3);
    box(dark,-38,-5,-34,4,1);
    box(light,-38,-3,-37,2);
    box(steel,-20,-6,-4,5,1);
    box(gray,-17,-5,-6,-4);
    box(ink,-18,-3,-5,3);
    for(let i=0;i<3;i++){
      const left = -15+i*3;
      box(i<charge ? light : dark,left,-2,left+1,1);
      if (i<charge) line(white,left,-2,left+1,-2);
    }
    line(amber,-19,4,-10,4);
    poly(ink,-36,-5,-31,-10,-15,-10,-11,-6,-19,8,-33,8,-36,5);
    poly(base,-35,-5,-30,-9,-16,-9,-13,-6,-20,6,-33,6,-35,4);
    poly(dark,-34,3,-23,3,-16,-6,-13,-6,-20,6,-33,6);
    poly(ice,-35,-5,-30,-9,-16,-9,-14,-7,-24,-7,-30,0,-35,0);
    line(white,-30,-9,-16,-9);
    line(bright,-32,5,-22,5);
    box(ink,-31,-4,-22,4,3);
    box(dark,-30,-3,-23,3,2);
    box(bright,-29,-3,-24,2,2);
    box(white,-28,-2,-25,1,1);
    line(white,-20,-5,-21,-3);
    line(white,-18,-5,-19,-3);
    // Cap the barrel with a white-hot rim at full charge.
    box(ink,-7,-8,0,8,2);
    box(gray,-6,-7,-1,6,1);
    box(steel,-5,-4,-2,5);
    line(ice,-5,-6,-2,-6,2);
    line(base,-3,-6,-3,6,2);
    line(charge===5 ? white : light,-2,-5,-2,4,charge===5?2:1);
    line(silver,-5,3,-5,4);
  });
}

// A forked emitter with two oppositely spinning coils.
export function rail(x, y, side, charge, f) {
  const [dark, base, bright, light] = team(side);
  pose(x,y,side,0,()=>{
    box(ink,-31,-10,-15,10,3);
    box(gray,-30,-8,-17,8,2);
    box(steel,-28,-7,-15,7,2);
    box(dark,-28,-4,-1,4,2);
    line(light,-26,0,-1,0,2);
    for(const dir of [-1,1]) pose(0,0,1,0,()=>{
      const open = Math.round(charge*3);
      poly(ink,-30,-5,-26,-13-open,-16,-13-open,-10,-8-open,0,-7-open,0,-2-open,-17,-2-open,-21,-4);
      poly(base,-28,-5,-25,-12-open,-16,-12-open,-9,-6-open,-1,-6-open,-1,-3-open,-17,-3-open);
      poly(ice,-27,-6,-25,-12-open,-16,-12-open,-11,-8-open,-20,-9-open,-23,-5-open);
      line(white,-24,-12-open,-17,-12-open);
      line(dark,-17,-5-open,-1,-5-open,2);
      line(light,-15,-4-open,-2,-4-open);
      line(bright,-24,-8-open,-21,-11-open);
      box(steel,-6,-8-open,-3,-5-open,1);
      box(white,-5,-7-open,-4,-6-open);
      for(let i=0;i<5;i++){
        const a = i*0.52+f*0.58;
        const x = -17+i*3;
        line(bright,x,Math.sin(a)*charge*4,x+3,Math.sin(a+0.52)*charge*4);
      }
    },dir);
    box(ink,-30,-6,-18,6,3);
    box(base,-29,-5,-19,5,3);
    box(light,-27,-4,-20,4,2);
    box(dark,-26,-3,-21,3,2);
    star(-23,0,1+charge*2,white);
    box(light,-3-5*charge,-4*charge,-3+5*charge,4*charge,3*charge);
    box(white,-3-3*charge,-2*charge,-3+3*charge,2*charge,charge);
  });
}

export function launcher(x,y,side,kick) {
  const [dark, base, bright, light] = team(side);
  pose(x,y,side,-0.27-kick*0.15,()=>{
    box(ink,-27,-9,-4,9,3);
    box(steel,-26,-8,-4,8,3);
    box(base,-23,-7,-8,6,2);
    box(dark,-23,1,-7,7,1);
    line(ice,-20,-6,-8,-6,2);
    for(let i=0;i<3;i++)line(light,-21+i*4,2,-19+i*4,-2,2);
    box(ink,-9,-11,0,11,2);
    box(gray,-8,-10,-1,10,2);
    box(ice,-7,-9,-2,-5,1);
    box(steel,-7,5,-2,9,1);
    line(gold,-4,-9,-4,8,2);
    line(white,-4,-7,-4,-4);
    box(ink,-29,-7,-23,7,1);
    box(bright,-28,-6,-25,6);
    box(white,-28,-5,-27,-2);
  });
}

export function rocket(x,y,side,angle,f) {
  const [dark,base,bright,light] = team(side);
  pose(x,y,side,angle,()=>{
    poly(gold,-6,-2,-14-f%3,0,-6,2);
    line(lemon,-7,0,-11,0,2);
    poly(ink,-8,-6,-2,-4,3,-4,8,0,3,4,-2,4,-8,6,-6,0);
    poly(base,-7,-5,0,-2,0,2,-7,5,-5,0);
    box(ice,-5,-3,3,3,1);
    line(white,-4,-2,3,-2);
    line(gray,-4,2,2,2);
    poly(bright,2,-3,6,0,2,3);
    line(white,3,-2,5,0);
    box(dark,-3,-1,0,1,1);
    line(light,-2,0,-1,0);
  });
}
