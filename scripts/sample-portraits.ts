/**
 * Illustrated passport-style portraits for SAMPLE students only (demo data).
 * Real students get real photos uploaded or taken from the student form.
 */
const SKIN = ['#8d5524', '#9a6234', '#7a4a26', '#a86d3f', '#6b4023', '#b5784a'];
const HAIR = ['#1b1410', '#231a14', '#2b1d14'];
const SCARF = ['#1e3a5f', '#6b2140', '#2f4f3a', '#4b3b6b', '#7a5230'];

function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}

/** Returns an SVG portrait (300×400) as a Buffer. `r` is a 0..1 random generator so output is repeatable. */
export function portrait(sex: 'M' | 'F', r: () => number): Buffer {
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const skin = pick(SKIN), dark = shade(skin, 0.78), hair = pick(HAIR), lip = shade(skin, 0.62);
  const uniform = '#1f3b63', uniformDark = '#162b49';
  const faceRx = 58 + Math.round(r() * 6), faceRy = 72 + Math.round(r() * 6);
  const style = sex === 'M' ? 'short' : pick(['bun', 'braids', 'scarf', 'afro']);
  const scarf = pick(SCARF);
  const smile = r() < 0.6;
  const eyeY = 182, browLift = Math.round(r() * 3);

  const back = `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef3f8"/><stop offset="1" stop-color="#d9e3ee"/></linearGradient>
    <radialGradient id="fc" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="${shade(skin, 1.08)}"/><stop offset="1" stop-color="${skin}"/></radialGradient></defs>
    <rect width="300" height="400" fill="url(#bg)"/>`;
  const behind = style === 'scarf'
    ? `<path d="M60 400 C55 300 70 120 150 92 C230 120 245 300 240 400Z" fill="${scarf}"/>`
    : style === 'afro' ? `<ellipse cx="150" cy="150" rx="${faceRx + 30}" ry="${faceRy + 18}" fill="${hair}"/>`
    : style === 'braids' ? `<path d="M84 160 C78 240 86 300 96 330 L120 330 C112 280 104 220 108 170Z M216 160 C222 240 214 300 204 330 L180 330 C188 280 196 220 192 170Z" fill="${hair}"/>` : '';
  const body = `<path d="M30 400 C36 318 86 292 150 292 C214 292 264 318 270 400Z" fill="${uniform}"/>
    <path d="M118 296 L150 350 L182 296 C172 292 160 290 150 290 C140 290 128 292 118 296Z" fill="#f8fafc"/>
    <path d="M142 300 L150 312 L158 300 L156 360 L150 372 L144 360Z" fill="#b91c1c"/>
    <path d="M118 296 L150 350 L132 400 L100 400 L104 310Z M182 296 L150 350 L168 400 L200 400 L196 310Z" fill="${uniformDark}" opacity=".55"/>`;
  const neck = `<path d="M128 240 L128 300 C140 310 160 310 172 300 L172 240Z" fill="${dark}"/>`;
  const ears = style === 'scarf' ? '' : `<ellipse cx="${150 - faceRx + 2}" cy="188" rx="10" ry="15" fill="${dark}"/><ellipse cx="${150 + faceRx - 2}" cy="188" rx="10" ry="15" fill="${dark}"/>`;
  const face = `<ellipse cx="150" cy="180" rx="${faceRx}" ry="${faceRy}" fill="url(#fc)"/>`;
  const front = style === 'short'
    ? `<path d="M${150 - faceRx - 2} 172 C${150 - faceRx} 112 112 98 150 98 C188 98 ${150 + faceRx} 112 ${150 + faceRx + 2} 172 C${150 + faceRx - 6} 140 190 128 150 128 C110 128 ${150 - faceRx + 6} 140 ${150 - faceRx - 2} 172Z" fill="${hair}"/>`
    : style === 'bun' ? `<circle cx="150" cy="92" r="26" fill="${hair}"/><path d="M${150 - faceRx - 4} 180 C${150 - faceRx - 6} 112 110 100 150 100 C190 100 ${150 + faceRx + 6} 112 ${150 + faceRx + 4} 180 C${150 + faceRx - 8} 136 188 124 150 124 C112 124 ${150 - faceRx + 8} 136 ${150 - faceRx - 4} 180Z" fill="${hair}"/>`
    : style === 'braids' ? `<path d="M${150 - faceRx - 6} 190 C${150 - faceRx - 8} 110 110 96 150 96 C190 96 ${150 + faceRx + 8} 110 ${150 + faceRx + 6} 190 C${150 + faceRx - 6} 136 188 122 150 122 C112 122 ${150 - faceRx + 6} 136 ${150 - faceRx - 6} 190Z" fill="${hair}"/>
       <path d="M120 104 L126 124 M138 98 L140 122 M150 97 L150 122 M162 98 L160 122 M180 104 L174 124" stroke="${shade(hair, 1.8)}" stroke-width="2"/>`
    : style === 'afro' ? `<path d="M${150 - faceRx - 4} 170 C${150 - faceRx} 120 116 112 150 112 C184 112 ${150 + faceRx} 120 ${150 + faceRx + 4} 170 C${150 + faceRx - 10} 138 186 130 150 130 C114 130 ${150 - faceRx + 10} 138 ${150 - faceRx - 4} 170Z" fill="${hair}"/>`
    : `<path d="M${150 - faceRx - 8} 230 C${150 - faceRx - 14} 140 110 104 150 104 C190 104 ${150 + faceRx + 14} 140 ${150 + faceRx + 8} 230 C${150 + faceRx - 2} 170 196 128 150 126 C104 128 ${150 - faceRx + 2} 170 ${150 - faceRx - 8} 230Z" fill="${shade(scarf, 1.12)}" opacity=".95"/>`;
  const eyes = [-24, 24].map(dx => `<ellipse cx="${150 + dx}" cy="${eyeY}" rx="10" ry="6.5" fill="#fbf7f2"/><circle cx="${150 + dx}" cy="${eyeY}" r="5" fill="#2a1a10"/><circle cx="${151.5 + dx}" cy="${eyeY - 1.5}" r="1.4" fill="#fff"/>`).join('');
  const brows = `<path d="M114 ${165 - browLift} Q126 ${158 - browLift} 138 ${164 - browLift}" stroke="${hair}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M162 ${164 - browLift} Q174 ${158 - browLift} 186 ${165 - browLift}" stroke="${hair}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  const nose = `<path d="M146 190 Q143 208 140 212 Q150 218 160 212 Q157 208 154 190" fill="none" stroke="${shade(skin, 0.7)}" stroke-width="2.4" stroke-linecap="round"/>`;
  const mouth = smile ? `<path d="M132 230 Q150 244 168 230 Q150 236 132 230Z" fill="${lip}"/><path d="M134 231 Q150 240 166 231" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>`
    : `<path d="M134 232 Q150 238 166 232" stroke="${lip}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  const earrings = sex === 'F' && style !== 'scarf' ? `<circle cx="${150 - faceRx + 2}" cy="204" r="3.5" fill="#d4af37"/><circle cx="${150 + faceRx - 2}" cy="204" r="3.5" fill="#d4af37"/>` : '';

  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400">${back}${behind}${body}${neck}${ears}${face}${front}${brows}${eyes}${nose}${mouth}${earrings}</svg>`);
}
