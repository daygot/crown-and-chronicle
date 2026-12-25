import { renderPixelArt } from '../core/PixelRenderer.js';

// Anonymous standard-bearers represent cards on the field. All face right;
// their opposing company is mirrored. Metal, team cloth and gold share a ramp.
const knight = [
  '        111111',
  '      188887771',
  '     18771118871',
  '    18711  1771',
  '    171 11119111',
  '    11 1455494321',
  '      14554494321',
  '      14444494321',
  '      199999999991',
  '      12311111121',
  '      12316616621',
  '     112343344321',
  '    187123232321',
  '   18771122222111',
  '   177188999877321',
  '  18719444887342111',
  '  187145543873213421',
  ' 187712343377211221',
  ' 1877199999991',
  '187713333323321',
  '177112222112221',
  '111134321 123431',
  '   122221 122221',
  '   111111 111111'
];
const arms = {
  sword:['    1','   151','   1541','   1541','   1541','   1541','   1541','   1541','   1541',' 19144191','  199991','   1341','   1221','    19'],
  staff:['   1','  191',' 19691','1965691',' 19691','  191','  191','  191','  191','  191','  191',' 1341',' 1221','  191','  191','  191','  191','  191','  191'],
  axe:['    1','  11511',' 15419411','1543193451','141 193451',' 1  19141','    1911','    191','    191','    191','    191','   1341','   1221','    191','    191','    191']
};
const shield=['    1','  11911','119989911','198888891','198898891','197999791','197797791',' 1977791','  19791','   191','    1'];

export function company(scene, side, calling) {
  const arm = calling==='sage'||calling==='envoy'?'staff':calling==='revolutionary'?'axe':'sword';
  const key = `company-${side}-${arm}`;
  if (!scene.textures.exists(key)) {
    const pixels = Array.from({length:24},()=>Array(26).fill(0));
    const paint = (rows,x,y)=>rows.forEach((line,j)=>Array.from(line,Number).forEach((n,i)=>{
      if (n) pixels[j+y][i+x]=n;
    }));
    paint(knight,0,0);
    paint(arms[arm],arm==='staff'?17:16,5);
    paint(shield,5,12);
    const colors=side===0?[0x68fafa,0x234595,0x309de5]:[0xff985b,0x8b153e,0xe83853];
    renderPixelArt(scene,pixels,[null,0x110e26,0x292344,0x545179,0xa6b7d5,0xfffae7,...colors,0xffc655],key,5);
  }
  return key;
}
