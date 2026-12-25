import { surface, metal, shape } from './insignia.js';

const symbols = {
  eagle: 'M48 39 L45 33 55 33 53 45 68 34 79 31 75 40 62 47 73 44 67 52 58 54 62 59 54 58 59 72 50 68 41 72 46 58 38 59 42 54 33 52 27 44 38 47 25 40 21 31 32 34 47 45Z',
  fan: 'M48 67 L24 43 Q27 34 34 36 L45 57 37 31 Q41 25 46 27 L49 56 48 25 Q50 22 53 25 L51 56 55 27 Q61 25 64 31 L55 57 67 36 Q74 34 76 43 L52 67 55 74 45 74Z',
  keep: 'M31 68 L32 50 28 44 28 35 34 35 34 41 40 41 40 35 45 35 45 44 48 44 48 26 52 26 52 44 55 44 55 35 60 35 60 41 66 41 66 35 72 35 72 44 68 50 69 68 55 68 V60 Q50 51 45 60 V68Z',
  scarab: 'M44 37 A6 6 0 1 0 56 37 A6 6 0 1 0 44 37 M20 35 Q40 44 46 47 L40 54 Q24 52 20 35 M80 35 Q60 44 54 47 L60 54 Q76 52 80 35 M25 52 L39 57 43 63 Q30 63 25 52 M75 52 L61 57 57 63 Q70 63 75 52 M50 44 Q36 58 50 73 Q64 58 50 44',
  scales: 'M48 27 H52 V36 L72 38 V41 H52 V66 H62 L65 71 H35 L38 66 H48 V41 H28 V38 L48 36Z M23 55 H41 Q32 70 23 55 M59 55 H77 Q68 70 59 55',
  blade: 'M50 24 L55 35 53 57 66 54 66 60 53 62 53 71 56 75 44 75 47 71 47 62 34 60 34 54 47 57 45 35Z'
};
const houses = {
  napoleon: ['eagle',0x471733,0xa12a47,0xfa5462,0xffb08b],
  zhuge: ['fan',0x271957,0x58329a,0xab79ee,0xe5cdff],
  netanyahu: ['keep',0x122a55,0x1757a3,0x439de2,0xa3eaff],
  cleopatra: ['scarab',0x093244,0x046265,0x0bbb9c,0x99ffe3],
  lincoln: ['scales',0x482439,0x964023,0xf48b2d,0xffdb7d],
  joan: ['blade',0x342049,0x953565,0xef5d99,0xffc2cf]
};

export function house(scene,id) {
  const [design,dark,mid,bright,shine] = houses[id];
  const key = surface(scene, 'crest-'+id,100,100,c => {
    const gold=metal(c,100);
    const enamel=c.createRadialGradient(38,23,0,50,50,58);
    enamel.addColorStop(0,'#'+mid.toString(16).padStart(6,'0'));
    enamel.addColorStop(1,'#090e20');
    for (const r of [46,42,36]) {
      c.beginPath(); c.arc(50,50,r,0,Math.PI*2);
      c.fillStyle=enamel; c.fill(); c.strokeStyle=gold; c.lineWidth=r===46?3:1; c.stroke();
    }
    c.fillStyle='#ffde96';
    for (let i=0; i<32; i++) {
      const t=i*Math.PI/16;
      c.beginPath(); c.arc(50+39*Math.cos(t),50+39*Math.sin(t),i%4?0.7:1.7,0,Math.PI*2); c.fill();
    }
    if (design==='scales') shape(c,'M23 56 L32 39 41 56 M59 56 L68 39 77 56',null,gold,1.8);
    shape(c,symbols[design],gold,'#fff0b1',0.75);
  });
  return {key,dark,mid,bright,shine};
}
