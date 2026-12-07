# Render NYC street props with nano-banana-pro, then lift each to a textured GLB with Hunyuan3D 2.1.
# Usage: set -a; . ./.env; set +a; python3 scripts_props.py taxi halalcart ...   (outputs to assets/gen3d/)
import os,json,urllib.request,time,sys,uuid
tok=os.environ['REPLICATE_API_TOKEN']
H={"Authorization":"Bearer "+tok,"Content-Type":"application/json","User-Agent":"chanel-run/1.0"}
OUT='assets/gen3d'; os.makedirs(OUT,exist_ok=True)
def post(url,body):
    for a in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url,data=json.dumps(body).encode(),headers=H),timeout=90))
        except Exception as e: err=e; time.sleep(5)
    raise err
def wait(pid):
    while True:
        try: r=json.load(urllib.request.urlopen(urllib.request.Request(f"https://api.replicate.com/v1/predictions/{pid}",headers=H),timeout=60))
        except Exception as e: print('poll err',e,flush=True); time.sleep(8); continue
        if r['status'] in('succeeded','failed','canceled'): return r
        time.sleep(6)
def dl(url,path):
    for a in range(4):
        try: urllib.request.urlretrieve(url,path); return
        except Exception: time.sleep(5)
STYLE=("Photorealistic product render, single object centered, full object visible with nothing cropped, three-quarter front view from slightly above eye level, "
"plain flat pure white background, soft even studio lighting, no cast shadow on the background, no text overlays, no people. ")
PROPS={
 'taxi':"A modern New York City yellow taxi cab (Toyota Camry style sedan), classic NYC taxi yellow paint, black 'NYC TAXI' door lettering, roof light with medallion number, black bumpers, clean and realistic.",
 'halalcart':"A classic New York City halal food cart on wheels: stainless steel body with glass sneeze guard, yellow and red 'HALAL FOOD · CHICKEN & RICE · GYRO' sign panel, big red-and-white striped umbrella on top, propane tank on the side, menu photos, condiment bottles.",
 'newsstand':"A classic Manhattan sidewalk newsstand: green metal and glass kiosk with magazines and newspapers displayed on racks, candy and snack shelves, lottery sign, slightly open service window.",
 'scaffold':"A section of New York City sidewalk construction scaffolding (sidewalk shed): green painted plywood roof deck, steel cross-braced pipe frame, green plywood parapet with 'POST NO BILLS' stencil, concrete footing blocks, about two bays long.",
 'hotdogcart':"A classic New York City hot dog cart: small stainless steel pushcart with a blue and yellow umbrella, bun warmer, mustard and ketchup bottles, pretzels hanging.",
 'bus':"A New York City MTA public bus (Nova Bus LFS style): white body with blue and yellow stripe, 'M1' route display, black windows, realistic, viewed three-quarter front.",
}
which=sys.argv[1:] or list(PROPS)
for name in which:
    img=f'{OUT}/{name}.png'
    if not os.path.exists(img):
        r=post("https://api.replicate.com/v1/models/google/nano-banana-pro/predictions",{"input":{"prompt":STYLE+PROPS[name],"aspect_ratio":"1:1","output_format":"png","resolution":"1K"}})
        r=wait(r['id'])
        if r['status']!='succeeded': print(name,'render failed',r.get('error'),flush=True); continue
        out=r['output']; dl(out if isinstance(out,str) else out[0],img); print(name,'rendered',flush=True)
    glb=f'{OUT}/{name}.glb'
    if not os.path.exists(glb):
        boundary=uuid.uuid4().hex; data=open(img,'rb').read()
        body=(f'--{boundary}\r\nContent-Disposition: form-data; name="content"; filename="{name}.png"\r\nContent-Type: image/png\r\n\r\n').encode()+data+f'\r\n--{boundary}--\r\n'.encode()
        fr=json.load(urllib.request.urlopen(urllib.request.Request("https://api.replicate.com/v1/files",data=body,headers={"Authorization":"Bearer "+tok,"Content-Type":f"multipart/form-data; boundary={boundary}","User-Agent":"chanel-run/1.0"}),timeout=120))
        url=fr['urls']['get']
        r=post("https://api.replicate.com/v1/predictions",{"version":"895e514f953d39e8b5bfb859df9313481ad3fa3a8631e5c54c7e5c9c85a6aa9f","input":{"image":url,"steps":50,"guidance_scale":7.5,"octree_resolution":320,"max_facenum":14000,"generate_texture":True,"remove_background":True,"seed":7}})
        print(name,'hunyuan',r['id'],flush=True); r=wait(r['id'])
        if r['status']!='succeeded': print(name,'hunyuan failed',r.get('error'),flush=True); continue
        out=r['output']; u=out if isinstance(out,str) else (out.get('mesh') if isinstance(out,dict) else out[0])
        if isinstance(out,dict): print(name,'output keys',list(out.keys()),flush=True)
        dl(u,glb); print(name,'glb saved',os.path.getsize(glb)//1024,'KB',flush=True)
print('ALL DONE',flush=True)
