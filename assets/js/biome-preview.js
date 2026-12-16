/* Original voxel dioramas for the school entrance. Draw once per selection or
   resize: no animation loop, network requests, tracking, or learning-state edits. */
(() => {
  "use strict";
  const canvas = document.getElementById("biome-preview");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const stage = canvas.closest(".pixel-world");
  const buttons = [...document.querySelectorAll("[data-preview-biome]")];
  const scenes = {
    plains: { number: "01 / PLAINS", title: "ทุ่งหญ้า & ป่าโอ๊ก", description: "ข้ามสะพานไม้ แล้วเริ่มการผจญภัย", alt: "ภูเขาหญ้าแบบบล็อก ป่าโอ๊กและเบิร์ช แม่น้ำสีฟ้า สะพานไม้ บ้านและแปลงผัก", sky: ["#add9dc", "#e0ebd2"], water: "#4aa7b1", top: "#7fae53", earth: "#97704b", stone: "#777f70", leaf: "#4a834c", seed: 19 },
    crystal: { number: "02 / CRYSTAL", title: "ป่าเห็ด & คริสตัล", description: "ตามแสงสีม่วงไปยังประตูแห่งความคิด", alt: "ป่าเห็ดยักษ์สีม่วงบนเกาะหิน คริสตัลสีอเมทิสต์ สระเรืองแสง และซุ้มประตูบล็อก", sky: ["#373e61", "#777a91"], water: "#5cbfc0", top: "#7a819d", earth: "#72647c", stone: "#595b75", leaf: "#9571b0", seed: 27 },
    jungle: { number: "03 / JUNGLE", title: "ป่าดิบ & สายน้ำ", description: "สำรวจป่าใหญ่ ฟังเสียงน้ำตก และพบซากวิหาร", alt: "ป่าดิบชื้นต้นไม้สูง เถาวัลย์ น้ำตกจากผาบล็อก แม่น้ำและวิหารหินโบราณ", sky: ["#9fc9c0", "#dbdfb5"], water: "#55aca1", top: "#739345", earth: "#846745", stone: "#677b64", leaf: "#346a46", seed: 41 },
    desert: { number: "04 / BADLANDS", title: "ทะเลทราย & เมซา", description: "ตามหาสีเขียวของโอเอซิสกลางหุบผาทราย", alt: "หน้าผาเมซาเป็นชั้นสีส้ม เนินทรายแบบบล็อก กระบองเพชร ต้นปาล์มและโอเอซิส", sky: ["#eac78f", "#f6dfab"], water: "#61b6a7", top: "#e8c78a", earth: "#c39062", stone: "#ae7656", leaf: "#69914d", seed: 58 },
    snow: { number: "05 / SNOWY TAIGA", title: "ป่าสน & หิมะ", description: "ผ่านลำธารน้ำแข็ง ไปพักในกระท่อมอุ่น ๆ", alt: "ยอดเขาหิมะแบบบล็อก ป่าสน ลำธารน้ำแข็ง บ้านไม้หลังคาหิมะ และตะเกียงอบอุ่น", sky: ["#b3d1df", "#e9f0e6"], water: "#93c8dc", top: "#e7ede0", earth: "#a5b5b2", stone: "#879ca2", leaf: "#4a7c75", seed: 73 }
  };
  let selected = "plains", commands = [], scene, seed, queued = 0;
  const WIDTH = 1440, HEIGHT = 760, UNIT = 22, ISO = .49, ORIGIN_X = 728, ORIGIN_Y = 416;
  const shadeCache = new Map();
  function tint(color, amount) {
    const key = color + ":" + amount;
    if (shadeCache.has(key)) return shadeCache.get(key);
    const n = parseInt(color.slice(1), 16);
    const out = "#" + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v + amount))).toString(16).padStart(2, "0")).join("");
    shadeCache.set(key, out); return out;
  }
  function noise(x, z, extra = 0) {
    let n = Math.imul(Math.round(x * 41) + seed + extra, 374761393) ^ Math.imul(Math.round(z * 43) + 911, 668265263);
    n = Math.imul(n ^ n >>> 13, 1274126177);
    return ((n ^ n >>> 16) >>> 0) / 4294967295;
  }
  function point(x, y, z) { return [ORIGIN_X + (x - z) * UNIT, ORIGIN_Y + (x + z) * UNIT * ISO - y * UNIT]; }
  function polygon(points, color, alpha = 1) {
    ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  }
  function face(coords, color, alpha = 1) { polygon(coords.map(p => point(...p)), color, alpha); }
  function cube(x, y, z, w, h, d, top, left, right, textured = false) {
    const a = point(x, y + h, z), b = point(x + w, y + h, z), c = point(x + w, y + h, z + d), e = point(x, y + h, z + d);
    polygon([e, c, point(x + w, y, z + d), point(x, y, z + d)], left || tint(top, -23));
    polygon([b, c, point(x + w, y, z + d), point(x + w, y, z)], right || tint(top, -42));
    polygon([a, b, c, e], top);
    if (textured) {
      const n = noise(x, z, Math.round(y * 113));
      const size = Math.min(w, d) * .23;
      face([[x + .15*w, y + h + .005, z + .14*d], [x + .15*w + size, y + h + .005, z + .14*d], [x + .15*w + size, y + h + .005, z + .14*d + size], [x + .15*w, y + h + .005, z + .14*d + size]], tint(top, n > .5 ? 10 : -9), .65);
      if (w >= .9 && d >= .9) face([[x + .58*w, y + h + .005, z + .56*d], [x + .83*w, y + h + .005, z + .56*d], [x + .83*w, y + h + .005, z + .73*d], [x + .58*w, y + h + .005, z + .73*d]], tint(top, -13), .38);
    }
  }
  function queue(x, z, y, draw) { commands.push({ depth: x + z + y * .004, draw }); }
  function block(x, y, z, w, h, d, color, texture = false, side) {
    queue(x + w / 2, z + d / 2, y, () => cube(x, y, z, w, h, d, color, side, side && tint(side, -17), texture));
  }
  function flat(x, z, y, w, d, color, alpha = 1) {
    queue(x + w/2, z + d/2, y + .1, () => face([[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]],color,alpha));
  }
  function river(z) { return Math.sin(z * .22) * 2.1 - 1.6; }
  function liquid(x,z) {
    if (selected === "desert") return ((x + 2.2) ** 2 / 15 + (z - 2.5) ** 2 / 10) < 1;
    if (selected === "crystal") return ((x + 1.2) ** 2 / 14 + (z - 3.8) ** 2 / 16) < 1 || Math.abs(x-river(z)) < .85 && z < 1;
    return Math.abs(x - river(z)) < (selected === "jungle" ? 1.45 : 1.15);
  }
  function ground(x, z) {
    const wave = Math.sin(x * .21) + Math.cos(z * .26) + noise(Math.floor(x), Math.floor(z)) * .3;
    let h = 2.25 + Math.floor((wave + 2) * .49) * .62;
    if (selected === "desert") h = 2.3 + Math.floor((Math.sin(x * .3 + z * .16) + 1) * 1.3) * .38;
    if (liquid(x,z)) return 2.14;
    if (selected !== "desert" && Math.abs(x - river(z)) < 2.5) return 2.65;
    if (selected === "crystal") h += .2;
    return h;
  }
  function inside(x,z) { return (x / 17) ** 2 + (z / 13) ** 2 + Math.sin(x*.65+z*.4)*.05 < 1; }
  function column(x,z,h,top,soil,rock) {
    queue(x+.5,z+.5,h,() => {
      const bottom = -3.4 + noise(x,z,13) * .3;
      cube(x,bottom,z,1,h-bottom,1,soil,tint(soil,-10),tint(soil,-30));
      cube(x,-2.9,z,1,1.65,1,rock,tint(rock,-10),tint(rock,-28));
      if (noise(x,z,7) > .55) cube(x,-.9,z,1,.35,1,tint(soil,12),tint(soil,-3),tint(soil,-18));
      cube(x,h-.35,z,1,.35,1,top,tint(top,-18),tint(top,-35),true);
      if (noise(x,z,31) > .73) face([[x+1.003,h-1.15,z+.25],[x+1.003,h-.8,z+.25],[x+1.003,h-.8,z+.58],[x+1.003,h-1.15,z+.58]],tint(soil,-43),.65);
    });
  }
  function canopy(x,y,z,w,h,d,color) { block(x,y,z,w,h,d,color,true); }
  function tree(x,z,size=1,kind="oak") {
    const y=ground(x,z), t=selected==="snow"?"#7b6c58":kind==="birch"?"#ddd9be":"#806140";
    const tall = (kind==="jungle"?4.5:3.2)*size;
    block(x-.2*size,y,z-.2*size,.48*size,tall,.48*size,t,false,tint(t,-8));
    if(kind==="birch") for(let k=0;k<3;k++) block(x-.206*size,y+.55+k*.85*size,z-.206*size,.492*size,.15,.492*size,"#736e59");
    if(kind==="pine") {
      for(let i=0;i<4;i++){let w=(3.5-i*.7)*size;canopy(x-w/2,y+1.3*size+i*.73*size,z-w/2,w,.75*size,w,tint(scene.leaf,i*7));canopy(x-w/2-.02,y+1.9*size+i*.73*size,z-w/2-.02,w+.04,.2*size,w+.04,tint(scene.top,i*2));}
      return;
    }
    const c=kind==="birch"?"#91af58":scene.leaf;
    canopy(x-1.7*size,y+tall-.8*size,z-1.5*size,3.4*size,1.15*size,3*size,tint(c,-8));
    canopy(x-1.42*size,y+tall+.25*size,z-1.3*size,2.8*size,.94*size,2.6*size,tint(c,13));
    canopy(x-.8*size,y+tall+1.1*size,z-.85*size,1.8*size,.5*size,1.7*size,tint(c,23));
    if(kind==="jungle"){
      block(x-.13,y+tall*.47,z-.13,1.6*size,.34,.35,t);
      for(let i=0;i<4;i++){let vx=x-1.4*size+i*.85*size,vz=z+1.35*size;block(vx,y+tall-1.9*size,vz,.1,2.2*size,.12,"#72a05b");}
    }
  }
  function pine(x,z,s=1){tree(x,z,s,"pine");}
  function cactus(x,z,s=1){const y=ground(x,z);block(x-.25,y,z-.25,.5,2.5*s,.5,"#69975d",true);block(x-.9,y+1.25*s,z-.2,.8,.4,.4,"#719e60");block(x-.95,y+1.3*s,z-.2,.4,.8*s,.4,"#81a96b");block(x+.2,y+1.7*s,z-.2,.7,.4,.4,"#619156");block(x+.65,y+1.75*s,z-.2,.35,.65*s,.4,"#7ca364");}
  function palm(x,z,s=1){let y=ground(x,z);for(let i=0;i<6;i++)block(x+i*.07,y+i*.5*s,z,.35,.54*s,.35,i%2?"#a18051":"#b29560");let py=y+3*s;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){block(x+Math.min(0,dx*2.2),py-.15,z+Math.min(0,dz*2.2),dx?2.6:.65,.3,dz?2.6:.65,"#6d9547");block(x+dx*2,py-.6,z+dz*2,.65,.52,.65,"#7ca953");}block(x-.1,py-.3,z-.1,.7,.5,.7,"#899f52");}
  function mushroom(x,z,s=1){const y=ground(x,z),c=noise(x,z)>.5?"#b87dae":"#9786bc";block(x-.27*s,y,z-.27*s,.54*s,2.6*s,.54*s,"#ddd0bc");canopy(x-1.55*s,y+2.3*s,z-1.55*s,3.1*s,.6*s,3.1*s,tint(c,-8));canopy(x-1.18*s,y+2.85*s,z-1.18*s,2.36*s,.55*s,2.36*s,c);canopy(x-.7*s,y+3.35*s,z-.7*s,1.4*s,.23*s,1.4*s,tint(c,16));for(let i=0;i<4;i++){const dx=(i%2-.5)*1.4*s,dz=(Math.floor(i/2)-.5)*1.25*s;block(x+dx-.18*s,y+3.415*s,z+dz-.18*s,.36*s,.05,.36*s,"#f5d4d6");}}
  function crystal(x,z,s=1,color="#a9a0d7",base){let y=base===undefined?ground(x,z):base;for(let k=0;k<3;k++){let h=(k===0?2.8:1.8)*s,dx=k===1?-.55*s:k===2?.65*s:0,dz=k===2?.3*s:0,w=(k===0?.65:.45)*s;block(x+dx-w/2,y,z+dz-w/2,w,h,w,tint(color,k*8));queue(x+dx,z+dz,y+h,()=>{const top=point(x+dx,y+h+.65*s,z+dz),a=point(x+dx-w/2,y+h,z+dz-w/2),b=point(x+dx+w/2,y+h,z+dz-w/2),c=point(x+dx+w/2,y+h,z+dz+w/2),d=point(x+dx-w/2,y+h,z+dz+w/2);polygon([top,b,c],tint(color,20));polygon([top,c,d],tint(color,-15));polygon([top,d,a],color);});}}
  function boulder(x,z,s=1){let y=ground(x,z),c=selected==="desert"?"#c18b60":scene.stone;block(x-.5*s,y,z-.5*s,1.2*s,.6*s,1.1*s,c,true);block(x-.35*s,y+.6*s,z-.3*s,.8*s,.4*s,.7*s,tint(c,9),true);if(selected==="snow")block(x-.38*s,y+.93*s,z-.34*s,.86*s,.18,.78*s,scene.top);}
  function flower(x,z,c){let y=ground(x,z);block(x,y,z,.07,.48,.07,"#5c8146");block(x-.12,y+.36,z-.12,.3,.13,.3,c);block(x-.04,y+.5,z-.04,.12,.08,.12,"#f7dda0");}
  function grass(x,z){let y=ground(x,z),c=tint(scene.top,-17);block(x,y,z,.07,.32,.3,c);block(x+.13,y,z-.03,.07,.22,.3,tint(c,7));}
  function house(x,z,snow=false){const y=ground(x,z);block(x,y,z,3.3,2.3,2.7,"#ba9869",true,"#9c754d");for(let i=0;i<5;i++)block(x-.03,y+i*.44,z+2.69,3.35,.09,.07,"#795a3c");block(x+.48,y,z+2.72,.83,1.75,.12,"#5f4b36");block(x+2.05,y+.85,z+2.74,.73,.8,.14,"#f2d99b");block(x+2.37,y+.8,z+2.91,.08,.9,.07,"#705c40");block(x+2,y+1.2,z+2.91,.85,.08,.07,"#705c40");for(let i=0;i<4;i++){let w=4.1-i*.87;block(x-.4+i*.435,y+2.2+i*.47,z-.35,w,.5,3.4,snow?"#dfe9e0":i%2?"#9d6b48":"#ac7c53",true);}block(x+2.7,y+3.1,z+.2,.52,1.7,.56,"#a48a75",true);if(snow){for(let i=0;i<3;i++)block(x+2.75+i*.17,y+5.1+i*.7,z+.28,.52+i*.12,.4,.5,"#dde5e4");}}
  function bridge(z=1){const x=river(z)-3.3,y=3.12;for(let i=0;i<10;i++)block(x+i*.67,y,z-.6,.62,.15,1.4,i%2?"#ac8958":"#c4a06b",true);for(let i=0;i<4;i++){let px=x+i*2.1;block(px,y,z-.72,.18,.95,.18,"#88704d");block(px,y,z+.78,.18,.95,.18,"#88704d");}block(x,y+.8,z-.72,6.4,.13,.15,"#ba9967");block(x,y+.8,z+.78,6.4,.13,.15,"#ba9967");}
  function ruin(x,z,desert=false){const y=ground(x,z),c=desert?"#d4ac78":"#91a182";for(let i=0;i<3;i++)block(x+i*.4,y+i*.55,z+i*.4,5-i*.8,.55,4.5-i*.8,tint(c,-i*4),true);for(const dx of [.8,3.4]){block(x+dx,y+1.65,z+1.5,.65,2.1,.75,c,true);block(x+dx-.12,y+3.55,z+1.38,.89,.32,1,tint(c,12));}block(x+.7,y+3.85,z+1.4,3.5,.55,.9,tint(c,15),true);if(!desert){for(let i=0;i<5;i++)block(x+.4+i*.7,y+4.35,z+1.5,.35,.15,.6,"#70865b");}}
  function lantern(x,z,y=ground(x,z)){block(x,y,z,.15,1.4,.15,"#6c684a");block(x-.18,y+1.3,z-.18,.5,.55,.5,"#f8d57e");block(x-.25,y+1.85,z-.25,.65,.14,.65,"#6d7055");}
  function hero(x,z){const y=ground(x,z);block(x-.21,y,z-.1,.17,.52,.26,"#5c5668");block(x+.07,y,z-.1,.17,.52,.26,"#5c5668");block(x-.3,y+.48,z-.16,.6,.64,.39,"#c97b52");block(x-.22,y+1.12,z-.15,.44,.43,.42,"#e1b887");block(x-.24,y+1.5,z-.17,.48,.15,.46,"#63503d");block(x-.43,y+.52,z-.1,.13,.52,.23,"#d5a477");block(x+.3,y+.52,z-.1,.13,.52,.23,"#d5a477");block(x-.18,y+.57,z+.25,.38,.45,.18,"#8a6946");}
  function sheep(x,z){const y=ground(x,z);for(const a of [-.35,.35])for(const b of[-.2,.2])block(x+a,y,z+b,.14,.42,.14,"#7e7766");block(x-.48,y+.4,z-.35,1,.6,.75,"#e9e5cd");block(x+.32,y+.52,z-.24,.45,.43,.45,"#b8b59c");block(x+.68,y+.75,z-.17,.06,.08,.08,"#4f6155");}
  function mountain(cx,cz,height,radius,mesa=false){
    for(let x=Math.floor(cx-radius);x<=cx+radius;x++)for(let z=Math.floor(cz-radius);z<=cz+radius;z++){
      if(!inside(x,z))continue;
      const dist=Math.max(Math.abs((x+.5-cx)/radius),Math.abs((z+.5-cz)/(radius*.83)));
      if(dist>1)continue;
      const y=ground(x,z),h=mesa?Math.floor(Math.min(1,(1-dist)*4)*height/.65)*.65:Math.floor((1-dist)*height/.65)*.65;
      if(h<.45)continue;
      queue(x+.5,z+.5,y+h,()=>{
        if(mesa){const bands=["#b67655","#c9855a","#e0ac71","#d59c62","#bd8056"];let yy=y;while(yy<y+h){const hh=Math.min(.65,y+h-yy);cube(x,yy,z,1,hh,1,bands[Math.floor((yy-y)/.65)%bands.length],null,null,true);yy+=.65;}cube(x,y+h-.1,z,1,.14,1,"#e7bf83",null,null,true);}
        else{const stone=selected==="snow"?"#91a5a9":scene.stone;cube(x,y,z,1,h,1,stone,tint(stone,-11),tint(stone,-28));const cap=selected==="snow"&&h>height*.25?"#edf3e7":tint(scene.top,Math.round(noise(x,z)*12)-7);cube(x,y+h-.22,z,1,.26,1,cap,null,null,true);}
      });
    }
  }
  function background(){
    const sky=ctx.createLinearGradient(0,0,0,HEIGHT);sky.addColorStop(0,scene.sky[0]);sky.addColorStop(.76,scene.sky[1]);sky.addColorStop(1,tint(scene.sky[1],-12));ctx.fillStyle=sky;ctx.fillRect(0,0,WIDTH,HEIGHT);
    // Blocky, atmospheric ridges frame the main world without competing with it.
    for(let layer=0;layer<3;layer++){
      const base=320+layer*31,points=[[0,HEIGHT]],step=50;
      points.push([0,base]);for(let x=0;x<=WIDTH+step;x+=step){const y=base-Math.floor((Math.sin(x*.006+layer*1.3)+Math.cos(x*.013+layer)*.4+1.4)*23)*(layer===0?1:.6);points.push([x,y],[x+step,y]);}points.push([WIDTH,HEIGHT]);polygon(points,selected==="crystal"?["#5e6683","#667589","#7a8d98"][layer]:selected==="desert"?["#c79770","#d6af81","#e2c497"][layer]:selected==="snow"?["#8cafbf","#acc7d1","#c9dcd9"][layer]:["#83a59a","#a5beaa","#c1d2b3"][layer],.6-layer*.07);
    }
    const sunx=selected==="desert"?1128:1180,suny=selected==="crystal"?118:133;
    ctx.fillStyle=selected==="crystal"?"#e4decb":"#fff1c7";ctx.fillRect(sunx-28,suny-28,56,56);
    if(selected==="crystal"){ctx.fillStyle=scene.sky[0];ctx.fillRect(sunx-6,suny-30,36,47);for(let i=0;i<36;i++){const x=noise(i,17)*WIDTH,y=noise(i,29)*280;ctx.fillStyle=i%3?"#d9d9d2":"#aebacf";ctx.fillRect(x,y,i%4===0?3:2,i%4===0?3:2);}}
    function cloud(x,y,s){const color=selected==="crystal"?"#a0a1b0":"#eff3e3";ctx.globalAlpha=selected==="crystal"?.28:.78;ctx.fillStyle=tint(color,-8);ctx.fillRect(x,y+18*s,141*s,17*s);ctx.fillStyle=color;ctx.fillRect(x+15*s,y,91*s,30*s);ctx.fillRect(x+40*s,y-15*s,42*s,20*s);ctx.fillRect(x+99*s,y+10*s,54*s,17*s);ctx.globalAlpha=1;}
    cloud(480,72,.65);cloud(930,94,.75);cloud(80,186,.55);cloud(1264,235,.65);
    // Sea under the diorama. Soft horizontal ripples keep the horizon quiet.
    ctx.globalAlpha=.22;ctx.fillStyle=scene.water;ctx.fillRect(0,430,WIDTH,330);ctx.globalAlpha=1;
    for(let i=0;i<43;i++){ctx.fillStyle=i%3?"#ecf0dc77":tint(scene.water,12);let x=noise(i,34)*WIDTH,y=448+noise(i,36)*287;ctx.globalAlpha=.25;ctx.fillRect(x,y,25+noise(i,8)*85,2);ctx.globalAlpha=1;}
    ctx.save();ctx.translate(ORIGIN_X,589);ctx.scale(1,.22);const shadow=ctx.createRadialGradient(0,0,50,0,0,570);shadow.addColorStop(0,"#23473b3d");shadow.addColorStop(1,"#23473b00");ctx.fillStyle=shadow;ctx.fillRect(-600,-600,1200,1200);ctx.restore();
  }
  function terrain(){
    for(let x=-17;x<=17;x++)for(let z=-13;z<=13;z++){
      if(!inside(x+.5,z+.5))continue;
      const h=ground(x,z),water=liquid(x,z),v=Math.round(noise(x,z,2)*14)-7;
      const color=water?selected==="snow"?"#a6d6e0":tint(scene.water,v):tint(scene.top,v);
      column(x,z,h,color,scene.earth,scene.stone);
      if(water){flat(x+.12,z+.2,h+.03,.62,.13,selected==="crystal"?"#b5f2da":"#d8ebd8",.45);if(noise(x,z)>.6)flat(x+.4,z+.68,h+.04,.48,.05,"#ecf4dd",.65);}
      else if(selected!=="snow" && selected!=="desert" && noise(x,z,14)>.83 && Math.abs(x-river(z))>3)grass(x+.4,z+.4);
      // A readable path leads toward the bridge and the little explorer.
      if(!water && z>=1 && z<=7 && x>=3 && x<=10 && Math.abs(z-(3.2+Math.sin(x*.37)))<.7){flat(x,z,h+.015,1,1,selected==="snow"?"#cbdcd6":selected==="desert"?"#d6b17c":"#c8b37c");if(noise(x,z,18)>.5)flat(x+.3,z+.3,h+.02,.3,.17,selected==="snow"?"#93b3bb":"#ad986c");}
    }
  }
  function scenery(){
    if(selected==="plains"){
      mountain(-8,-5,4.5,5);mountain(8,-7,4.2,4.5);
      [[-12,1,1.05],[-9,4,.9],[-10,-1,.9],[-7,8,.85],[-13,-3,.8],[10,1,.85],[12,4,.9],[5,-7,.7],[9,-2,.75],[-6,-5,.75]].forEach(([x,z,s])=>tree(x,z,s));
      [[-6,4,.85],[-11,6,.8],[13,1,.7],[6,-5,.65]].forEach(([x,z,s])=>tree(x,z,s,"birch"));
      house(6,0);bridge(1.5);hero(4.4,4);sheep(3.2,7.4);sheep(5.4,8);
      for(let x=4;x<8;x++)for(let z=6;z<8;z++){let y=ground(x,z);flat(x,z,y+.025,.85,.85,"#947146");for(let i=0;i<3;i++)block(x+.1+i*.25,y,z+.2,.1,.35,.46,noise(x,z)>.4?"#b9b65c":"#819a45");}
      lantern(5.7,2.7);lantern(1.5,1.2);
    }else if(selected==="crystal"){
      mountain(-9,-6,4.3,4.5);mountain(8,-6,5.4,4.8);
      [[-10,1,1.3],[-7,-3,1.2],[-7,6,.95],[9,1,1],[12,4,.9],[4,-5,.85],[-11,5,.65],[-3,-6,.7]].forEach(([x,z,s])=>mushroom(x,z,s));
      [[-6,1,1.1],[-5,8,1],[5,7,1.2],[7,-2,1.5],[-10,-3,.9],[10,6,.85],[3,-9,.8]].forEach(([x,z,s])=>crystal(x,z,s));
      const y=ground(4,0);block(4,y,0,4.8,.4,2.7,"#5e637d",true);for(let side=0;side<2;side++)block(4.5+side*3,y+.4,1,.65,3.7,.9,"#aea6c1",true);block(4.4,y+4.1,.95,3.85,.65,1,"#c7b9da",true);crystal(6.3,1.45,.62,"#91e3d1",y+4.75);flat(5.2,1.1,y+.43,2.2,1.2,"#9de9de");
      bridge(1);hero(3.5,5.4);lantern(-4,5.5);lantern(4.1,6.7);
      for(let i=0;i<15;i++){const x=-12+noise(i,48)*24,z=-8+noise(i,49)*18;if(!liquid(x,z))flower(x,z,i%2?"#aad4d5":"#c8a8d7");}
    }else if(selected==="jungle"){
      mountain(-9,-5,5.2,5.2);mountain(8,-6,5,4.3);
      [[-12,1,1.25],[-9,5,1.2],[-6,-4,1.15],[10,-2,1.2],[12,3,1.05],[7,-6,1.05],[-4,-8,.9],[-11,-3,1],[-6,8,.8]].forEach(([x,z,s])=>tree(x,z,s,"jungle"));
      palm(-5,3,.9);palm(4,8,.9);palm(11,6,1);ruin(4,0);bridge(1.3);hero(3.5,4.6);
      // A genuine vertical block waterfall, backed by a stone outcrop.
      const wy=ground(-4,-7);block(-4.2,wy,-7.4,2.1,3.5,1.5,"#81977d",true);block(-3.95,wy+.1,-5.88,1.6,3.5,.11,"#7ac6b6");block(-3.3,wy+.1,-5.75,.28,3.6,.13,"#bae0cb");block(-4.1,wy+3.6,-7.35,1.8,.12,1.6,"#8ccfbd");
      for(let i=0;i<22;i++){const x=-13+noise(i,53)*26,z=-8+noise(i,54)*18;if(!liquid(x,z))flower(x,z,i%2?"#d8875b":"#d8b35f");}
    }else if(selected==="desert"){
      mountain(-8,-5,6.1,4.5,true);mountain(9,-7,5.5,4,true);mountain(13,-1,3.9,3.5,true);
      [[-11,1,1.2],[-9,5,.9],[-6,8,1.1],[8,7,.9],[11,3,1.2],[4,-5,1],[1,-7,.7],[-12,-2,.8]].forEach(([x,z,s])=>cactus(x,z,s));
      palm(-4.8,2.2,1.15);palm(1,4.8,1);palm(-2,6.7,.9);ruin(5,0,true);hero(3.6,4);boulder(-9,8,1.5);boulder(9,8,1.2);
      for(let i=0;i<4;i++)block(-.3+i*.38,2.3,2.8-i*.2,.33,.13,.6,"#bda57d");
      for(let i=0;i<13;i++){let x=-12+noise(i,21)*24,z=-9+noise(i,22)*20;if(!liquid(x,z)){let y=ground(x,z);block(x,y,z,.12,.65,.12,"#ab865c");block(x-.2,y+.3,z,.5,.13,.12,"#ab865c");}}
    }else{
      mountain(-8,-6,6.5,5.5);mountain(8,-7,6.9,5.2);
      [[-12,0,1.15],[-9,4,1.05],[-6,7,1.1],[-6,-3,1],[11,2,1],[12,6,.95],[5,-5,.85],[9,-1,1],[-11,5,.8],[-3,-8,.75]].forEach(([x,z,s])=>pine(x,z,s));
      house(5.5,.5,true);bridge(1.4);hero(3.7,4.5);lantern(4.3,3.7);lantern(9,5);boulder(-5,4,1.2);boulder(8,8,1.1);
      for(let i=0;i<8;i++){let x=2.8+i*.65,z=4.4+Math.sin(i*.6)*.25,y=ground(x,z);flat(x,z,y+.03,.15,.3,"#a5bfca");flat(x+.25,z+.45,y+.03,.15,.3,"#a5bfca");}
    }
    const rockPositions=[[-14,2,.9],[-8,10,1.2],[5,10,.8],[13,5,.8],[-12,-6,.9],[11,-4,1]];
    rockPositions.forEach(([x,z,s])=>{if(inside(x,z)&&!liquid(x,z))boulder(x,z,s);});
    if(selected==="plains")for(let i=0;i<28;i++){let x=-12+noise(i,67)*24,z=-7+noise(i,69)*17;if(!liquid(x,z))flower(x,z,i%3===0?"#d99670":i%3===1?"#eed7a1":"#d9e6c5");}
    // Water spills off the front of the island; frozen in the snow biome.
    if(selected!=="desert")for(let x=-4;x<=1;x++){let z=12;if(inside(x+.5,z+.5)&&liquid(x,z)){block(x, -3.15,z+.82,1,5.28,.12,selected==="snow"?"#b5dbe3":"#80c6c3");block(x+.27,-3.1,z+.96,.15,5.3,.04,selected==="snow"?"#e0eef0":"#cae7dd");}}
  }
  function draw(){
    queued=0;const bounds=stage.getBoundingClientRect();if(bounds.width<1||bounds.height<1)return;
    const dpr=Math.min(window.devicePixelRatio||1,1.5),width=Math.round(bounds.width*dpr),height=Math.round(bounds.height*dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);
    const fit=Math.max(width/WIDTH,height/HEIGHT);ctx.setTransform(fit,0,0,fit,(width-WIDTH*fit)/2,(height-HEIGHT*fit)/2);
    ctx.imageSmoothingEnabled=false;commands=[];scene=scenes[selected];seed=scene.seed;background();terrain();scenery();
    commands.sort((a,b)=>a.depth-b.depth);commands.forEach(c=>c.draw());
    if(selected==="snow"){ctx.fillStyle="#ffffffb0";for(let i=0;i<39;i++){let x=noise(i,78)*WIDTH,y=noise(i,79)*(HEIGHT-60);ctx.fillRect(x,y,i%3===0?4:2,i%3===0?4:2);}}
    commands=[];
  }
  function schedule(){if(!queued)queued=requestAnimationFrame(draw);}
  function select(id,announce){
    if(!Object.hasOwn(scenes,id))return;selected=id;const s=scenes[id];stage.dataset.biomeScene=id;
    document.getElementById("scene-number").textContent=s.number;
    document.getElementById("scene-title").textContent=s.title;
    document.getElementById("scene-description").textContent=s.description;
    canvas.setAttribute("aria-label",s.alt);
    buttons.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.previewBiome===id)));
    if(announce)document.getElementById("biome-scene-status").textContent="กำลังชม "+s.title+" · "+s.description;
    schedule();
  }
  buttons.forEach((button,index)=>{
    button.addEventListener("click",()=>select(button.dataset.previewBiome,true));
    button.addEventListener("keydown",event=>{
      let next;if(event.key==="ArrowRight")next=(index+1)%buttons.length;else if(event.key==="ArrowLeft")next=(index+buttons.length-1)%buttons.length;else if(event.key==="Home")next=0;else if(event.key==="End")next=buttons.length-1;else return;
      event.preventDefault();buttons[next].focus();select(buttons[next].dataset.previewBiome,true);
    });
  });
  if(typeof ResizeObserver!=="undefined")new ResizeObserver(schedule).observe(stage);else window.addEventListener("resize",schedule,{passive:true});
  select("plains",false);
})();
