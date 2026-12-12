#!/usr/bin/env python3
"""Draw the atlas miniatures. Run with Python 3; no fonts or external artwork."""
from math import cos, sin, pi
from pathlib import Path
from random import Random

OUT = Path(__file__).resolve().parents[1] / "assets" / "cities"
INK, DARK, LIGHT = "#54311f", "#39251e", "#fff4cb"
L, R = .34, .41  # rise of the two receding streets

# Thin washes of colour over the same warm stock, with denser pigment at the foot.
WASH = {
    "sun": "fffbe0 ffedbc f6ce8e d49459",
    "chalk": "ffffee fff4d9 ffe4ac e1ac6c",
    "ochre": "ffe9ad f8c17a e5a05e b16a3d",
    "shade": "c88e54 b77946 99532f 713a26",
    "umber": "b4734a 8e4d32 623320",
    "roof": "fff6ce f5ce8c e4a360",
    "tile": "ffb570 e87a46 c54c2f 9c3423",
    "clay": "c96740 a0432a 71291d",
    "leaf": "a8b357 687d3b 354b32",
    "deep": "66793d 354930 213832",
    "arch": "301f1b 47281d 754025",
}
ENAMEL = {
    "aqua": "e1f3cf 8ad0b6 4c9c97 20656b 153f49 43827c",
    "saffron": "fffed2 ffe97a fbbd32 dd7910 97380e ee9723",
    "ivory": "fffdee fff4ce f7d294 ce9053 915230 c48955",
    "copper": "ffce98 f4965b ce5830 993820 742516 af4521",
}


def n(x):
    return f"{x:.2f}".rstrip("0").rstrip(".") if abs(x) >= .005 else "0"


def xy(x, y):
    return f"{n(x)} {n(y)}"


def paint(c):
    return f"url(#{c})" if c in WASH or c in ENAMEL else c


def gradient(k, colors, radial=False):
    tag = "radialGradient" if radial else "linearGradient"
    attr = 'cx="30%" cy="24%" r="80%"' if radial else 'x2="22%" y2="100%"'
    stops = colors.split()
    body = "".join(f'<stop offset="{n(i/(len(stops)-1))}" stop-color="#{c}"/>'
                   for i, c in enumerate(stops))
    return f'<{tag} id="{k}" {attr}>{body}</{tag}>'


def group(x=0, y=0, scale=1, sy=None, tilt=0):
    t = f"translate({xy(x,y)})"
    if tilt:
        t += f" matrix(1 {n(tilt)} 0 1 0 0)"
    if scale != 1 or sy is not None:
        t += f" scale({n(scale) if sy is None else xy(scale,sy)})"
    draw.append(f'<g transform="{t}">')


def end():
    draw.append("</g>")


def path(d, fill="none", stroke=INK, width=1, alpha=1):
    attr = f' fill="{paint(fill)}"' if fill != "none" else ""
    if stroke != INK:
        attr += f' stroke="{stroke}"'
    if width != 1 and stroke != "none":
        attr += f' stroke-width="{n(width)}"'
    if alpha != 1:
        attr += f' opacity="{n(alpha)}"'
    draw.append(f'<path d="{d}"{attr}/>')


def wash(d, fill, alpha=1):
    path(d, fill, "none", alpha=alpha)


def line(d, c=INK, w=.6, a=1):
    path(d, "none", c, w, a)


def polygon(points, color, stroke=INK, w=1):
    path("M" + " ".join(xy(*p) for p in points) + "Z", color, stroke, w)


def stamp(key, x, y, sx=1, sy=None):
    t = f"translate({xy(x,y)})"
    if sx != 1 or sy is not None:
        t += f" scale({n(sx) if sy is None else xy(sx,sy)})"
    draw.append(f'<use xlink:href="#{key}" transform="{t}"/>')


def motif(key):
    motifs[key] = f'<g id="{key}">' + "".join(draw) + "</g>"
    draw.clear()


def details():
    # Windows are centred at the crown of the arch, size 3 x 5.
    wash("M-1.6 5V2Q-1.6.7 0 0Q1.5.6 1.5 2V5Z", DARK)
    line("M1.6 1.7V5.2H-1.7", "#ffdfa6", .58)
    wash("M.2 4.7V2L1 1.5V4.7", "#bb6d37", .7)
    motif("light")
    wash("M-1 0H1V5H-1Z", DARK)
    line("M1.2.1V5.2H-.9", "#ffe4ab", .52)
    motif("slit")
    path("M-5 14V5Q-5 2 0 0Q5 2 5 5V14", "arch", INK, .65)
    wash("M-5 5Q-5 2 0 0Q5 2 5 5V14H3.6V6Q3.5 3 0 1.8Q-4 3-5 6", "#291d1b")
    line("M-5.8 13.7V5Q-5.8 1.5 0-.8Q5.8 1.5 5.8 5V13.8", LIGHT, .65)
    line("M4.6 5.3V13.7H-4.8M-6.2 5H-4M4 5H6.1", "#ce894c", .66)
    motif("vault")
    path("M-8 20V8Q-8 2.8 0 0Q8 2.8 8 8V20", "ochre", INK, .7)
    line("M-7 8Q-7 3.2 0 1Q7 3.2 7 8M-7 9V19", LIGHT, .8)
    line("M-8 8H-5M-7 5L-5 6M-5 2.4L-3.5 4M0 .3V3M5 2.4L3.5 4M7 5L5 6M8 8H5", INK, .65)
    stamp("vault", 0, 3.2, 1.18, 1.2)
    wash("M-5.6 20V10L-3 11V19ZM5.6 20V10L4 11V19Z", "#a3532b")
    line("M-4.9 12L-3 12.6M-4.9 16L-3 16.4", DARK, .73)
    motif("gate")
    # A projecting fabric shop awning, with a folded scalloped edge.
    wash("M-6 2H6V7L-6 4Z", DARK, .5)
    path("M-6 0H6L5 3.8Q4 6 2 4Q.5 6-1 4Q-2.5 6-4 4Q-6 6-7 3.8Z", "tile", INK, .65)
    wash("M-3.2.2H-.1L-1 4Q-2.5 5.4-4 4ZM3 .2H5.8L4.9 4Q3.6 5.6 2 4Z", LIGHT)
    motif("awning")
    line("M0 1V-10", DARK, 1)
    path("M0-8Q3-6 0-5Q-3-6 0-8M0-5Q4-2 0 0Q-4-2 0-5", "saffron", INK, .75)
    motif("spire")
    for shade in (True,False):
        path("M0 .3V-3.5H3.5V.3", "shade" if shade else "sun", INK, .75)
        path("M0-3.5l1.5-1.1h3.5L3.5-3.5Z", LIGHT, INK, .58)
        path("M3.5-3.5L5-4.6V-1.3L3.5 0Z", "ochre" if shade else "umber", INK, .6)
        motif("merlonS" if shade else "merlon")
    line("M0 5L3 0M1 6L4.5 .2M2 7L6 .4M3.5 7.5L6 3.5M5 8L6.5 5.5", "#5a2918", .46, .74)
    motif("hatch")
    palms()


def contact(x, y, a, b):
    # Narrow pools of ink and broken dry-brush strokes touching the footings.
    p, q = -L*a, -R*b
    group(x, y)
    wash(f"M{xy(-a-1,p)}l3-3L{xy(b,q-3)}l10 3 4 2-6 .1 4 1.3L6 4 0 3Z", "#713f24", .23)
    wash(f"M{xy(-a,p-1)}L{xy(b,q-1)}l5 2L1 2.2Z", "#542916", .47)
    line(f"M{xy(b+4,q+4)}l-6 2.3m-1 .4-2 .8M-3 1l4 1.5 6-1.9", "#834824", .8, .67)
    end()


def masonry(w, h, light):
    # Short, disconnected marks: the stone courses fade in and out of the wash.
    marks, flecks = "", ""
    for _ in range(round(w*h/74)):
        u = rng.uniform(.7, w-4)
        v = 2.5 + rng.randrange(max(1, int((h-3)/3.2))) * 3.2
        marks += f"M{xy(u,v)}h{n(rng.uniform(1,3.4))}"
        if rng.random() < .34:
            marks += "v-1.4"
        else:
            flecks += f"M{xy(u,v+.6)}h1.8"
    if marks:
        line(marks, "#a85c2c" if light else DARK, .65, .49)
    if flecks:
        line(flecks, "#fff5c8", .55, .68 if light else .34)


def facade(w, h, bright, style, color, trim):
    """Local coordinates run from the outer corner toward the near corner."""
    W, H = n(w), n(h)
    path(f"M0 0H{W}V{H}H0Z", color)
    wash(f"M0 {H}v-2l{xy(w*.26,.6)} 1-2 {xy(w*.38,1.9)}L{W} {n(h*.73)}V{H}", INK, .14)
    masonry(w, h, bright)
    if trim:
        wash(f"M0 .8H{W}V3L0 2Z", "#753b20", .42)
        line(f"M.5 .85H{n(w-.45)}", LIGHT if bright else "#f0ac66", 1.15)
    if bright:
        line(f"M{n(w-.7)} 1V{n(h-1)}", LIGHT, .91)
    elif h>16:
        stamp("hatch", w-7,h-8)
        if w>18:
            stamp("hatch",1,2.4,.74)
    if style == "gate":
        stamp("gate", w*.49, h-min(h-3, w*.84), min(1.3, w/21), min(h-3, w*.84)/20)
    elif style == "arcade":
        count = max(1, round(w/12))
        for i in range(count):
            stamp("vault", (i+.5)*w/count, h*.23, w/count/13, h*.77/14)
        line(f"M0 {n(h*.14)}H{W}", INK, .7, .74)
    elif style in ("slit", "light"):
        count = max(1, int(w/(9 if style == "light" else 10)))
        for i in range(count):
            stamp(style, (i+.5)*w/count, h*.28, 1 if style == "light" else .85)
    elif style in ("house", "shop"):
        count = max(1, int(w/7.5))
        for i in range(count):
            stamp("light", (i+.5)*w/count, 3.8, .85, min(1.15, h/15))
        if h >= 19:
            stamp("vault", w*.5, h-9.8, .6, .7)
            if style == "shop":
                stamp("awning", w*.5, h-11.2, min(1, w/15))
            if w > 24:
                for u in (w*.14, w*.86):
                    stamp("slit", u, h-8, .9)


def battlements(w, right):
    count = max(2, round(w/6))
    d = w/count
    for i in range(count):
        stamp("merlonS" if right else "merlon",i*d,0,d/6,1)


def chemin(a,b):
    # The wall walk turns a corner; houses show through behind the rampart.
    d = 5
    polygon([(0,0),(-a,-a*L),(d-a,-a*L-d*R),(0,-d*(L+R)),
             (b-d,-b*R-d*L),(b,-b*R)],"roof")
    line(f"M{xy(-a+2,-a*L-.8)}L0-1.4 {xy(b-2,-b*R-.7)}",LIGHT,1.4)


def terrace(a,b,fort):
    if fort:
        for side, w, rise in ((1,a,L), (-1,b,R)):
            group(b-a, -a*L-b*R, side, 1, rise*side)
            battlements(w, side > 0)
            end()
    polygon([(0,0),(-a,-a*L),(b-a,-a*L-b*R),(b,-b*R)], "roof")
    path(f"M0-1.9l{xy(3-a,(3-a)*L)} {xy(b-3,(3-b)*R)} {xy(a-3,(a-3)*L)}Z",
         "#ffc56b", "#9d5a2e", .62, .55)
    wash(f"M{xy(3-a,(3-a)*L-2)}l{xy(b-3,(3-b)*R)} {xy(a-3,(a-3)*L)}"
         f"l-4 1.5 {xy(8-a,(8-a)*L)}Z", "#aa622a", .53)
    line(f"M{xy(2-a,(2-a)*L-.2)}L0-.4 {xy(b-1,(1-b)*R-.4)}", LIGHT, 1.35)
    if min(a,b)>13:
        mid = -(a*L+b*R)/2
        line(f"M{xy((b-a)/2-5,mid)}l5 1.6m-2.1-1.8 5 1.7m-1-1.8 1.7.5",LIGHT,.8,.55)


def pitched(a, b, rise):
    # Long ridge runs along the sunlit street.
    u, v = b/2, -R*b/2-rise
    polygon([(0, 0), (u, v), (b, -R*b)], "ochre")
    wash(f"M0 0L{xy(u,v)} {xy(b,-R*b)}l-1 2L{xy(u,v+3)}Z", INK, .6)
    if rise > 6:
        stamp("slit", u, v+rise*.42, 1.3, .7)
    polygon([(-a+b, -a*L-b*R), (b+1, -b*R), (u, v), (u-a, v-a*L)], "clay")
    polygon([(-a-1, -a*L), (0, .35), (u, v), (u-a, v-a*L)], "tile")
    strokes = ""
    for i in range(1, int(a/2.5)):
        x = -2.5*i
        strokes += f"M{xy(x,x*L)}l{xy(u,v)}"
    line(strokes, "#832917", .55, .74)
    line("".join(f"M{xy(u*t,v*t)}l{xy(-a,-a*L)}" for t in (.26,.5,.75,1)), "#ffcf83", .72, .79)
    line(f"M{xy(u-a,v-a*L-.7)}l{xy(a,a*L)}", "#8d3821", 1.3)


def block(x, y, a, b, h, left="house", right="light", roof="flat", color="sun", shadow=True):
    if shadow:
        contact(x, y, a, b)
    group(x, y-h)
    for side, w, style in ((1, a, left), (-1, b, right)):
        rise = L if side == 1 else R
        group(-side*w, -w*rise, side, 1, rise*side)
        facade(w, h, side == 1, style, color if side == 1 else
               ("umber" if color == "ochre" else "shade"), roof != "bare")
        end()
    if isinstance(roof, (int, float)):
        pitched(a, b, roof)
    elif roof == "bare":
        polygon([(0,0),(-a,-a*L),(b-a,-a*L-b*R),(b,-b*R)], "roof")
    else:
        if roof == "wall":
            chemin(a,b)
        else:
            terrace(a,b,roof=="fort")
        if roof in ("fort","wall"):
            for side, w, rise in ((1,a,L), (-1,b,R)):
                group(-side*w, -w*rise, side, 1, rise*side)
                battlements(w, side < 0)
                end()
    end()


def cupola(x, y, r, color="aqua", height=1, crown=True, ribs=7):
    """Hand-shaped shell over a slightly flattened ellipse. Nominal radius 24."""
    group(x, y, r/24, height*r/24)
    path("M-24 0C-24-14-14-21 0-25C13-21 24-14 24 0C17 8-16 8-24 0Z", color, INK, 1.35)
    wash("M-19-3Q-17-15-5-21Q-13-14-13-5L-16-2Z", "#fffad1", .35)
    wash("M1-24Q22-12 15 3L22 1Q24-13 1-24", "#592b19", .17)
    for i in range(ribs):
        t = -cos((i+1)*pi/(ribs+1))
        d = f"M0-24.7Q{xy(t*26,-16)} {xy(t*23,5.3-5*t*t)}"
        line(d, DARK, .68, .47)
        line(f"M-.1-24Q{xy(t*26-.9,-16)} {xy(t*23-.9,4.8-5*t*t)}", LIGHT, .52, .66)
    line("M-23-.6C-16 6.2 16 6.2 23-.6", "#ffe7a7", .78)
    if crown:
        stamp("spire", 0, -24, min(1.6, 24/r))
    end()


def drum(x, y, r, h, color="aqua", frieze=False):
    # Drum bottom at y, top at y-h.
    group(x, y-h)
    pts = [(-r,0),(-.74*r,.19*r),(-.29*r,.29*r),(.35*r,.29*r),(.8*r,.17*r),(r,0)]
    for i, ((x0,y0),(x1,y1)) in enumerate(zip(pts,pts[1:])):
        w = x1-x0
        group(x0, y0, tilt=(y1-y0)/w)
        c = ("#4e8e91","#73aca2","#397980","#255261","#183d48")[i] if frieze else (
            "sun","chalk","ochre","shade","umber")[i]
        path(f"M0 0H{n(w)}V{n(h)}H0Z", c, INK, .77)
        line(f"M0 1H{n(w)}M0 {n(h-1)}H{n(w)}", "#ffcd6d" if frieze else LIGHT, .96)
        count = max(1, round(w/5))
        for j in range(count):
            stamp("light", (j+.5)*w/count, h*.23, min(1, w/count/4.7), h*.12)
            if frieze:
                u=(j+.5)*w/count
                wash(f"M{xy(u,1.3)}l1 1.5-1 1.6-1-1.6Z","#ffda81")
                line(f"M{xy(u-1,h-2.4)}l1-1.2 1 1.2",LIGHT,.65)
        end()
    end()
    cupola(x, y-h, r, color, 1.03 if frieze else .92, True, 9 if frieze else 5)


def minaret(x, y, s=1, cap="ivory"):
    group(x, y, s)
    block(0,0,12,10,49,"slit","slit","bare",shadow=False)
    line("M-9-9V-44M-3-7V-42", "#aa6b3b", .88)
    line("M-8-9V-43M-2-7V-41", LIGHT, .85)
    path("M-11-46L0-42L9-46L12-54L-14-54Z", "shade")
    line("M-11-48L0-44L10-48M-12-51L0-47L11-51", "#ffe6a1", 1.35)
    block(0,-49,14,12,6,"","","bare",shadow=False)
    line("M-12-56V-53M-9-55V-52M-6-54V-51M-3-53V-50M3-53V-51M6-54V-52M9-56V-53", DARK, 1.3)
    block(-.5,-56,8,7.5,23,"light","slit","bare","chalk",False)
    line("M-7-61L-.5-59L6-61M-7-75L-.5-73L6-75", "#ba6732", 1.2)
    line("M-7-63L-.5-61L6-63", "#326562", 1.35)
    path("M-8-76L0-73L7-76L9-81H-10Z", "umber")
    block(-.5,-78,10,9,4,"","","bare",shadow=False)
    block(-.6,-83,6.6,6,12,"light","light","bare","chalk",False)
    cupola(-1,-97,7.7,cap,1.19,True,3)
    end()


def palms():
    path("M-1.7 0Q1-12-3-30L-.8-31Q3-14 1.7 0Z", "ochre", INK, .85)
    line("M-1-3L1-4M-1-7L1-8M-.7-11L1-12M-1-15L1-16M-1-20L.5-21M-2-24L0-25", INK, .92)
    # Individually drawn, notched date fronds.
    group(-2,-30)
    path("M0 0Q-1-11 9-14L6-10L4-10L5-9L2-5L2-3Z", "leaf", "#343822", .84)
    path("M0 0Q-11-8-16-3L-12-3L-10-2L-10-3L-6-1L-5-2Z", "deep", "#343822", .86)
    path("M0 0Q4-9 13-7L18-3L13-4L11-3L10-5L10-3L6-3Z", "leaf", "#343822", .86)
    path("M0 0Q-3-11-14-10L-10-8L-10-6L-8-7L-6-4L-5-5L-4-2Z", "leaf", "#343822", .85)
    path("M0 0Q12-4 17 9L12 5L10 5L10 3L9 4L6 2L5 3Z", "deep", "#343822", .85)
    path("M0 0Q-11-5-18 10L-13 6L-11 6L-11 4L-10 5L-7 3L-6 4Z", "leaf", "#343822", .9)
    path("M0 0Q8-1 9 13L6 10L6 7L5 8L3 5L2 6Z", "leaf", "#343822", .95)
    path("M1 0Q-7-2-8 12L-5 8L-4 9L-4 6L-3 7Z", "deep", "#343822", .88)
    line("M-14 5Q-8-.7-1 .3M1 0Q7-6 13-6M2 0Q7-.6 12 3M0-1L-9-8M0 0Q6 2 7 8", "#f7de79", .78, .87)
    end()
    motif("palm")


def palm(x,y,s=1):
    contact(x,y,2,2)
    stamp("palm",x,y,s,abs(s))


def cypress(x,y,h):
    contact(x,y,2,2)
    group(x,y,h/40)
    path("M0 0L-1-5Q-6-6-5-13L-6-12L-4-23L-5-22L-2-31L-3-30L0-40L3-29L2-30L5-20L4-21L6-11L5-12Q6-6 1-5L1 0Z","deep")
    wash("M-3-8L-5-10L-3-14L-5-13L-3-21L-4-20L-1-28L-2-27L0-37L-1-25L1-27L-2-18L1-21Z", "leaf")
    line("M-3.6-15L-2-19M-3-22L-1-27M-2-12L0-17M-3-10L-3-11", "#eecc72", .78)
    end()


def save(name, view):
    art = "".join(draw)
    defs = ""
    for key, content in reversed(list(motifs.items())):
        if f'#{key}"' in defs+art:
            defs = content + defs
    gradients = "".join(gradient(k,v,k in ENAMEL) for k,v in {**WASH,**ENAMEL}.items()
                        if f"url(#{k})" in defs+art)
    x,y,w,h = view
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
           f'width="{w}" height="{h}" viewBox="{x} {y} {w} {h}" fill="none" stroke="{INK}" '
           'stroke-linecap="round" stroke-linejoin="round">\n'
           f'<defs>{gradients}{defs}</defs>\n' + art + "\n</svg>\n")
    (OUT / f"{name}.svg").write_text(svg,encoding="utf-8")
    draw.clear()


def main():
    OUT.mkdir(exist_ok=True, parents=True)
    details()
    for plate in (fustat, jerusalem, alexandria, antioch, port, town):
        rng.seed(plate.__name__)
        plate()


draw, motifs, rng = [], {}, Random()


def pharos(x,y):
    # Three tapering storeys: square ashlar, an octagon and an open fire chamber.
    group(x,y)
    block(0,0,29,25,11,"slit","slit","bare","ochre")
    path("M-25-20L-19-74L0-67L0-12Z","chalk",INK,1.3)
    path("M0-12V-67L16-74L21-21Z","shade",INK,1.35)
    wash("M-25-20L-19-74L-15-71L-18-28L-1-15L-1-12Z","#ba713c",.36)
    line("M-21-26L-17-69M-2-18L-2-64",LIGHT,1.35)
    line("M-18-23L-14-67M-5-21V-64M4-19V-65M16-23L13-67","#814225",.75)
    for i in range(3):
        stamp("light",-10,-62+i*13,1.15,1.45)
        stamp("slit",9,-63+i*13,1.4,1.35)
        line(f"M-16 {n(-57+i*13)}l4 1.4m13 3l6-2.5",INK,.75,.49)
    stamp("vault",-11,-31,1,1)
    path("M-19-68L0-62L17-69L20-75L-22-77Z","umber")
    line("M-20-71L0-65L18-72","#fdca81",1.3)
    block(0,-68,22,19,6,"","","bare","sun",False)
    line("M-19-78L0-71L17-78",INK,1.6)
    path("M-15-82L-13-112L-7-116H4L11-112L13-83L6-78H-7Z","sun")
    path("M6-78L4-109L11-112L13-83Z","umber")
    path("M-7-78V-109H4L6-78Z","ochre")
    for u,v in ((-10,-106),(-1,-103),(8,-106)):
        stamp("light",u,v,1.05,2.4)
        stamp("slit",u,v+15,.95,1.02)
    path("M-14-107L-8-104H5L12-108L15-114L-17-114Z","shade")
    path("M-17-114L-9-110H6L15-114V-118L-17-119Z","sun")
    path("M-17-119L-9-123H7L15-118L6-114H-9Z","roof")
    path("M-10-118V-134H8V-118L4-116H-6Z","arch")
    wash("M-6-119Q-9-123-4-128L-4-124Q-1-127-2-132Q4-127 2-124L5-126Q6-121 2-119Z","#ff9c21")
    wash("M-4-119Q-5-123-2-123L-2-121L0-126Q4-118-1-119Z","#fff7b2")
    line("M-10-119V-132M-6-117V-132M4-117V-132M8-119V-132","#f7cf8e",2.05)
    path("M-14-134L-7-131H5L12-134V-136H-14Z","ochre")
    cupola(-1,-136,12,"aqua",.69,True,4)
    end()


def felucca(x,y,s):
    group(x,y,s)
    wash("M-28 1L12 3L29-1L22 4L12 7L-12 6Z","#62311c",.35)
    path("M-28-10Q-9-2 17-8L28-15L17-1Q-8 5-23-1Z","umber",DARK,1.35)
    line("M-26-8Q-4 0 19-7L24-11","#ffc978",1.9)
    line("M-5-6V-43M-22-12L18-50",DARK,1.7)
    line("M-23-8L-5-40L23-11M-17-14L18-10",INK,.8)
    path("M-19-14L16-48Q9-26 20-12Q2-18-19-14Z","chalk",INK,1.02)
    wash("M-17-15Q3-23 15-46Q8-22 17-14Q4-18-17-15Z","#e0a252",.49)
    line("M-10-15Q4-22 14-44M2-15Q10-24 13-38","#b36c39",.7)
    path("M-23-11L-8-31L-8-23Z","tile",INK,.85)
    end()


def fustat():
    palm(97,103,-1.03)
    block(92,112,30,22,24,"house","light",7,"ochre")
    block(167,105,24,28,30,"house","light")
    block(171,67,13,10,6,"","","bare","chalk",False)
    stamp("awning",164,60,.93)
    minaret(189,111,.83,"copper")
    block(208,122,22,18,22,"house","light",6)
    minaret(63,122,1.06,"aqua")
    # Mosque and vaulted flanking wing
    block(136,126,37,35,29,"arcade","arcade","flat","chalk")
    line("M100 88L136 100L170 86","#306864",1.82)
    line("M100 89L136 101L170 87","#ffdb74",.65)
    drum(135,85,25,14)
    block(92,131,24,21,24,"arcade","slit")
    drum(90,99,13,8,"ivory")
    block(171,132,22,23,24,"arcade","light","flat","ochre")
    cupola(172,100,14,"ivory",.86,False,4)
    block(45,133,22,21,24,"shop","light","flat","chalk")
    palm(27,145,1.18)
    palm(220,137,-1.25)
    block(211,145,23,19,15,"arcade","light")
    # Market street breaks away from the courtyard at the near side.
    block(78,154,29,17,23,"shop","light",7)
    block(96,160,20,19,16,"arcade","light","flat","ochre")
    palm(42,156,-.79)
    block(169,162,34,33,23,"gate","slit","wall")
    block(195,155,14,16,26,"slit","slit","fort","ochre")
    block(130,156,13,12,26,"slit","slit","fort","chalk")
    palm(111,166,.98)
    save("fustat",(0,-3,250,180))


def jerusalem():
    cypress(65,84,54)
    cypress(56,85,42)
    minaret(159,101,.79)
    block(84,101,33,27,24,"light","light",6)
    block(179,111,30,19,26,"house","light","flat","chalk")
    cupola(176,76,13,"ivory",.82,False,3)
    block(112,132,48,48,35,"arcade","arcade","flat","chalk")
    drum(111,79,31,18,"saffron",True)
    block(42,112,21,25,23,"house","light","flat","ochre")
    cupola(43,81,12,"aqua",.83,False,4)
    block(69,127,23,21,23,"light","light",6)
    block(151,133,23,24,21,"house","light")
    cypress(190,122,42)
    cypress(200,121,31)
    block(101,152,70,89,20,"slit","slit","wall")
    block(31,130,17,20,28,"slit","slit","fort","chalk")
    block(82,153,29,13,27,"gate","slit","fort","ochre")
    block(109,158,20,19,31,"light","slit","fort","chalk")
    block(154,141,16,15,25,"slit","slit","fort")
    block(191,127,17,16,27,"slit","slit","fort","ochre")
    save("jerusalem",(8,6,216,161))


def alexandria():
    palm(113,115,-1.05)
    block(139,121,31,24,34,"light","light",9,"chalk")
    block(173,125,24,24,31,"house","light")
    cupola(173,85,16,"aqua",.9,True,4)
    block(107,139,23,22,24,"house","light",8)
    block(153,154,42,24,27,"arcade","light",9,"chalk")
    palm(198,140,-1.18)
    block(186,154,19,22,20,"slit","light","fort")
    block(69,156,30,30,19,"slit","slit","fort","ochre")
    pharos(65,161)
    palm(32,158,1.15)
    block(109,166,21,25,14,"arcade","arcade","flat","chalk")
    felucca(169,175,.93)
    save("alexandria",(6,0,220,186))


def antioch():
    # Hill citadel, steep run of roofs descending from the keep.
    cypress(139,87,56)
    cypress(148,90,42)
    block(101,108,43,35,55,"slit","slit","fort","ochre")
    block(89,48,21,19,29,"light","light","fort","chalk",False)
    block(117,58,14,15,26,"slit","slit","fort","sun",False)
    block(59,99,19,24,34,"slit","slit","fort")
    block(153,114,31,26,29,"light","slit","fort")
    block(175,106,17,18,39,"slit","slit","fort","chalk")
    block(94,117,27,23,28,"house","light",9,"chalk")
    block(124,121,24,24,38,"light","slit","flat","sun")
    drum(124,74,14,9,"copper")
    block(138,136,35,23,27,"arcade","light",9,"chalk")
    block(167,132,22,21,22,"house","light",8)
    cypress(36,121,53)
    cypress(26,125,39)
    block(61,131,20,27,24,"house","light",8)
    block(87,140,21,23,21,"shop","light",7,"ochre")
    block(116,155,27,41,21,"gate","slit","wall")
    block(157,146,16,17,31,"slit","slit","fort","ochre")
    cypress(183,139,42)
    cypress(191,133,32)
    save("antioch",(15,-5,194,168))


def port():
    cypress(112,93,51)
    block(125,99,24,25,28,"house","light",9)
    block(85,101,27,24,33,"house","light","flat","chalk")
    drum(83,58,15,9,"aqua")
    block(48,108,21,20,24,"house","light","flat","ochre")
    block(146,115,18,19,57,"light","slit","fort","chalk")
    stamp("vault",137,89,.9,1.33)
    block(96,130,46,26,24,"arcade","light",8,"sun")
    block(121,132,17,17,21,"slit","slit","fort","ochre")
    palm(36,122,1.12)
    felucca(157,141,1.32)
    save("port",(8,18,195,136))


def town():
    palm(112,82,-1.03)
    minaret(56,96,.77,"aqua")
    block(91,103,30,27,26,"arcade","light","flat","chalk")
    drum(90,66,17,10,"ivory")
    block(128,107,22,22,25,"house","light",7)
    block(61,117,25,17,24,"shop","light",6,"ochre")
    palm(32,115,1.18)
    block(95,134,30,41,20,"gate","slit","wall")
    block(137,120,17,15,25,"slit","slit","fort","chalk")
    palm(57,133,-.78)
    save("town",(6,5,163,140))


if __name__ == "__main__":
    main()
