import os,json,sys,time,urllib.request as u,concurrent.futures as cf
o=u.build_opener();o.addheaders=[("User-Agent","chanel-run/1.0")];u.install_opener(o)
tok=os.environ['REPLICATE_API_TOKEN']
STYLE=" Stylized 3D animated-film look (Pixar-like), clean shapes, saturated but tasteful colors, flat even daylight, perfectly straight-on orthographic elevation view with no perspective distortion, no people, no cars, fills the entire frame edge to edge."
JOBS={
 # ground floor storefronts (wide)
 "store_jewelry":("Ground-floor luxury jewelry boutique storefront on Fifth Avenue New York: pale limestone facade, robin's-egg blue awning, big display windows with sparkling diamond necklaces on dark velvet, brass door frames, sign reading 'TIFFANY & CO.'"+STYLE,"21:9"),
 "store_department":("Ground-floor grand department store facade on Fifth Avenue: ornate stone, a row of tall display windows with mannequins in evening gowns and holiday decorations, brass revolving doors, sign reading 'SAKS FIFTH AVENUE'"+STYLE,"21:9"),
 "store_fashion":("Ground-floor designer fashion flagship storefront: sleek black polished stone facade, floor-to-ceiling glass with minimalist mannequins in black and red, a single elegant sign reading 'PRADA'"+STYLE,"21:9"),
 "store_glass":("Ground-floor modern glass storefront, tall clear glass panels with thin steel frames, warm interior with wooden tables displaying phones and laptops, glowing white logo of an apple with a bite out of it"+STYLE,"21:9"),
 "store_shoes":("Ground-floor luxury shoe boutique storefront: cream stone facade, red awning, display windows full of black stiletto heels with bright red soles on glowing pedestals, sign reading 'LOUBOUTIN'"+STYLE,"21:9"),
 "store_pizza":("Ground-floor New York pizza shop storefront squeezed between stone buildings: red and green awning, neon sign reading 'JOE'S PIZZA', window with pizzas on display, a coffee shop next door with sign 'ESPRESSO BAR' and a chalkboard"+STYLE,"21:9"),
 "store_zara":("Ground-floor fast-fashion store on Fifth Avenue: wide white storefront, huge glass windows with colorful mannequins, large black sign reading 'ZARA', stone pilasters between windows"+STYLE,"21:9"),
 "store_cathedral":("Base of a gothic cathedral on Fifth Avenue like St. Patrick's: white marble, pointed arch bronze doors, carved stone tracery, wide stone steps"+STYLE,"21:9"),
 # upper facades (tile vertically & horizontally)
 "upper_limestone":("Seamless tileable texture of a prewar New York limestone building facade: rows of tall rectangular windows with dark glass and stone sills, subtle cornice lines, warm beige stone"+STYLE,"1:1"),
 "upper_glass":("Seamless tileable texture of a modern midtown Manhattan glass curtain-wall skyscraper facade: blue-grey reflective glass panels in a regular steel grid"+STYLE,"1:1"),
 "upper_brick":("Seamless tileable texture of a classic New York brown brick building facade with rows of windows and black iron fire escapes"+STYLE,"1:1"),
 "upper_deco":("Seamless tileable texture of a 1930s art deco Manhattan skyscraper facade: vertical limestone piers, dark window strips, bronze spandrel details"+STYLE,"1:1"),
 # ground
 "ground_sidewalk":("Seamless tileable texture of a New York City concrete sidewalk, large square pavement slabs with thin expansion-joint lines, light grey with subtle wear, top-down view"+STYLE,"1:1"),
 "ground_asphalt":("Seamless tileable texture of dark grey city asphalt road surface with subtle wear, top-down view, no markings"+STYLE,"1:1"),
 # skyline
 "sky_midtown":("Wide backdrop of the midtown Manhattan skyline looking north up Fifth Avenue on a clear bright day, Empire State style spires, Rockefeller Center slab, St. Patrick's twin spires, pale blue sky with a few soft clouds, buildings fade into the distance, horizon at the bottom edge"+STYLE,"16:9"),
}
def run(name):
    prompt,ar=JOBS[name]
    for attempt in range(3):
        try:
            r=json.load(u.urlopen(u.Request("https://api.replicate.com/v1/models/google/nano-banana/predictions",data=json.dumps({"input":{"prompt":prompt,"aspect_ratio":ar,"output_format":"jpg"}}).encode(),headers={"Authorization":"Bearer "+tok,"Content-Type":"application/json"}),timeout=60))
            pid=r['id']
            while r['status'] not in('succeeded','failed','canceled'):
                time.sleep(4);r=json.load(u.urlopen(u.Request(f"https://api.replicate.com/v1/predictions/{pid}",headers={"Authorization":"Bearer "+tok}),timeout=60))
            if r['status']!='succeeded':print(name,r['status'],r.get('error'));continue
            out=r['output'];url=out if isinstance(out,str) else out[0]
            u.urlretrieve(url,f'assets/tex/{name}.jpg');return name+' ok'
        except Exception as e:print(name,'retry',e);time.sleep(3)
    return name+' FAILED'
names=sys.argv[1:] or list(JOBS)
with cf.ThreadPoolExecutor(8) as ex:
    for res in ex.map(run,names):print(res)
