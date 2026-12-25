// Tiny terrain stamps, composed into the panorama at its native pixel scale.
const pine = ['   1','   12','  112',' 11122','   12','  1122',' 111122','11112222','  1122',' 111122','11112222','   2'];
const pike = ['     3','     3','     1','     1','  23 1',' 112 1','  12 1',' 11111','221121','211121','111111',' 111 1',' 1 1 1'];
const turf = [['  2  1','2 1 1',' 211  2','  1111'],['   3','  231',' 11112'],['  2','1 11  1',' 11111']];

export function stamp(ctx, kind, x, y, palette, scale = 1, variant = 0) {
  const rows = kind === 'pine' ? pine : kind === 'pike' ? pike : turf[variant];
  rows.forEach((row, i) => {
    for (let j = 0; j < row.length; j++) {
      if (row[j] === ' ') continue;
      ctx.fillStyle = palette[Number(row[j])];
      ctx.fillRect(Math.round(x + j * scale), Math.round(y + (i - rows.length) * scale), scale, scale);
    }
  });
}
