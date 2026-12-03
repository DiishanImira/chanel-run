import os,json,urllib.request,time,sys
import urllib.request as _u; _o=_u.build_opener(); _o.addheaders=[("User-Agent","chanel-run/1.0")]; _u.install_opener(_o)
tok=os.environ['REPLICATE_API_TOKEN']
FACE="https://api.replicate.com/v1/files/ODE4NzI0MzktYmExMi00ZjVkLTlkYmYtZjBjNDgwMWU1YjBj.jpg"
BODY="https://api.replicate.com/v1/files/NGIxZDhiNDgtNzBlMS00MzQxLWEzOTAtMTc0NjVkOGVjNjUz.jpg"
FACE2="https://api.replicate.com/v1/files/OWMxZjJkZTUtNjNhMy00ZTg0LThiZWUtODE2MzQ1MmVlOTRl.jpg"
STREET="https://api.replicate.com/v1/files/MTA0YzA5MGQtZmRkMy00NmU3LTkyYjctMmJiYWRkNzEyZTVj.jpg"
BASE=("Create a full-body character design of the woman in the reference photos, keeping her exact facial likeness: same face shape, eyes, "
"eyebrows, nose, smile, warm brown skin, and her voluminous shoulder-length dark tight curls. Style: premium stylized 3D animated-film character "
"(Pixar / Disney Animation look), appealing and clean, slightly idealized proportions but clearly her, not photoreal. Pose: standing straight facing the camera, "
"neutral A-pose with arms slightly away from the body, feet shoulder-width apart, full body visible head to toe including shoes, nothing cropped. "
"Expression: confident knowing half-smile. Plain flat white background, soft even studio lighting, no cast shadow on the background, no text, single character only. ")
A=BASE+("Outfit: long black wool overcoat worn open over a strapless black mini dress with a green and gold leaf print, thin gold chain necklace, "
"black pointed-toe stiletto heels with red soles, small black quilted crossbody bag on a gold chain.")
B=BASE+("Outfit: her street look from the last reference photo: fitted black sleeveless top, chunky cobalt-blue knit scarf looped around her neck, dark slim jeans, "
"black crossbody bag on a gold chain, red nail polish, and black ankle boots with red soles. No hat, so her curls show.")
def run(name,prompt,imgs):
    req=urllib.request.Request("https://api.replicate.com/v1/models/google/nano-banana-pro/predictions",
        data=json.dumps({"input":{"prompt":prompt,"image_input":imgs,"aspect_ratio":"3:4","output_format":"png","resolution":"2K"}}).encode(),
        headers={"Authorization":"Bearer "+tok,"Content-Type":"application/json","User-Agent":"chanel-run/1.0"})
    r=json.load(urllib.request.urlopen(req,timeout=60));pid=r['id']
    while r['status'] not in('succeeded','failed','canceled'):
        time.sleep(4);r=json.load(urllib.request.urlopen(urllib.request.Request(f"https://api.replicate.com/v1/predictions/{pid}",headers={"Authorization":"Bearer "+tok,"User-Agent":"chanel-run/1.0"})))
    if r['status']!='succeeded':print(name,r['status'],r.get('error'));return
    out=r['output'];url=out if isinstance(out,str) else out[0]
    urllib.request.urlretrieve(url,f'assets/gen/{name}.png');print(name,'saved')
which=sys.argv[1]
if which=='A':run('chanel_A_evening_v1',A,[FACE,FACE2,BODY])
if which=='B':run('chanel_B_street_v1',B,[FACE,FACE2,BODY,STREET])

FRONT_B="https://api.replicate.com/v1/files/NzE2MWNjZTktNGVkNy00M2Y0LWI3OTQtMTRmNzU4ZDRkNjli.png"
VIEW=("Same character, same style, same outfit, same lighting and plain white background as the reference image. Keep the exact A-pose and proportions, "
"identical scale and framing so the figure is the same height in frame. Show the character from the {v}. Full body head to toe, nothing cropped, single character, no text.")
if which=='L':run('chanel_B_left_v1',VIEW.format(v="exact left side profile (we see her left side, she faces to the left edge of the image)"),[FRONT_B])
if which=='R':run('chanel_B_right_v1',VIEW.format(v="exact right side profile (we see her right side, she faces to the right edge of the image)"),[FRONT_B])
if which=='K':run('chanel_B_back_v1',VIEW.format(v="directly behind, her back fully to the camera, back of her curly hair and scarf visible, bag strap across her back"),[FRONT_B])
TPOSE=("Same character, same stylized 3D animated-film style, same outfit (black sleeveless top, cobalt blue knit scarf, dark slim jeans, black crossbody bag, black ankle boots with red soles), same face and voluminous dark curls, same plain white background and even lighting as the reference. "
"Now in a strict T-POSE for 3D rigging: standing perfectly upright facing the camera, both arms raised straight out horizontally to the sides at exact shoulder height forming a T, palms facing down, fingers together and straight, "
"legs straight and spread shoulder-width apart with a clear gap between the thighs, feet flat and pointing forward. Full body head to toe, nothing cropped, centered, single character, no text.")
if which=='T':run('chanel_B_tpose_v1',TPOSE,[FRONT_B])
