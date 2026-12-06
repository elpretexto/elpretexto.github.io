// Ilustraciones vectoriales del Club (hechas a mano en SVG, sin imágenes externas).
// Estilo "sticker": contorno grueso azul noche, colores planos, mascotas con cara, guantes y zapatillas.
export const INK = '#0A0A0C';
const O = INK;
const svg = (vb, attrs, inner) => `<svg viewBox="${vb}" overflow="visible" xmlns="http://www.w3.org/2000/svg" ${attrs || ''} aria-hidden="true" focusable="false">${inner}</svg>`;

const eye = (x, y, rx = 8.5, ry = 10, px = 1.6) => `<g class="eye"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" stroke="${O}" stroke-width="3"/><circle cx="${x + px}" cy="${y + 1}" r="${rx * .55}" fill="${O}"/><circle cx="${x + px + 1.8}" cy="${y - 1.6}" r="1.7" fill="#fff"/></g>`;
const finger = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${O}" stroke-width="8.5" stroke-linecap="round"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`;
// Guante de dibujo animado: palma + tres dedos hacia el lado "dir" (grados)
const glove = (x, y, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})">${finger(-5, -4, -9, -11)}${finger(0, -6, 0, -14)}${finger(5, -4, 9, -11)}<ellipse cx="0" cy="0" rx="8" ry="7" fill="#fff" stroke="${O}" stroke-width="3"/></g>`;
const arm = d => `<path d="${d}" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round"/>`;
const shoe = (x, y, flip = 1, c = '#fff') => `<g transform="translate(${x} ${y}) scale(${flip} 1)"><path d="M-9 -2 Q-9 -8 -2 -8 H4 Q13 -7 13 0 Q13 5 8 5 H-6 Q-9 5 -9 -2Z" fill="${c}" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><path d="M-8 2 H12" stroke="${O}" stroke-width="2" opacity=".35"/></g>`;
const leg = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${O}" stroke-width="4.5" stroke-linecap="round"/>`;
const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="4" fill="#FFB3B7" opacity=".65"/>`;
const smile = (x, y, w = 24, h = 14) => `<path d="M${x} ${y}q${w / 2} ${h} ${w} 0z" fill="${O}" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><path d="M${x + w * .3} ${y + h * .52}q${w * .2} ${h * .35} ${w * .4} 0q-${w * .2} -${h * .2} -${w * .4} 0z" fill="#FFB3B7"/>`;

// Jarra de cerveza con espuma
export const mug = (a = '') => svg('0 0 124 150', a, `
  <g class="walk">
  ${leg(48, 106, 44, 128)}${leg(74, 106, 80, 126)}${shoe(38, 134, 1, '#fff')}${shoe(88, 132, -1, '#fff')}
  <path d="M91 58h11q13 0 13 14v10q0 14-13 14H91" fill="none" stroke="${O}" stroke-width="12" stroke-linecap="round"/><path d="M91 58h11q13 0 13 14v10q0 14-13 14H91" fill="none" stroke="#E3202A" stroke-width="5" stroke-linecap="round"/>
  <rect x="30" y="40" width="62" height="68" rx="13" fill="#E3202A" stroke="${O}" stroke-width="4"/>
  <rect x="36" y="50" width="8" height="48" rx="4" fill="#FF7378"/><path d="M52 108V96M64 108V92M76 108V98" stroke="#A50D14" stroke-width="3" stroke-linecap="round"/>
  ${[[42, 36, 12], [61, 28, 15], [80, 35, 12], [52, 22, 9], [72, 21, 9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${O}" stroke-width="3.2"/>`).join('')}
  <rect x="34" y="34" width="54" height="14" fill="#fff"/>
  ${eye(49, 68)}${eye(73, 68)}${blush(41, 84)}${blush(81, 84)}${smile(49, 82, 24, 14)}
  ${arm('M30 78Q14 74 12 58')}${glove(11, 52, -10)}${arm('M92 100Q104 108 106 120')}${glove(107, 124, 170)}
  </g>`);

// Trago naranja con rodaja de limón
export const shot = (a = '') => svg('0 0 124 150', a, `
  <g class="walk">
  ${leg(50, 118, 47, 134)}${leg(72, 118, 77, 132)}${shoe(40, 139, 1, '#fff')}${shoe(84, 137, -1, '#fff')}
  <path d="M26 38H96L89 112Q88 120 80 120H42Q34 120 33 112Z" fill="#fff" opacity=".9" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M29 56H93L89 112Q88 120 80 120H42Q34 120 33 112Z" fill="#E3202A"/><path d="M29 56H93" stroke="#FF7378" stroke-width="6"/>
  <path d="M26 38H96L89 112Q88 120 80 120H42Q34 120 33 112Z" fill="none" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M38 62L41 108" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>
  <g transform="translate(24 36)"><circle r="17" fill="#F6F1EE" stroke="${O}" stroke-width="3.2"/><circle r="12" fill="#fff"/><path d="M0 -12V12M-12 0H12M-8.5 -8.5L8.5 8.5M-8.5 8.5L8.5 -8.5" stroke="#E2CFC8" stroke-width="2"/></g>
  ${eye(51, 78)}${eye(73, 78)}${blush(43, 93)}${blush(81, 93)}${smile(52, 92, 20, 12)}
  ${arm('M29 92Q14 94 10 108')}${glove(9, 112, -170)}${arm('M93 90Q108 84 110 70')}${glove(111, 64, 10)}
  </g>`);

// Botella verde
export const bottle = (a = '') => svg('0 0 124 150', a, `
  <g class="walk">
  ${leg(47, 124, 44, 139)}${leg(73, 124, 78, 137)}${shoe(38, 144, 1, '#E3202A')}${shoe(84, 142, -1, '#E3202A')}
  <path d="M45 50V37Q45 31 49 27V13H73V27Q77 31 77 37V50Q93 56 93 76V116Q93 126 83 126H39Q29 126 29 116V76Q29 56 45 50Z" fill="#23232B" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>
  <rect x="47" y="5" width="28" height="10" rx="3.5" fill="#E3202A" stroke="${O}" stroke-width="3.2"/>
  <path d="M37 76V112" stroke="#6B6B78" stroke-width="5" stroke-linecap="round"/>
  <rect x="33" y="94" width="56" height="24" rx="4" fill="#fff" stroke="${O}" stroke-width="3"/><rect x="33" y="101" width="56" height="8" fill="#E3202A"/>
  ${eye(52, 66, 7.5, 9.5)}${eye(72, 66, 7.5, 9.5)}${blush(45, 80)}${blush(79, 80)}${smile(54, 78, 16, 9)}
  ${arm('M29 96Q14 98 11 112')}${glove(10, 116, -170)}${arm('M93 92Q108 88 110 74')}${glove(111, 68, 10)}
  </g>`);

// Coctelera celeste
export const shaker = (a = '') => svg('0 0 124 150', a, `
  <g class="walk">
  ${leg(50, 130, 47, 142)}${leg(70, 130, 74, 141)}${shoe(40, 146, 1, '#E3202A')}${shoe(80, 145, -1, '#E3202A')}
  <path d="M34 52H88L82 124Q81 131 73 131H49Q41 131 40 124Z" fill="#ECE7E4" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M38 52L44 30Q46 24 52 24H70Q76 24 78 30L84 52Z" fill="#CFC8C4" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>
  <rect x="53" y="8" width="16" height="18" rx="5" fill="#E3202A" stroke="${O}" stroke-width="3.5"/>
  <path d="M42 66L46 118" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/><path d="M38 40H84" stroke="#fff" stroke-width="3" opacity=".5"/>
  ${eye(51, 80)}${eye(72, 80)}<ellipse cx="62" cy="103" rx="5.5" ry="7" fill="${O}"/>${blush(43, 96)}${blush(80, 96)}
  ${arm('M34 92Q18 96 14 110')}${glove(13, 114, -170)}${arm('M88 92Q104 96 108 110')}${glove(109, 114, 170)}
  </g>`);

// ---------- Adornos ----------
export const squiggle = (c = '#fff', a = '') => svg('0 0 96 34', a, `<path d="M9 19Q20 3 31 17T53 17T75 17T88 12" fill="none" stroke="${c}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 12Q22 6 30 12" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"/>`);
export const worm = (c = '#0A0A0C', a = '') => svg('0 0 40 70', a, `<path d="M26 8Q8 14 18 30T14 58" fill="none" stroke="${c}" stroke-width="15" stroke-linecap="round"/>`);
export const bolt = (c = '#fff', a = '') => svg('0 0 52 62', a, `<path d="M32 2L7 36H24L14 60L46 22H29Z" fill="${c}" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>`);
export const spark = (c = '#fff', a = '') => svg('0 0 24 24', a, `<path d="M12 0Q13.5 10.5 24 12Q13.5 13.5 12 24Q10.5 13.5 0 12Q10.5 10.5 12 0Z" fill="${c}"/>`);
export const burst = (c = '#fff', a = '') => {
  const p = Array.from({ length: 20 }, (_, i) => { const t = i / 20 * Math.PI * 2, r = i % 2 ? 24 : 36; return `${(40 + Math.cos(t) * r).toFixed(1)},${(40 + Math.sin(t) * r).toFixed(1)}`; }).join(' ');
  return svg('0 0 80 80', a, `<polygon points="${p}" fill="${c}" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/>`);
};
export const dot = (c = '#E2CFC8', a = '') => svg('0 0 20 20', a, `<circle cx="10" cy="10" r="8" fill="${c}" stroke="${O}" stroke-width="3"/>`);

// Iconos para las ventajas del Club (relleno + contorno grueso)
export const icoTicket = (a = '') => svg('0 0 40 40', a, `<path d="M5 12H35V17Q31 20 35 23V28H5V23Q9 20 5 17Z" fill="#E3202A" stroke="${O}" stroke-width="3" stroke-linejoin="round" transform="rotate(-8 20 20)"/><path d="M24 14V26" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 3" transform="rotate(-8 20 20)"/>`);
export const icoCake = (a = '') => svg('0 0 40 40', a, `<rect x="7" y="19" width="26" height="15" rx="4" fill="#E3202A" stroke="${O}" stroke-width="3"/><path d="M7 25Q12 29 17 25T27 25T33 26" fill="none" stroke="#fff" stroke-width="3"/><path d="M20 19V12" stroke="${O}" stroke-width="3" stroke-linecap="round"/><path d="M20 3Q24 8 20 11Q16 8 20 3Z" fill="#E2CFC8" stroke="${O}" stroke-width="2.5" stroke-linejoin="round"/>`);
export const icoCup = (a = '') => svg('0 0 40 40', a, `<path d="M11 5H29V16Q29 25 20 26Q11 25 11 16Z" fill="#E3202A" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><path d="M11 9H5Q5 18 12 19M29 9H35Q35 18 28 19" fill="none" stroke="${O}" stroke-width="3" stroke-linecap="round"/><path d="M20 26V31M13 35H27" stroke="${O}" stroke-width="3.5" stroke-linecap="round"/><path d="M15 9V16" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`);
export const crown = (a = '') => svg('0 0 40 30', a, `<path d="M4 24L7 6L15 15L20 3L25 15L33 6L36 24Z" fill="#fff" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><circle cx="7" cy="5" r="2.4" fill="#E3202A" stroke="${O}" stroke-width="1.5"/><circle cx="20" cy="3" r="2.4" fill="#E3202A" stroke="${O}" stroke-width="1.5"/><circle cx="33" cy="5" r="2.4" fill="#E3202A" stroke="${O}" stroke-width="1.5"/>`);

// Fondo de barra (siluetas de botellas y copas) para el patrón de la página
export function barPattern(fill = '#BF0F18') {
  const bottle = (x, h) => `<path d="M${x + 4} ${70 - h}h8v14q6 4 6 12v${h - 26}h-20v-${h - 26}q0-8 6-12z" fill="${fill}"/>`;
  const wine = x => `<path d="M${x} 38h18q0 18-9 20v10h6v3h-18v-3h6v-10q-9-2-9-20z" fill="${fill}" transform="translate(0 0)"/>`;
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="150" viewBox="0 0 260 150">${bottle(6, 58)}${wine(34)}${bottle(62, 46)}${bottle(88, 62)}${wine(116)}${bottle(146, 50)}${bottle(172, 58)}${wine(200)}${bottle(228, 44)}<rect x="0" y="72" width="260" height="5" rx="2" fill="${fill}"/>` +
    `<g transform="translate(0 80)">${bottle(18, 48)}${bottle(46, 58)}${wine(76)}${bottle(104, 50)}${bottle(130, 60)}${wine(158)}${bottle(188, 46)}${bottle(214, 56)}</g></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(s)}")`;
}

// Escena circular (marco tipo "foto" de las referencias): fondo de barra + mascotas
export function scene(a = '') {
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" ${a} aria-hidden="true" focusable="false"><defs><clipPath id="sc"><circle cx="100" cy="100" r="96"/></clipPath></defs>
  <g clip-path="url(#sc)"><rect width="200" height="200" fill="#A50D14"/>
  <g opacity=".55" fill="#D4141C"><rect x="14" y="62" width="172" height="5" rx="2"/><rect x="14" y="112" width="172" height="5" rx="2"/>
  ${[22, 46, 74, 98, 126, 150, 168].map((x, i) => `<path d="M${x} 62v-${22 + (i % 3) * 8}q0-6 4-8v-8h8v8q4 2 4 8v${22 + (i % 3) * 8}z"/>`).join('')}
  ${[30, 58, 90, 120, 156].map((x, i) => `<path d="M${x} ${112 - 24}h16q0 16-8 18v6h6v3h-16v-3h6v-6q-8-2-8-18z" transform="translate(0 ${i % 2 ? 2 : 0})"/>`).join('')}</g>
  
  <g transform="translate(8 40) scale(.98)">${shot('width="96" height="116"').replace('<svg ', '<svg x="0" y="0" ')}</g>
  <g transform="translate(86 46)">${bottle('width="84" height="104"')}</g>
  <rect x="0" y="162" width="200" height="40" fill="#0A0A0C"/></g>
  <circle cx="100" cy="100" r="96" fill="none" stroke="#fff" stroke-width="6"/></svg>`;
}
