'use strict';
const categories = {
  ornament: ['挂件', 'ball', '点选添加，拖动调整位置', {
    ruby:'红丝绒球', bow:'蝴蝶结', candy:'拐杖糖', bell:'金铃铛', cookie:'姜饼人', crystal:'雪花', gold:'鎏金球', sock:'圣诞袜', bear:'小熊', heart:'爱心', holly:'冬青果', blue:'星空球', star:'星星', mint:'薄荷糖', hat:'圣诞帽'
  }],
  tree: ['树型', 'pine', '选择喜欢的树色与轮廓', {green:'经典冷杉',frost:'冰雪白松',pink:'樱花粉杉',blue:'星空蓝杉',gold:'香槟金松'}],
  lights: ['灯串', 'bulb', '选择灯光，左上角可开关', {warm:'暖黄灯',rainbow:'彩虹灯',ice:'冰蓝灯',breathe:'呼吸灯',twinkle:'闪烁灯',none:'无灯串'}],
  top: ['树顶', 'star', '点选更换树顶装饰', {star:'金色星星',bow:'蝴蝶结',crystal:'冰晶雪花',hat:'圣诞帽',crown:'皇冠',none:'无树顶'}],
  base: ['树底', 'gift', '点选添加，拖动布置树下', {box:'莓红礼盒',parcel:'松绿礼盒',snowman:'雪人',deer:'小鹿',bear:'小熊',cream:'奶油礼盒'}],
  background: ['背景', 'landscape', '选择一处冬日风景', {village:'雪夜小镇',aurora:'极光星夜',rose:'粉雪晨曦',fire:'壁炉小屋'}]
};
const PI = Math.PI, TAU = 2 * PI;
function gradient(ctx,x,y,u,v,...colors) {
  const paint=ctx.createLinearGradient(x,y,u,v);
  colors.forEach((color,i)=>paint.addColorStop(i/(colors.length-1),color));
  return paint;
}
function draw(ctx,path,fill,stroke,weight=1) {
  const p=typeof path==='string'?new Path2D(path):path;
  if(fill){ctx.fillStyle=fill;ctx.fill(p);}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.stroke(p);}
}
function circle(ctx,x,y,r,fill,ry=r,angle=0) {
  const p=new Path2D(); p.ellipse(x,y,r,ry,angle,0,TAU); draw(ctx,p,fill);
}
function glow(ctx,x,y,r,fill) {
  const p=ctx.createRadialGradient(x,y,0,x,y,r);
  p.addColorStop(0,fill);p.addColorStop(1,'transparent');
  circle(ctx,x,y,r,p);
}
function position(ctx,x,y,scale=1,angle=0) {
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);
  ctx.lineCap='round';ctx.lineJoin='round';
}
function starShape(radius,ratio=.5,points=5) {
  const p=new Path2D();
  for(let i=0;i<points*2;i++) {
    const angle=PI*i/points, r=i%2?radius*ratio:radius;
    p.lineTo(Math.sin(angle)*r,-Math.cos(angle)*r);
  }
  p.closePath(); return p;
}
function jewel(ctx,x,y,size,colors) {
  const tint=ctx.createRadialGradient(x-size*.38,y-size*.5,0,x,y,size);
  colors.forEach((c,i)=>tint.addColorStop(i/(colors.length-1),c));
  circle(ctx,x,y,size,tint);
  circle(ctx,x-size*.43,y-size*.56,size*.22,'#fff8eabd',size*.1,-.6);
}
function ornament(ctx,type,x=0,y=0,size=1,angle=0) {
  position(ctx,x,y,size,angle);
  const paint=(...args)=>draw(ctx,...args), dot=(...args)=>circle(ctx,...args);
  const snow='#fff9e9', dark='#422c2a', berry='#b8272f';
  const red=gradient(ctx,-18,-22,13,23,'#ff8b68','#de3332','#9c172b');
  const gold=gradient(ctx,-23,-25,17,25,'#fff0a4','#ffc856','#da7625');
  const cookie=gradient(ctx,-22,-19,11,28,'#ffc779','#c27239');
  function face(d=8,h=0) {
    for(const sign of [-1,1]){dot(sign*d,h,1.9,dark,2.4);dot(sign*(d+4),h+4,3.4,'#ec8a77',1.8);}
    paint(`M-3 ${h+4}q3 4 6 0`,null,dark,1.5);
  }
  switch(type) {
    case 'ruby': case 'blue': case 'gold': {
      const palette={ruby:['#ffa58a','#fe5942','#ce1a32','#8b1327'],blue:['#e2ffff','#62bada','#2961ab','#12396f'],gold:['#fffad8','#ffe396','#eead39','#ba5d20']};
      paint('M-4-21C-11-34 11-34 4-21',null,'#bc802a',2.3);
      paint('M-7-16V-24H7V-16Z',gold,'#cb8536');
      jewel(ctx,0,3,22,palette[type]);
      if(type==='ruby'){
        paint('M-21 0Q0 12 21 0M-21 5Q0 17 21 5',null,'#ffdc9c',1.8);
        for(let i=-1;i<=1;i++)dot(11*i,14-2*i*i,1.6,'#ffe8b4');
      }else if(type==='blue'){
        for(const [u,v] of [[0,5],[-14,9],[12,-6],[11,15]]){position(ctx,u,v);paint(starShape(u?4:9,.32,4),snow);ctx.restore();}
      }else{for(let i=-1;i<=1;i++)paint(`M0-18Q${i*25} 0 0 24`,null,'#fff1be9c',1.5);}
      break;
    }
    case 'bow':
      for(const sign of [-1,1]){
        position(ctx,0,0);ctx.scale(sign,1);
        paint('M-1-3Q0 12 18 24L17 15L27 15Q10 6 9-4Z',red,'#931427',1);
        paint('M2-3C26-34 31-17 27 0Q24 14 2 1Z',red,'#9f1d23',1.3);
        paint('M4 0Q20-6 25 1Q21 8 4 0','#8b1a2b');
        paint('M9-7Q18-17 23-16',null,'#ffbb8f',1.6);ctx.restore();
      }
      paint('M-5-7Q0-10 5-7Q8-3 5 4Q0 6-5 4Q-8 0-5-7',red,'#ad2634',1.5);break;
    case 'candy':{
      ctx.rotate(.45);
      const stick='M-9 28V-13C-9-31 15-31 15-13V-10';
      paint(stick,null,'#cd775c',13);paint(stick,null,snow,11);
      ctx.setLineDash([7,8]);ctx.lineCap='butt';paint(stick,null,'#e33837',11);break;
    }
    case 'bell':
      dot(0,19,7,'#9d4c20');
      paint('M-24 15Q-16 10-16-3C-16-26 16-26 16-3Q16 11 24 15Q0 27-24 15',gold,'#b96d24',1.4);
      paint('M-18 9Q0 14 18 9',null,'#c36926',2.7);
      paint('M-10 2Q-11-8-6-10',null,snow,3);
      ornament(ctx,'bow',0,-19,.52);break;
    case 'cookie':
      paint('M-10-8C-29-7-26 9-11 5L-16 16C-20 29-8 32 0 17C8 32 20 29 16 16L11 5C26 9 29-7 10-8L6-9H-6Z',cookie,'#a25a2c',1.7);
      dot(0,-16,13,cookie);face(5,-18);
      paint('M-17-6l2 3-2 4 1 3M17-6l-2 3 2 4-1 3M-15 15l5 3 3-1 3 3M15 15l-5 3-3-1-3 3',null,snow,2.3);
      dot(0,0,2.5,berry);dot(0,9,2.5,'#267556');break;
    case 'crystal':
      for(let i=0;i<6;i++){
        const ray='M0 0V-28M-8-20L0-13 8-20M-5-25L0-20 5-25';
        paint(ray,null,'#659bbb',4.9);paint(ray,null,'#d4f8ff',3.1);ctx.rotate(PI/3);
      }
      dot(0,0,5,snow);break;
    case 'sock':
      ctx.rotate(.24);
      paint('M-6-18H16V9C16 21 4 25-15 25C-30 25-29 6-16 4L-6 3Z',red,'#a72d2d',1.8);
      paint('M-15 4Q-29 10-21 21Q-19 24-11 24Q-6 10-15 4M16 4Q4 4 5 21Q18 19 16 4',snow);
      paint('M-8-27H18Q21-27 21-23V-16Q21-12 18-12H-8Q-12-12-12-16V-23Q-12-27-8-27',snow,'#e7c7a1');
      position(ctx,5,-2);paint(starShape(6),'#ffdc81');ctx.restore();break;
    case 'bear': case 'deer': {
      if(type==='deer')for(let i=0;i<2;i++){
        paint('M12-9Q22-16 18-27M18-18L26-24',null,'#794127',4);ctx.scale(-1,1);
      }
      const fur=gradient(ctx,-12,-23,14,26,'#ffd092','#ae6634');
      dot(0,13,14,fur,13);
      for(let sign of [-1,1]){
        dot(15*sign,-18,8,fur);dot(15*sign,-18,4,'#a15e3f');dot(11*sign,21,7,fur);dot(11*sign,22,4,'#ffcd8e');dot(14*sign,10,5,fur,8,.6*sign);
      }
      dot(0,-8,19,fur,16);dot(0,-3,8,'#ffdda8',6);dot(0,-5,3.6,type==='deer'?berry:dark,2.8);
      dot(-8,-10,2,dark);dot(8,-10,2,dark);ornament(ctx,'bow',0,8,.42);break;
    }
    case 'heart':
      paint('M0 24C-45-5-17-37 0-16C17-37 45-5 0 24Z',red,'#a5233d',1.7);
      paint('M-17-7Q-17-15-11-15',null,'#ffb9ab',3);break;
    case 'holly':
      for(let sign of [-1,1]){
        position(ctx,0,0);ctx.scale(sign,1);
        paint('M0 9Q3-8 11-12Q17-11 25-21Q22-12 28-6Q19-2 21 6Q14 4 0 9','#237c54','#1a583b',1.6);
        paint('M3 5L20-13',null,'#9ddd89',2);ctx.restore();
      }
      for(let [u,v] of [[-7,5],[8,4],[1,16]])jewel(ctx,u,v,8,['#ffc1a2','#f03d37','#9a192f']);break;
    case 'star':
      paint(starShape(29,.51),gold,'#d88725',2.3);
      for(let i=0;i<5;i++){
        paint('M0 0V-29L8.7-12Z','#fff3ae');paint('M0 0L-8.7-12 0-29Z','#ffda61');ctx.rotate(TAU/5);
      }
      paint(starShape(29,.51),null,'#ffe58e',1.35);break;
    case 'mint':
      paint('M-13-5L-28-16V16L-13 5M13-5L28-16V16L13 5','#40a276','#1b7751',1.6);
      dot(0,0,18,snow);for(let i=0;i<7;i++){
        paint('M0 0Q-12-3-9-16Q-5-18-1-18Q-9-6 0 0','#e13e45');ctx.rotate(TAU/7);
      }break;
    case 'hat':
      paint('M-24 12C-12-22 0-41 24-5L15-9L20 13Z',red,'#a13430',1.5);
      paint('M-21 10Q0 6 19 10C30 11 25 23 18 22Q0 19-21 22C-30 23-30 11-21 10',snow,'#eccbaa',1.5);dot(23,-5,7,snow);break;
    case 'crown':
      paint('M-21 16L-27-13L-11-2L0-22L11-2L27-13L21 16Z',gold,'#bd6b28',1.8);
      for(let [u,v] of [[-27,-13],[0,-22],[27,-13]])dot(u,v,3.5,'#fecd65');
      paint('M-21 10H21',null,'#fff0a2',2);dot(0,2,4,berry);break;
    case 'box': case 'parcel': case 'cream':{
      const box={box:red,parcel:gradient(ctx,-20,-10,17,24,'#48a37c','#13604b'),cream:gradient(ctx,-12,-10,18,21,'#fff2ce','#d99e5b')}[type];
      const ribbon=type==='cream'?berry:'#fada82';
      paint('M-22-9H22V23H-22Z',box,'#653c2260');paint('M-22-5H22V2H-22Z','#5c23203b');
      paint('M-25-14H25V-2H-25Z',box,'#653c2270');
      paint('M-4-13H4V23H-4Z',ribbon);
      paint('M0-15C-30-17-13-38 0-15C30-17 13-38 0-15',null,ribbon,3.8);break;
    }
    case 'snowman':
      dot(0,11,18,'#e6f4f6',16);dot(0,-10,14,snow);face(6,-12);
      paint('M0-10L-10-7L0-6Z','#de752c');paint('M-12 1Q0 6 12 1M7 5L12 14',null,berry,5);
      ornament(ctx,'hat',0,-23,.52);dot(0,11,2,dark);dot(0,19,2,dark);break;
    case 'none':
      dot(0,0,22,'#f2eee4');paint('M-11-11L11 11M-11 11L11-11',null,'#ad9f86',3);break;
  }
  ctx.restore();
}
