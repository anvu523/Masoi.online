/* Hình vẽ: mặt nạ giấy bồi của từng vai và các ngôi nhà. Tất cả là SVG vẽ bằng mã, không có ảnh ngoài. */
const K='#17130d',W='#fff8e6',P=(d,f='none',x='')=>`<path d="${d}" fill="${f}" ${x}/>`,C=(x,y,r,f,e='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`,two=s=>s+`<g transform="matrix(-1 0 0 1 120 0)">${s}</g>`;
const FACE='M60 18C90 18 104 40 102 68 100 98 82 124 60 124S20 98 18 68C16 40 30 18 60 18Z',NS='stroke="none"';
const wolfM=(c,cub)=>two(P('M24 50L12 4Q34 8 52 26Z',c)+P('M27 36L20 14 38 25Z',K,NS))+P(FACE,c)+P('M19 74Q36 66 48 86 60 76 72 86 84 66 101 74C98 100 82 124 60 124S22 100 19 74Z',W)
 +(cub?two(C(40,58,12,W)+C(43,60,6,K,NS)+C(45,57,2,W,NS)):two(P('M24 50Q38 44 53 63 36 68 24 50Z','#ffd23f')+C(41,58,3.5,K,NS)))+P('M60 24V40M50 28V38M70 28V38')
 +P('M48 82Q60 74 72 82 70 94 60 96 50 94 48 82Z',K)+P('M60 96V102M38 100Q48 111 60 102 72 111 82 100')+(cub?P('M54 107Q60 122 66 107Z','#e8675a'):two(P('M42 104L46 117 52 107Z',W,'stroke-width="2.5"')));
const eye=(o='')=>two(P('M30 62Q41 52 52 62 41 71 30 62Z',W)+C(42,62,4.5,K,NS)+(o||P('M29 51Q40 44 52 51'))),blush=f=>two(C(32,82,8,f,NS)),nose=P('M60 62V80Q54 84 52 80'),smile=P('M44 95Q60 108 76 95');
const human=c=>P(FACE,c)+eye()+nose+blush('#e8806a')+smile;
let uid=0;
const M={
 wolf:()=>wolfM('#d63d22'),cub:()=>wolfM('#f0913f',1),
 alpha:()=>wolfM('#cfc8b4')+P('M38 26L33 0 49 13 60-5 71 13 87 0 82 26Q60 18 38 26Z','#ffd23f')+C(60,13,4,'#d63d22',NS)+P('M84 50L96 70','none','stroke="#b3301a" stroke-width="3"'),
 prince:()=>human('#f3c795')+P('M21 42L14 4 40 23 60 0 80 23 106 4 99 42Q60 27 21 42Z','#ffd23f')+C(60,23,5,'#d63d22',NS)+two(C(36,29,3.5,'#43a196',NS))+P('M24 33Q60 19 96 33','none','stroke-width="2.5"'),
 sick:()=>P(FACE,'#dfe3b4')+two(P('M30 62Q41 70 52 62')+P('M28 49Q41 50 53 55'))+blush('#e8806a')+P('M26 80Q60 69 94 80L91 104Q60 121 29 104Z','#43a196')+P('M28 90Q60 80 92 90M30 99Q60 90 90 99','none','stroke-width="2.5"')+P('M22 36Q26 8 60 8T98 36Q78 26 60 27T22 36Z',W)+P('M34 22Q60 12 86 22','none','stroke-width="2.5"')+P('M90 42Q97 53 90 58 83 53 90 42Z','#8fd0e0','stroke-width="2.5"'),
 half:()=>{const i='c'+(++uid);return `<clipPath id="${i}"><path d="M60-5H130V135H60Z"/></clipPath>`+human('#f3c795')+`<g clip-path="url(#${i})">${wolfM('#d63d22')}</g>`+P('M60 18V124','none','stroke-dasharray="7 7"')},
 vil:()=>human('#f3c795')+P('M60 0L116 44Q60 62 4 44Z','#e8b84a')+P('M60 0L40 50M60 0L80 50M22 32Q60 44 98 32M40 17Q60 24 80 17','none','stroke-width="2.5"'),
 seer:()=>P(FACE,'#43a196')+two(P('M30 70Q41 78 52 70M29 60Q40 54 52 60'))+P('M44 42Q60 26 76 42 60 58 44 42Z','#ffd23f')+C(60,42,5.5,K,NS)+nose+P('M50 97Q60 102 70 97')+P('M16 44Q22 6 60 6T104 44Q84 22 60 24T16 44Z','#f8ecce')+P('M30 24Q60 8 90 24'),
 guard:()=>P(FACE,'#e8b84a')+eye(P('M26 54L54 48','none','stroke-width="7"'))+nose+P('M60 88Q44 82 34 96 48 94 60 94 72 94 86 96 76 82 60 88Z',K)+P('M50 106H70')+P('M60-2L66 14Q100 20 110 46 60 32 10 46 20 20 54 14Z','#b3301a')+C(60,26,6,'#ffd23f'),
 witch:()=>P('M18 60Q4 96 14 122L34 112ZM102 60Q116 96 106 122L86 112Z','#dcd6c4')+P(FACE,'#a7b54a')+eye()+P('M60 60Q50 78 54 84 62 88 66 80')+C(74,84,3,'#5f6b1f')+P('M40 96Q62 114 82 92 74 112 58 110 46 108 40 96Z',K)+P('M56 101H63V107H56Z',W,'stroke-width="2"')+P('M16 48Q24 14 60 16T104 48Q82 32 60 34T16 48Z','#2a5b63')+C(60,10,10,'#dcd6c4'),
 hunter:()=>P(FACE,'#c98348')+two('')+P('M66 62H92M66 51L94 50')+P('M28 62Q40 51 53 62 40 72 28 62Z',W)+C(41,62,5,K,NS)+P('M27 49L53 53','none','stroke-width="6"')+nose+P('M46 100Q60 94 76 100')+P('M80 70L90 88')+P('M17 46Q60 28 103 46L103 34Q60 14 17 34Z','#d63d22')+P('M92 34Q92 8 110-2 114 18 100 36Z','#43a196')+P('M96 32L108 6'),
 cupid:()=>two(C(24,34,13,'#ffd23f')+C(40,20,14,'#ffd23f'))+C(60,16,14,'#ffd23f')+P(FACE,'#f4a79b')+eye()+two(P('M32 92C22 84 22 76 28 76 31 76 32 79 32 80 32 79 34 76 37 76 43 76 42 84 32 92Z','#d63d22','stroke-width="2.5"'))+nose+P('M50 96Q55 90 60 95 65 90 70 96 66 106 60 106 54 106 50 96Z','#d63d22')+P('M34 36Q46 24 60 32 74 24 86 36'),
 elder:()=>P(FACE,'#efc9a2')+two(P('M30 64Q41 72 52 64')+P('M24 54Q38 42 54 54 38 52 24 54Z',W))+nose+P('M60 88Q40 80 24 82 26 118 60 136 94 118 96 82 80 80 60 88Z',W)+P('M50 98Q60 104 70 98M46 110V120M60 112V126M74 110V120')+P('M20 40Q24 8 60 8T100 40Q80 28 60 28T20 40Z',K)+P('M28 26Q60 10 92 26','none','stroke="#fff8e6" stroke-width="2.5"'),
 fool:()=>two(C(26,22,13,K)+P('M18 34L34 30','none','stroke="#d63d22" stroke-width="6"'))+P(FACE,'#f7b9a0')+two(P('M28 62Q40 48 52 62')+P('M28 48Q40 38 50 46')+C(30,80,11,'#d63d22',NS))+C(60,74,8,'#d63d22')+P('M34 90Q60 98 86 90 80 116 60 116 40 116 34 90Z',K)+P('M42 94Q60 99 78 94L76 101Q60 104 44 101Z',W,NS)+P('M46 22Q60 32 74 22 70 8 60 8 50 8 46 22Z',K)};
const mask=r=>`<svg viewBox="-2 -8 124 148" stroke="${K}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${M[r]()}</svg>`;

/* ---------- Nhà ---------- */
const ROOF=['#d63d22','#43a196','#e8b84a','#c98348','#f0913f','#8fa03a','#b3301a'];
const house=i=>{const k=i%3,r='var(--roof)',w='var(--wall)',n='var(--win)';return `<svg viewBox="0 0 110 86" stroke="${K}" stroke-width="4" stroke-linejoin="round" aria-hidden="true">`+[
 P('M20 42H90V82H20Z',w)+P('M4 44C20 42 26 28 32 14H78C84 28 90 42 106 44 90 50 20 50 4 44Z',r)+P('M22 34H88M28 24H82','none','stroke-width="2.5"')+P('M46 82V58H64V82M28 56H38V66H28ZM72 56H82V66H72Z',n),
 P('M24 38H86V82H24Z',w)+P('M10 42L36 6H74L100 42Z',r)+P('M30 42L44 6M55 42V6M80 42L66 6','none','stroke-width="2.5"')+P('M62 82V54H78V82M32 54H50V66H32Z',n),
 P('M26 66V84M84 66V84M55 66V84','none','stroke-width="6"')+P('M18 38H92V68H18Z',w)+P('M6 40L55 4 104 40Z',r)+P('M30 40L55 4 80 40','none','stroke-width="2.5"')+P('M46 68V48H64V68M26 48H36V58H26ZM74 48H84V58H74Z',n)][k]+'</svg>'};
