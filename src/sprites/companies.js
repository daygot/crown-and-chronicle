import { surface, shape, metal } from './insignia.js';

// Anonymous companies carry their team's colours and a weapon for their Calling.
// The arm is a separate texture. Its origin sits on the far shoulder.
export function company(scene, side, calling) {
  const weapon = ['sage','envoy'].includes(calling) ? 'staff' : calling==='revolutionary' ? 'axe' : 'sword';
  const [dark, cloth, light] = side ? ['#521126','#bc2537','#ff9366'] : ['#102356','#155297','#7ae9ff'];
  const edge = '#0b0e21';
  const steel = c => {
    const g=c.createLinearGradient(28,0,73,5);
    ['#18203a','#9297aa','#f0faf9','#64708c','#27314c','#d7ecfa'].forEach((v,i)=>g.addColorStop(i/5,v));
    return g;
  };
  const key=surface(scene,'guard-'+side+'-'+weapon,120,120,c=>{
    const gold=metal(c,110), iron=steel(c);
    const silk=c.createLinearGradient(8,31,42,65);
    silk.addColorStop(0,light); silk.addColorStop(.45,cloth); silk.addColorStop(1,dark);
    const p=(path,fill,stroke=edge,width=1.6)=>shape(c,path,fill,stroke,width);
    // Windblown mantle and articulated sabatons.
    p('M44 43 Q19 39 6 73 Q18 62 21 66 L3 93 Q29 84 50 96 L60 59Z',silk);
    p('M41 50 Q28 57 15 83 Q28 72 37 71 L25 84Z',dark,null);
    p('M54 74 L68 72 79 85 76 101 86 107 86 111 64 111 62 93 47 87Z',iron);
    p('M34 75 L51 80 45 95 38 103 46 108 45 112 21 112 24 102Z',iron);
    p('M28 101 L40 102 M65 100 L76 99',null,'#f8cf71',3);
    p('M35 65 L64 63 73 84 44 89 28 82Z',silk,gold,2);
    p('M35 43 Q52 33 66 44 L74 56 64 72 35 69Z',iron);
    p('M35 65 L65 67 64 73 36 71Z','#603d28',gold,1.2);
    // Raised helmet, ridge, visor and cheek guard.
    p('M50 19 C33 16 26 6 10 35 Q16 1 41 5 Q58 7 56 22Z',silk);
    p('M48 15 Q23 3 15 25',null,light,1.6);
    p('M36 36 Q33 15 50 14 Q66 9 71 28 L70 40 56 48 40 42Z',iron);
    p('M35 29 Q53 25 73 27 L72 35 48 36Z',edge);
    p('M53 30 L67 29 62 32Z',light,null);
    p('M47 28 L47 14 53 10 58 26 74 25 73 29 57 29 56 46 46 42Z',gold);
    p('M58 35 L72 32 68 45 59 48Z',iron);
    p('M62 37 L61 43 M66 36 L65 42',null,edge,.9);
    p('M24 54 Q27 35 47 39 L54 50 48 60Z',iron,gold,2);
    // Enamel kite shield.
    p('M18 59 L38 52 56 57 Q58 79 38 90 Q20 82 18 59Z',dark,edge,4);
    p('M18 59 L38 52 56 57 Q58 79 38 90 Q20 82 18 59Z',silk,gold,2.3);
    p('M38 55 L53 59 Q53 75 38 86Z',dark,null);
    p(weapon==='sword'?'M38 58 L41 66 48 68 41 70 38 81 35 70 27 68 35 66Z':
      weapon==='axe'?'M27 62 L38 68 49 62 48 68 38 76 28 68Z':'M38 59 L46 68 38 78 30 68Z',gold,null);
  });
  const arm=surface(scene,'arm-'+side+'-'+weapon,120,120,c=>{
    const gold=metal(c,100), iron=steel(c);
    shape(c,'M63 48 L74 55 88 50 89 61 73 68 61 58Z',iron,edge,2);
    if(weapon==='sword') {
      shape(c,'M84 50 L98 12 107 5 106 18 90 52Z','#b4c9e8',edge,1.5);
      shape(c,'M88 49 L107 5 104 21Z','#faffff');
      shape(c,'M77 44 L100 51 M87 48 L81 67',null,gold,4);
    } else {
      shape(c,'M81 92 L97 17',null,edge,6);
      shape(c,'M81 92 L97 17',null,gold,3);
      shape(c,weapon==='axe'?'M88 18 L99 22 113 16 Q120 32 106 38 L99 28 86 27Z':
        'M98 3 L107 17 94 29 86 14Z',weapon==='axe'?iron:light,gold,3);
    }
    shape(c,'M80 54 Q85 46 93 52 L92 62 82 63Z',iron,edge,1.8);
  });
  return {key,arm};
}

export function drawGuard(scene, unit, side, calling, size) {
  const {key,arm}=company(scene,side,calling);
  const direction=side?-1:1;
  const body=scene.add.image(0,0,key).setFlipX(!!side).setDisplaySize(size,size);
  const weapon=scene.add.image(size*.02*direction,-size*.07,arm).setOrigin(.52,.43).setDisplaySize(size,size);
  weapon.scaleX*=direction;
  unit.add([weapon,body]);
  return weapon;
}
