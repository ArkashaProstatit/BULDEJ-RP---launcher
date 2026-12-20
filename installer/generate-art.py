"""Generate NSIS artwork. Requires Pillow and DejaVu Sans (or set BULDEJ_FONT_DIR)."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from pathlib import Path
import os, math
ROOT=Path(__file__).resolve().parent
FONT=Path(os.environ.get("BULDEJ_FONT_DIR","/usr/share/fonts/truetype/dejavu"))
S=4
def font(size,bold=False):
    return ImageFont.truetype(str(FONT/("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf")),round(size*S))
def background(w,h,light=False):
    im=Image.new("RGB",(w*S,h*S)); pix=im.load()
    for y in range(h*S):
        for x in range(w*S):
            u=x/(w*S);v=y/(h*S)
            glow=max(0,1-math.hypot((u-.76)*1.35,(v-.22)*1.05))**2
            if light: c=(int(222+19*glow),int(204+27*glow),int(248+7*glow))
            else: c=(int(20+54*glow+12*v),int(12+24*glow+5*v),int(35+83*glow+18*v))
            pix[x,y]=c
    return im
def logo(im,box):
    icon=Image.open(ROOT.parent/"assets/icon.ico").convert("RGBA")
    icon.thumbnail((box*S,box*S),Image.Resampling.LANCZOS)
    return icon
def sidebar(name,caption):
    w,h=164,314;im=background(w,h).convert("RGBA");d=ImageDraw.Draw(im)
    for j in range(7):
        y=(185+j*17)*S
        d.line([(0,y),(164*S,y-65*S)],fill=(121,75,183,85),width=S)
    d.rounded_rectangle((11*S,13*S,153*S,207*S),radius=13*S,fill=(54,32,80,215),outline=(151,108,210,255),width=S)
    icon=logo(im,88);im.alpha_composite(icon,((w*S-icon.width)//2,29*S))
    d=ImageDraw.Draw(im)
    d.text((w*S/2,124*S),"BULDEJ",font=font(20,True),fill="#f6eaff",anchor="mm")
    d.text((w*S/2,150*S),"ROLE PLAY",font=font(12,True),fill="#d5a8ff",anchor="mm")
    d.line((32*S,171*S,132*S,171*S),fill="#9c69d8",width=S)
    d.text((w*S/2,187*S),"LAUNCHER",font=font(9,True),fill="#e7d6fa",anchor="mm")
    d.text((w*S/2,270*S),caption,font=font(12,True),fill="#f2e5ff",anchor="mm")
    d.text((w*S/2,291*S),"V10.11",font=font(10),fill="#c7a7ed",anchor="mm")
    im.convert("RGB").resize((w,h),Image.Resampling.LANCZOS).save(ROOT/name,format="BMP")
def header():
    w,h=150,57;im=background(w,h,True).convert("RGBA");icon=logo(im,38)
    im.alpha_composite(icon,(5*S,9*S));d=ImageDraw.Draw(im)
    d.text((49*S,21*S),"BULDEJ",font=font(15,True),fill="#2b1346",anchor="lm")
    d.text((50*S,38*S),"ROLE PLAY",font=font(9,True),fill="#583280",anchor="lm")
    im.convert("RGB").resize((w,h),Image.Resampling.LANCZOS).save(ROOT/"header.bmp",format="BMP")
sidebar("install.bmp","УСТАНОВКА")
sidebar("uninstall.bmp","УДАЛЕНИЕ")
header()
