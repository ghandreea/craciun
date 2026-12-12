from pathlib import Path
import shutil

ROOT = Path(__file__).parent / 'app' / 'assets'
ROOT.mkdir(parents=True, exist_ok=True)

def svg(name, bg, content):
    text = f'''<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <defs>
      <filter id="shadow" x="-40%" y="-30%" width="180%" height="190%"><feDropShadow dx="0" dy="14" stdDeviation="12" flood-color="#1c3928" flood-opacity=".14"/></filter>
      <linearGradient id="bottle" x1="0" x2="1" y1="0" y2=".3"><stop stop-color="#b87b30"/><stop offset=".25" stop-color="#e4b85b"/><stop offset=".55" stop-color="#b68235"/><stop offset=".8" stop-color="#e4bb65"/><stop offset="1" stop-color="#90642c"/></linearGradient>
      <linearGradient id="green" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#517164"/><stop offset="1" stop-color="#233e33"/></linearGradient>
      <linearGradient id="clay" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#c98d77"/><stop offset="1" stop-color="#a66450"/></linearGradient>
      <linearGradient id="paper" x1="0" x2="1"><stop stop-color="#f6f1e4"/><stop offset="1" stop-color="#e8e2d4"/></linearGradient>
      <pattern id="knit" width="11" height="12" patternUnits="userSpaceOnUse"><path d="m1 1 4 5-4 5m10-10L7 6l4 5" fill="none" stroke="#e1ab94" stroke-width="1" opacity=".55"/></pattern>
      <pattern id="mesh" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.2" fill="#718d9e" opacity=".6"/></pattern>
    </defs>
    <rect width="600" height="400" fill="{bg}"/>
    <circle cx="480" cy="20" r="250" fill="#fff" opacity=".16"/>
    {content}
    </svg>'''
    (ROOT / f'{name}.svg').write_text(text)

colors = ['#d7ad60','#b66a56','#cb857e','#7c899f','#738b71','#495d51','#f0c482','#dd9d7e','#b68ea2','#c6bd8b','#91ac9c','#657a9d']
pods = ''.join(f'<rect x="{177+(i%6)*36}" y="{158+(i//6)*46}" width="28" height="35" rx="5" fill="{c}"/><rect x="{181+(i%6)*36}" y="{162+(i//6)*46}" width="19" height="4" rx="2" fill="white" opacity=".18"/>' for i,c in enumerate(colors))
svg('paints','#f3e8df',f'''<ellipse cx="309" cy="323" rx="144" ry="13" fill="#aa826b" opacity=".1"/>
<g transform="rotate(-8 300 210)" filter="url(#shadow)"><rect x="150" y="73" width="261" height="85" rx="14" fill="#f5f2e7" stroke="#d5d3c8" stroke-width="2"/><rect x="162" y="84" width="237" height="64" rx="7" fill="#edece0"/><path d="M178 101h205m-205 16h205m-205 16h205" stroke="#dedfd2" stroke-width="2"/><rect x="148" y="146" width="265" height="132" rx="13" fill="#faf8ee" stroke="#d3d5c7" stroke-width="2"/>{pods}<rect x="261" y="278" width="40" height="7" rx="3" fill="#d5d9c9"/></g>
<g transform="rotate(24 448 220)"><path d="M442 106h11v181l-6 28-5-28Z" fill="#957155"/><path d="M442 106h11v36h-11Z" fill="#d2c4ac"/><path d="M442 109c-6-20 1-29 5-41 4 13 12 23 6 41Z" fill="#5b6b57"/><path d="M445 159v110" stroke="#bc9472" stroke-width="2"/></g>''')

svg('headphones','#e7eee8','''<ellipse cx="302" cy="330" rx="116" ry="15" fill="#294d3a" opacity=".1"/>
<g transform="rotate(-12 300 220)" filter="url(#shadow)"><path d="M202 252v-66a98 98 0 0 1 196 0v66" fill="none" stroke="#2b493a" stroke-width="29"/><path d="M206 187a94 94 0 0 1 188 0" fill="none" stroke="#547560" stroke-width="7"/><path d="M204 224v-25m191 25v-25" stroke="#b0bba9" stroke-width="8"/><rect x="178" y="215" width="61" height="107" rx="27" fill="url(#green)"/><rect x="185" y="224" width="31" height="87" rx="15" fill="#1f352b"/><rect x="188" y="228" width="23" height="80" rx="11" fill="#3b5747"/><rect x="363" y="215" width="61" height="107" rx="27" fill="url(#green)"/><rect x="386" y="223" width="31" height="88" rx="15" fill="#1e352a"/><rect x="390" y="229" width="22" height="76" rx="11" fill="#3c5749"/><circle cx="376" cy="260" r="3" fill="#a1b298"/><path d="M221 244v42m149-42v42" stroke="#637e65" stroke-width="2" opacity=".8"/></g>''')

studs = ''.join(f'<ellipse cx="{x}" cy="{y}" rx="12" ry="5" fill="{c}"/><path d="M{x-12} {y}v6a12 5 0 0 0 24 0v-6" fill="{c}"/>' for x,y,c in [(230,190,'#b8c39c'),(268,190,'#b8c39c'),(306,190,'#b8c39c'),(343,190,'#b8c39c'),(346,221,'#d99767'),(383,221,'#d99767'),(211,240,'#d99767')])
svg('blocks','#f3e9db',f'''<ellipse cx="305" cy="331" rx="148" ry="14" fill="#9d805c" opacity=".12"/>
<g transform="translate(-5 0)" filter="url(#shadow)"><path d="m169 258 214-18 57 20-218 23Z" fill="#af7552"/><path d="m169 258 53 25v20l-53-24Z" fill="#b57c58"/><path d="m222 283 218-23v20l-218 23Z" fill="#d69b6c"/><rect x="197" y="229" width="207" height="46" rx="3" fill="#d59767"/><path d="m404 229 30 13v36l-30-3Z" fill="#ad7552"/><path d="m214 192 137-10 42 21-139 10Z" fill="#bcc69e"/><path d="m214 192 40 21v60l-40-18Z" fill="#8c9f75"/><path d="m254 213 139-10v60l-139 10Z" fill="#a3b58a"/><rect x="265" y="218" width="44" height="35" rx="2" fill="#d8e5d8"/><rect x="320" y="214" width="46" height="36" rx="2" fill="#d8e5d8"/><path d="m271 222 29-2m26-1 29-2" stroke="white" stroke-width="3" opacity=".6"/>{studs}<ellipse cx="240" cy="294" rx="28" ry="33" fill="#34443b"/><ellipse cx="240" cy="294" rx="14" ry="18" fill="#e2d0aa"/><ellipse cx="389" cy="283" rx="28" ry="33" fill="#34443b"/><ellipse cx="389" cy="283" rx="14" ry="18" fill="#e2d0aa"/><path d="m410 250 21-2" stroke="#efdfab" stroke-width="7"/><path d="M205 249v19" stroke="#a15d49" stroke-width="6"/></g>''')

svg('book','#eee9f2','''<ellipse cx="302" cy="333" rx="110" ry="13" fill="#786681" opacity=".1"/>
<g transform="rotate(12 300 207)" filter="url(#shadow)"><path d="M219 89h163v243H219z" fill="#b2a1b9"/><path d="m226 81 154 4v238l-154-4Z" fill="url(#paper)"/><path d="M211 77h163v240H211z" fill="#899c89"/><path d="M211 77h12v240h-12z" fill="#6c856e"/><rect x="235" y="98" width="116" height="192" rx="1" fill="none" stroke="#cfd9be" stroke-width="1"/><text x="293" y="136" text-anchor="middle" fill="#edf0d8" font-family="Georgia,serif" font-size="14" letter-spacing="3">MICI</text><text x="293" y="160" text-anchor="middle" fill="#edf0d8" font-family="Georgia,serif" font-size="19">AVENTURI</text><text x="293" y="182" text-anchor="middle" fill="#edf0d8" font-family="Georgia,serif" font-size="13" font-style="italic">mari descoperiri</text><circle cx="314" cy="219" r="13" fill="#e0cf9f"/><path d="m240 271 32-48 18 27 16-18 42 39Z" fill="#c6d0ad"/><path d="m255 271 19-30 20 30Z" fill="#6c846f"/><path d="M239 304h109" stroke="#c9d3bb"/><path d="M241 325h129m-129 3h129" stroke="#d1cabd" stroke-width="1"/></g>''')

svg('perfume','#f2e9df','''<ellipse cx="300" cy="337" rx="100" ry="14" fill="#997245" opacity=".1"/>
<g filter="url(#shadow)"><rect x="226" y="144" width="149" height="184" rx="26" fill="url(#bottle)"/><rect x="236" y="153" width="129" height="164" rx="21" fill="#ddb86c" opacity=".4"/><rect x="240" y="157" width="10" height="147" rx="5" fill="#fff5cc" opacity=".35"/><path d="M256 155h76" stroke="#f9dc9c" opacity=".6" stroke-width="3"/><rect x="261" y="129" width="78" height="26" rx="4" fill="#a98b4d"/><rect x="254" y="88" width="92" height="51" rx="7" fill="#405248"/><path d="M261 96h78m-78 7h78m-78 7h78m-78 7h78m-78 7h78" stroke="#718072" stroke-width="1" opacity=".7"/><rect x="249" y="208" width="103" height="69" rx="2" fill="#f6efdb"/><rect x="255" y="214" width="91" height="57" fill="none" stroke="#c4b38b" stroke-width="1"/><text x="300" y="239" text-anchor="middle" fill="#5e5946" font-family="Georgia,serif" font-size="14" letter-spacing="3">SANTAL</text><text x="300" y="257" text-anchor="middle" fill="#8a8061" font-family="Georgia,serif" font-size="9" letter-spacing="1">EAU DE PARFUM</text></g><path d="M414 311c22-55 21-112 13-162m-13 163c16-16 21-33 20-45m-12 8c-16-18-20-35-16-49" fill="none" stroke="#9b9f82" stroke-width="2" opacity=".6"/><ellipse cx="432" cy="231" rx="8" ry="18" transform="rotate(34 432 231)" fill="#a9b08d" opacity=".7"/><ellipse cx="410" cy="202" rx="7" ry="17" transform="rotate(-24 410 202)" fill="#a9b08d" opacity=".7"/>''')

grid=''.join(f'<path d="M{x} 74v165" stroke="#b5bfba" stroke-width="1"/>' for x in range(244,365,12))+''.join(f'<path d="M230 {y}h149" stroke="#b5bfba" stroke-width="1"/>' for y in range(85,240,12))
svg('racket','#e4edf0',f'''<defs><clipPath id="strings"><ellipse cx="300" cy="148" rx="68" ry="83"/></clipPath></defs><ellipse cx="307" cy="334" rx="116" ry="13" fill="#537681" opacity=".1"/><g transform="rotate(27 300 207)" filter="url(#shadow)"><path d="M272 220q28 72 56 0m-28 39v74" fill="none" stroke="#425c56" stroke-width="7"/><ellipse cx="300" cy="148" rx="76" ry="92" fill="#eef3f1" stroke="#39534c" stroke-width="9"/><g clip-path="url(#strings)">{grid}</g><ellipse cx="300" cy="148" rx="69" ry="85" fill="none" stroke="#e0e9e3" stroke-width="2"/><path d="M300 268v68" stroke="#667d7b" stroke-width="17" stroke-linecap="round"/><path d="m292 279 17-5m-17 16 17-5m-17 16 17-5m-17 16 17-5m-17 16 17-5m-17 16 17-5" stroke="#bdcbc1" stroke-width="1.2"/></g><circle cx="403" cy="307" r="26" fill="#c5ce8a"/><path d="M389 286c27 11 28 31 16 45" fill="none" stroke="#eff2cd" stroke-width="3"/>''')

svg('mug','#eeeade','''<ellipse cx="292" cy="329" rx="120" ry="15" fill="#75826a" opacity=".12"/><g filter="url(#shadow)"><path d="M368 184c104-27 104 119-2 104" fill="none" stroke="#486a54" stroke-width="23"/><path d="M367 185c80-18 82 96 1 97" fill="none" stroke="#6e8d70" stroke-width="7"/><path d="M211 177h162l-10 120c-5 41-139 41-144 0Z" fill="url(#green)"/><ellipse cx="292" cy="177" rx="81" ry="22" fill="#729078"/><ellipse cx="292" cy="178" rx="68" ry="15" fill="#a28769"/><ellipse cx="292" cy="180" rx="64" ry="12" fill="#715640"/><path d="M277 177c7-8 31-4 33 0-3 6-37 5-43 0 4-9 49-9 57 0" fill="none" stroke="#bfa483" stroke-width="2"/><path d="m229 201 8 90c1 10 5 17 10 20" fill="none" stroke="#8ca58a" stroke-width="5" opacity=".5"/><path d="M279 136c-17-25 16-25 2-52m27 48c-17-26 15-24 2-54" fill="none" stroke="#bfc6b2" stroke-width="4" stroke-linecap="round" opacity=".6"/><path d="M274 250c0-11 13-14 18-3 5-11 18-8 18 3 0 12-18 22-18 22s-18-10-18-22Z" fill="none" stroke="#b7c8ac" stroke-width="2"/></g>''')

svg('speaker','#e7ecf2','''<ellipse cx="303" cy="337" rx="92" ry="13" fill="#5c738a" opacity=".12"/>
<g transform="rotate(-8 300 215)" filter="url(#shadow)"><rect x="228" y="92" width="145" height="233" rx="57" fill="#47657b"/><rect x="234" y="101" width="133" height="213" rx="52" fill="url(#mesh)"/><rect x="242" y="99" width="116" height="34" rx="17" fill="#6b8495"/><path d="M277 115h10m-5-5v10m19-5h10" stroke="#d4dde0" stroke-width="2.5" stroke-linecap="round"/><rect x="271" y="251" width="58" height="25" rx="8" fill="#b8bfb8"/><path d="m293 258 10 6-10 6Z" fill="#536e7c"/><path d="M364 132c37-11 39-48 20-54" fill="none" stroke="#a4b0ba" stroke-width="8" stroke-linecap="round"/></g>''')

fringe=''.join(f'<path d="M{x} 303v27" stroke="#b97860" stroke-width="4" stroke-linecap="round"/>' for x in range(240,377,9))
svg('scarf','#f1e5df',f'''<ellipse cx="306" cy="337" rx="129" ry="12" fill="#a07561" opacity=".1"/>
<g transform="rotate(-17 300 210)" filter="url(#shadow)"><path d="M230 90h141v217H230Z" fill="url(#clay)"/>{fringe}<rect x="230" y="90" width="141" height="216" fill="url(#knit)"/><path d="M215 96c9-30 146-29 162-4v92H215Z" fill="#b77a63"/><path d="M215 96c9-30 146-29 162-4v92H215Z" fill="url(#knit)"/><path d="M217 184h158" stroke="#e3aa8b" stroke-width="3"/><path d="M231 289h140m-140 6h140" stroke="#dea089" stroke-width="2"/><rect x="331" y="224" width="20" height="30" rx="1" fill="#eee3cc"/><path d="M338 232v15m7-15v15" stroke="#ac8c6b"/></g>''')

svg('surprise','#edf3e7','''<ellipse cx="300" cy="337" rx="120" ry="13" fill="#6f8768" opacity=".1"/><g transform="rotate(-5 300 215)" filter="url(#shadow)"><rect x="204" y="179" width="190" height="144" rx="4" fill="#b8c8a9"/><path d="M204 179h190v20H204z" fill="#a5b99a"/><rect x="191" y="157" width="216" height="39" rx="5" fill="#c9d5b9"/><path d="M282 157h35v166h-35Z" fill="#9d605b"/><path d="M300 159c-93 5-100-55-64-60 39-6 64 60 64 60Z" fill="none" stroke="#9d605b" stroke-width="14"/><path d="M300 159c93 5 100-55 64-60-39-6-64 60-64 60Z" fill="none" stroke="#9d605b" stroke-width="14"/><path d="m302 163-47 60 10-43m38-17 49 58-8-43" fill="#9d605b"/><rect x="294" y="146" width="15" height="20" rx="6" fill="#af7770"/><path d="m345 213 28 12-17 34-28-12Z" fill="#f3efd9"/><circle cx="346" cy="221" r="2" fill="#a9b695"/><path d="m309 164 37 57" fill="none" stroke="#e7ddbb" stroke-width="1.5"/></g>''')

(ROOT/'holiday.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><path d="m60 5 21 29H70l18 24H75l18 22H30l18-22H36l18-24H44Z" fill="#b1c29f"/><path d="M61 27v63" stroke="#6f8e60" stroke-width="2"/><rect x="13" y="59" width="42" height="33" rx="2" fill="#c39b7c"/><rect x="10" y="53" width="48" height="10" rx="2" fill="#d0ac8d"/><path d="M30 53h8v39h-8Z" fill="#f0dfc0"/><path d="M34 54c-26 0-27-21-15-20 9 0 15 20 15 20Zm0 0c26 0 27-21 15-20-9 0-15 20-15 20Z" fill="none" stroke="#e8d1ad" stroke-width="5"/><path d="m78 8 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#c7b477"/><circle cx="83" cy="44" r="2" fill="#c7b477"/><circle cx="18" cy="18" r="2" fill="#b1c29f"/></svg>''')
(ROOT/'favicon.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#245b49"/><g fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"><path d="M11 22h26v16H11zm-2-6h30v7H9zm15 0v22"/><path d="M24 16c-12 0-14-10-8-10 6 0 8 10 8 10Zm0 0c12 0 14-10 8-10-6 0-8 10-8 10Z"/></g></svg>''')

from fontTools import subset
for family,filename,out in [('inter','Inter_400Regular.ttf','inter.woff'),('inter','Inter_700Bold.ttf','inter-bold.woff'),('lora','Lora_400Regular.ttf','lora.woff')]:
    src=Path('/usr/share/fonts/truetype/artifacts')/family/filename
    options=subset.Options()
    options.flavor='woff'
    font=subset.load_font(str(src), options)
    subsetter=subset.Subsetter(options=options)
    subsetter.populate(unicodes=list(range(0x20,0x180))+[0x218,0x219,0x21a,0x21b,0x2013,0x2014,0x2018,0x2019,0x201c,0x201d,0x201e,0x2026,0x20ac])
    subsetter.subset(font)
    subset.save_font(font,str(ROOT/out),options)
    for candidate in src.parent.glob('*'):
        if candidate.name.lower().startswith(('ofl','license')):
            shutil.copyfile(candidate,ROOT/(family+'-'+candidate.name))
print('Created 12 original SVG assets and 3 local font subsets.')
