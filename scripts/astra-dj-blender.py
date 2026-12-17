"""Blender en segundo plano. Argumentos: carpeta de entrega y ruta del GLB gzip."""
from pathlib import Path
from math import pi, sin, cos, sqrt, exp
import gzip
import sys
import bpy
from mathutils import Vector, Quaternion

out, asset = map(lambda value: Path(value).resolve(), sys.argv[sys.argv.index('--')+1:])
assert bpy.app.background and asset.name.endswith('.glb.gz')
out.mkdir(parents=True, exist_ok=True)
# El estudio anfitrión es la copia en memoria del .blend abierto por la CLI.
scene = bpy.context.scene
for old_actor in ('Viajero','SiliconBaile'):
    obj = bpy.data.objects.get(old_actor)
    if obj and obj.type in ('MESH','ARMATURE'):
        bpy.data.objects.remove(obj,do_unlink=True)

def at(v):
    # Coordenadas de la cabina Three.js a escena Blender.
    return Vector((v[0],-v[2],v[1]))

def material(name, rgb, metal=0, rough=.45, emission=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb,1)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*rgb,1)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    if emission:
        bs.inputs['Emission Color'].default_value = (*rgb,1)
        bs.inputs['Emission Strength'].default_value = emission
    return mat

fabric = material('Tejido · medianoche',(.034,.052,.081),.22,.47)
shell = material('Coraza · antracita',(.092,.124,.163),.57,.30)
copper = material('Cobre cepillado',(.63,.29,.113),.79,.28)
dark = material('Elastómero',(.012,.016,.023),.13,.49)
visor = material('Iridio · medianoche',(.037,.096,.135),.91,.13)
silver = material('Titanio satinado',(.47,.51,.58),.79,.24)
blue = material('Fibra · cian',(.029,.52,.92),.25,.27,1.18)
amber = material('Baliza · ámbar',(.96,.36,.061),.23,.27,.9)
mats = [fabric,shell,copper,dark,visor,silver,blue,amber]
verts, faces, polygon_mats, groups = [], [], [], {}

def part(name, points, polys, mat):
    offset=len(verts)
    verts.extend(at(v) for v in points)
    groups.setdefault(name,[]).extend(range(offset,len(verts)))
    faces.extend(tuple(offset+i for i in f) for f in polys)
    polygon_mats.extend([mats.index(mat)]*len(polys))

def rings(name, profiles, mat, n=24):
    # Secciones de corte de una prenda; y, radio X, radio Z y centro X/Z.
    coords=[]
    for y,rx,rz,x,z in profiles:
        coords += [(x+rx*cos(i*2*pi/n),y,z+rz*sin(i*2*pi/n)) for i in range(n)]
    sides=[(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n)
           for j in range(len(profiles)-1) for i in range(n)]
    sides += [tuple(range(n)), tuple(range(len(coords)-1,len(coords)-n-1,-1))]
    part(name,coords,sides,mat)

def pod(name, x,y,z, sx,sy,sz, mat, n=24, m=13):
    profiles=[]
    for i in range(m+1):
        a=-pi/2+.003+i*(pi-.006)/m
        profiles.append((y+sy*sin(a),sx*cos(a),sz*cos(a),x,z))
    rings(name,profiles,mat,n)

def sweep(name, centers, radii, mat, n=14):
    p=list(map(Vector,centers))
    v=[]
    for i,c in enumerate(p):
        axis=(p[min(len(p)-1,i+1)]-p[max(0,i-1)]).normalized()
        # Se mantiene una base consistente a lo largo de cada tramo.
        guide=Vector((0,0,1)) if abs(axis.z)<.90 else Vector((0,1,0))
        u=axis.cross(guide).normalized()
        w=axis.cross(u)
        rx,rz=radii[i] if isinstance(radii[i],tuple) else [radii[i]]*2
        v += [c+u*(rx*cos(t*2*pi/n))+w*(rz*sin(t*2*pi/n)) for t in range(n)]
    polys=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i)
           for j in range(len(p)-1) for i in range(n)]
    polys += [tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))]
    part(name,v,polys,mat)

def pipe(name,centers,radius,mat,n=8):
    sweep(name,centers,[radius]*len(centers),mat,n)

def strip(name,a,b,profile,mat,n=18):
    p,q=Vector(a),Vector(b)
    sweep(name,[p.lerp(q,t) for t,r in profile],[r for t,r in profile],mat,n)

bones={}
def bone(name,start,end,parent=None):
    bones[name]=(Vector(start),Vector(end),parent)

bone('Hips',(0,.77,0),(0,1.01,0))
bone('Chest',(0,1.01,0),(0,1.60,0),'Hips')
bone('Head',(0,1.60,.006),(0,1.94,.006),'Chest')
rings('Hips',[(.78,.16,.114,0,0),(.87,.183,.149,0,0),(.98,.176,.142,0,0),(1.07,.17,.133,0,0)],fabric)
rings('Chest',[(.963,.17,.135,0,0),(1.02,.184,.151,0,0),(1.12,.177,.148,0,0),(1.26,.199,.154,0,.004),
              (1.42,.246,.15,0,.009),(1.50,.255,.143,0,.005),(1.56,.225,.121,0,0),(1.594,.143,.106,0,0)],fabric,40)
for y,rx,rz,col in [(.99,.181,.153,dark),(1.008,.182,.155,copper),(1.025,.181,.153,dark),
                       (1.57,.138,.115,copper),(1.596,.138,.112,shell),(1.614,.132,.113,silver)]:
    rings('Chest',[(y-.007,rx*.97,rz*.97,0,0),(y,rx,rz,0,0),(y+.009,rx,rz,0,0)],col,40)
for s in (-1,1):
    # Ondas bordadas bajo cada clavícula y ribetes del canesú.
    path=[(s*x,y,z) for x,y,z in [(.227,1.49,.063),(.195,1.50,.095),(.155,1.49,.13),
          (.122,1.468,.145),(.084,1.445,.156),(.042,1.426,.165),(.013,1.422,.168)]]
    for i in range(5):
        pipe('Chest',[(x,y-.011*i,z+.003*cos(i)) for x,y,z in path],.0034 if i<3 else .0025,blue if i<3 else silver)
    pipe('Chest',[(s*.107,1.563,.086),(s*.142,1.55,.103),(s*.181,1.52,.100),(s*.224,1.505,.073)],.010,copper)
    pipe('Chest',[(s*.087,1.032,.129),(s*.12,1.14,.129),(s*.14,1.22,.126),(s*.178,1.31,.102)],.006,shell)
pod('Chest',0,1.12,.142,.104,.067,.017,shell)
for j in range(4):
    pipe('Chest',[(-.059,1.103+j*.013,.161),(.036,1.103+j*.013,.161)],.0035,blue if j==2 else silver)
pod('Chest',0,1.35,-.117,.172,.193,.079,shell)
for x in [-.11,.11]:
    strip('Chest',(x,1.19,-.175),(x,1.51,-.158),[(0,.026),(.08,.036),(.91,.036),(1,.026)],copper)
# Cabeza de Astroturista, construida sobre las proporciones del retrato
# autorizado de la tripulación. El eje Y corresponde a la altura en Three.
# Hornear la proyección UV en COLOR_0 permite usar el mismo actor en el visor
# del móvil y el ensayo de Node, sin descargar de nuevo el atlas de anfitriones.
portrait = Path(__file__).resolve().parents[1] / 'src/components/silicon/art/tripulacion.webp'
photo = bpy.data.images.load(str(portrait), check_existing=False)
width, height = photo.size
assert width == height == 1254, 'Revisar el encuadre del atlas de la tripulación'
pixels = photo.pixels[:]
skin = material('Astroturista · piel', (1,1,1), 0, .55)
mats.append(skin)
shader = skin.node_tree.nodes.get('Principled BSDF')
pigment = skin.node_tree.nodes.new('ShaderNodeVertexColor')
pigment.layer_name = 'Rostro'
skin.node_tree.links.new(pigment.outputs['Color'],shader.inputs['Base Color'])
shader.inputs['Specular IOR Level'].default_value=.16
base_skin = (.388,.169,.094)
pigments = {}
coordinates = {}

def bell(dx,dy):
    return exp(-(dx*dx+dy*dy))

def head_profile(y):
    # Cota en el atlas, semiancho, radio anteroposterior y centro sagital en mm.
    contour = [
        (8,1,2,-3),(11,33,38,-3),(17,54,63,-3),(25,70,86,-2),
        (37,82,101,-1),(55,91,114,-2),(72,92,118,-2),(85,90,116,0),
        (97,91,112,3),(110,88,103,10),(123,83,86,23),
        (136,78,71,32),(144,70,64,38),(153,56,53,48),
        (161,41,39,62),(166,29,28,71),(170,15,17,74),(172,2,2,72)]
    for first,second in zip(contour,contour[1:]):
        if y <= second[0]:
            fraction = (y-first[0])/(second[0]-first[0])
            return tuple(a+(b-a)*fraction for a,b in zip(first[1:],second[1:]))

def sculpt(x,y):
    # Relieve continuo para órbitas, cejas, pómulos, puente de nariz, labios y mentón.
    side=abs(x)
    return (
        -8*bell((side-38)/21,(y-85)/9)
        +5*bell((side-39)/27,(y-76)/6)
        +10*bell((side-51)/25,(y-104)/15)
        +11*bell(x/12,(y-94)/18)
        +22*bell(x/13,(y-110)/7)
        +8*bell((side-13)/7,(y-113)/4)
        -3*bell(x/14,(y-119)/3)
        +7*bell(x/32,(y-128)/5)
        +5*bell(x/28,(y-136)/4)
        -3*bell(x/30,(y-144)/4)
        +7*bell(x/24,(y-155)/8))

def portrait_sample(x,y,z,index):
    # Compensar la inclinación del retrato y la perspectiva de la nariz.
    u=933+.607*x-5.2*bell(x/65,(y-95)/68)
    v=y-.10*(u-929)
    coordinates[index]=(u/width,1-v/height)
    start=4*((height-1-round(v))*width+round(u))
    # La imagen WebP de 8 bits entrega los canales en sRGB sin convertir.
    rgb=[v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in pixels[start:start+3]]
    w=min(1,max(0,(z-34)/39),max(0,(y-9)/19),max(0,(168-y)/12))
    w*=min(1,max(0,(82-abs(x))/16))
    w=w*w*(3-2*w)
    return tuple((1-w)*b+w*a for a,b in zip(rgb,base_skin))

head_start=len(verts)
head_points=[]
# Una muestra más densa alrededor de ojos y boca conserva los rasgos finos.
rows=[8,11,17,25,33,42,51,58,62]+list(range(65,144))+[145,148,151,154,157,160,163,166,170,172]
angles=[-1.2+2.4*i/60 for i in range(61)] + [1.2+(2*pi-2.4)*i/18 for i in range(1,18)]
for y in rows:
    rx,rz,offset=head_profile(y)
    for angle in angles:
        x=rx*sin(angle)
        z=offset+rz*cos(angle)
        if cos(angle)>0:
            z+=cos(angle)*sculpt(x,y)
        # Inclinación bajo la mandíbula para unirse al cuello en la nuca.
        level=1.943-(y-8)*.00171
        if cos(angle)<0:
            level+=.044*bell((y-135)/27,0)*(-cos(angle))
        index=head_start+len(head_points)
        pigments[index]=portrait_sample(x,y,z,index)
        head_points.append((x*.001,level,z*.001+.011))
n=len(angles)
head_polys=[(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n)
            for j in range(len(rows)-1) for i in range(n)]
head_polys.extend([tuple(reversed(range(n))),tuple(range(len(head_points)-n,len(head_points)))])
part('Head',head_points,head_polys,skin)
bpy.data.images.remove(photo)
rings('Head',[(1.575,.088,.09,0,.003),(1.628,.084,.082,0,.005),
              (1.69,.076,.080,0,.006),(1.757,.071,.080,0,.004)],skin,32)
for y,rx,rz in [(1.615,.124,.117),(1.628,.117,.111),(1.640,.110,.105)]:
    rings('Chest',[(y,rx,rz,0,.004),(y+.008,rx,rz,0,.004)],copper if y==1.628 else dark,40)
# Almohadillas, copa acústica, bisagra, diadema y tornillos.
for s in (-1,1):
    pod('Head',s*.09,1.792,.003,.016,.047,.026,skin,14,8)
    for dx,ri,ro,col in [(0,.058,.061,dark),(.017,.059,.057,fabric),(.026,.056,.052,copper),
                          (.032,.050,.049,shell),(.038,.036,.036,blue),(.041,.033,.029,dark)]:
        strip('Head',(s*(.088+dx),1.79,.001),(s*(.104+dx),1.79,.001),[(0,ri),(1,ro)],col,30)
    for a in [.4,2.5,3.5,5.8]:
        pod('Head',s*.144,1.79+.043*sin(a),.001+.043*cos(a),.003,.003,.003,silver,8,5)
    pipe('Head',[(s*.126,1.797,-.036),(s*.123,1.837,-.022),(s*.113,1.86,-.016)],.008,copper)
    pipe('Head',[(s*.112,1.837,-.016),(s*.112,1.873,-.021),(s*.108,1.896,-.021)],.010,shell)
diadema=[(.114*cos(a),1.856+.103*sin(a),-.025) for a in [pi*i/32 for i in range(33)]]
sweep('Head',diadema,[(.008,.019)]*len(diadema),dark,12)
pipe('Head',[(x,y,z+.019) for x,y,z in diadema],.0027,copper)

# Tirantes de cuero sobre el mono azul y cierres de titanio.
for s in (-1,1):
    tirante=[(s*x,y,z) for x,y,z in [(.144,1.564,.092),(.175,1.526,.107),(.193,1.467,.113),
             (.193,1.411,.106),(.163,1.336,.114),(.13,1.276,.129),(.111,1.26,.135)]]
    sweep('Chest',tirante,[(.017,.008)]*len(tirante),dark,10)
    for sign in (-1,1):
        pipe('Chest',[(x+sign*.014,y,z+.007) for x,y,z in tirante],.0029,copper)
    for i in [1,4]:
        x,y,z=tirante[i]
        strip('Chest',(x-.024,y,z+.009),(x+.024,y,z+.009),[(0,.005),(1,.005)],silver,10)
    pipe('Chest',[(s*.127,1.304,.136),(s*.098,1.28,.143),(s*.035,1.28,.159)],.0055,copper)
for i in range(4):
    x=(i-1.5)*.021
    pipe('Chest',[(x-.007,1.295,.163),(x+.007,1.295,.163)],.0055,blue)
for side,s in [('Left',1),('Right',-1)]:
    hip=(s*.109,.865,.002)
    knee=(s*.134,.467,.031)
    ankle=(s*.148,.105,-.006)
    bone(side+'Thigh',hip,knee,'Hips')
    bone(side+'Shin',knee,ankle,side+'Thigh')
    bone(side+'Foot',ankle,(s*.148,.067,.155),side+'Shin')
    upper=side+'Thigh'
    lower=side+'Shin'
    strip(upper,hip,knee,[(0,.104),(.14,.115),(.41,.103),(.79,.074),(1,.068)],fabric,24)
    strip(upper,hip,knee,[(.36,.105),(.39,.107),(.42,.104)],shell,24)
    pod(lower,*knee,.079,.078,.079,dark)
    pod(lower,s*.134,.466,.088,.068,.061,.033,shell)
    strip(lower,knee,ankle,[(0,.068),(.16,.081),(.37,.089),(.68,.068),(1,.055)],fabric,24)
    for j in range(3):
        strip(lower,knee,ankle,[(.73+j*.07,.068-j*.002),(.758+j*.07,.068-j*.002)],copper if j==1 else dark)
    rings(side+'Foot',[(.008,.084,.155,s*.148,.046),(.031,.087,.159,s*.148,.046),(.055,.087,.154,s*.148,.05),
                    (.09,.079,.144,s*.148,.052),(.13,.064,.097,s*.148,.019),(.175,.062,.061,s*.148,-.004)],dark)
    pod(side+'Foot',s*.148,.085,.11,.077,.038,.085,shell)
    # Hombro, codo y muñeca con las longitudes físicas de la cabina.
    a=Vector((s*.275,1.54,.015))
    b=a+Vector((s*.31,-.93,.19)).normalized()*.43
    c=b+Vector((-s*.23,-.33,.924)).normalized()*.40
    knuckle=c+Vector((0,-.018,.099))
    arm,fore,hand=side+'Arm',side+'ForeArm',side+'Hand'
    bone(arm,a,b,'Chest')
    bone(fore,b,c,arm)
    bone(hand,c,knuckle,fore)
    pod(arm,*a,.106,.105,.107,shell)
    strip(arm,a,b,[(0,.085),(.14,.095),(.33,.093),(.62,.080),(.79,.070),(1,.061)],fabric,24)
    for t in [.19,.31,.75,.81]:
        radius=.095 if t<.4 else .073
        strip(arm,a,b,[(t,radius),(t+.022,radius+.001)],copper if t==.19 else shell)
    pod(fore,*b,.065,.072,.068,dark)
    strip(fore,b,c,[(0,.061),(.16,.079),(.37,.076),(.62,.063),(.81,.054),(1,.049)],fabric,22)
    for t in [.63,.68,.79,.83,.90]:
        radius=.066 if t<.74 else .056
        strip(fore,b,c,[(t,radius),(t+.023,radius)],copper if t==.83 else shell)
    palm=c+Vector((0,-.006,.052))
    pod(hand,*palm,.062,.035,.078,dark)
    pod(hand,palm.x,palm.y+.025,palm.z-.005,.047,.017,.054,shell)
    for i,tag in enumerate(['Thumb','Index','Middle','Ring','Pinky']):
        start=c+Vector((s*[-.047,-.043,-.014,.017,.044][i],-.010 if i==0 else -.017,[.036,.092,.103,.096,.082][i]))
        end=start+Vector((s*(-.04 if i==0 else [-.004,0,0,.003,.008][i]),-.022,[.041,.059,.063,.059,.049][i]))
        tip=end+Vector((-s*.006,-.032,[.028,.042,.045,.042,.037][i]))
        bone(side+tag+'1',start,end,hand)
        bone(side+tag+'2',end,tip,side+tag+'1')
        r=.021 if i==0 else .016
        strip(side+tag+'1',start,end,[(0,r*.86),(.15,r),(.62,r*.86),(.92,r*.70),(1,r*.72)],dark,12)
        pod(side+tag+'1',*start,r*.95,r*.92,r*.95,shell,12,7)
        strip(side+tag+'2',end,tip,[(0,r*.73),(.23,r*.85),(.79,r*.72),(1,r*.38)],dark,12)
        pod(side+tag+'2',*(end+Vector((0,.004,.001))),r*.73,r*.7,r*.73,copper,12,7)

mesh=bpy.data.meshes.new('Traje de DJ · malla con pesos')
mesh.from_pydata(verts,[],faces)
mesh.update()
projection=mesh.uv_layers.new(name='Proyección facial')
colors=mesh.color_attributes.new(name='Rostro',type='BYTE_COLOR',domain='POINT')
for i in groups['Head']:
    colors.data[i].color=(*pigments.get(i,base_skin),1.0)
for loop in mesh.loops:
    if loop.vertex_index in coordinates:
        projection.data[loop.index].uv=coordinates[loop.vertex_index]
actor=bpy.data.objects.new('DJ_Astroturista',mesh)
scene.collection.objects.link(actor)
for mat in mats: mesh.materials.append(mat)
for face,mi in zip(mesh.polygons,polygon_mats):
    face.material_index=mi
    face.use_smooth=True
arm=bpy.data.armatures.new('Rig de Astroturista')
rig=bpy.data.objects.new('Astroturista',arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for name,(a,b,parent) in bones.items():
    joint=arm.edit_bones.new(name)
    joint.head, joint.tail=at(a),at(b)
    if parent: joint.parent=arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
actor.parent=rig
mod=actor.modifiers.new('Armatura','ARMATURE')
mod.object=rig
for name,indices in groups.items():
    actor.vertex_groups.new(name=name).add(indices,1.0,'REPLACE')
bpy.ops.object.select_all(action='DESELECT')
actor.select_set(True)
rig.select_set(True)
glb=out/'DJ-Astroturista.glb'
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,
    export_texcoords=False,export_vertex_color='MATERIAL',export_animations=False,export_yup=True,export_skins=True,export_cameras=False,export_lights=False,
    export_copyright='Silicon Baile Originals | DJ Astroturista | Revision de proyecto')
asset.write_bytes(gzip.compress(glb.read_bytes(),compresslevel=9,mtime=0))
print('DJ GLB',asset.stat().st_size,'bytes,',len(arm.bones),'huesos',flush=True)


# Maqueta de los dos reproductores y la mesa. Solo se guardan en el .blend.
def device(name,position,size,mat,bevel=.008):
    bpy.ops.mesh.primitive_cube_add(size=1,location=at(position))
    obj=bpy.context.object
    obj.name=name
    obj.dimensions=(size[0],size[2],size[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.data.materials.append(mat)
    if bevel:
        edge=obj.modifiers.new('Canto','BEVEL')
        edge.width=bevel
        edge.segments=3
        obj.modifiers.new('Normales','WEIGHTED_NORMAL')
    return obj

def disc(name,x,y,z,r,d,mat):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=d,location=at((x,y,z)))
    obj=bpy.context.object
    obj.name=name
    obj.data.materials.append(mat)
    for f in obj.data.polygons:
        f.use_smooth=len(f.vertices)==4

device('Consola · bastidor',(0,1.175,.61),(2.37,.19,.80),shell,.055)
device('Consola · travesaño',(0,.718,.63),(1.96,.89,.40),dark,.08)
device('Cabina · cobre',(0,1.224,.626),(2.35,.026,.80),copper,.014)
device('Mezclador',(0,1.302,.58),(.51,.079,.68),dark,.022)
for s in [-1,1]:
    x=s*.743
    device('Reproductor',(x,1.300,.60),(.89,.087,.70),dark,.022)
    for y,r,mat in [(1.351,.278,shell),(1.361,.26,copper),(1.371,.246,dark),(1.379,.192,visor),(1.386,.072,shell)]:
        disc('Plato',x,y,.613,r,.010,mat)
    for j in range(6):
        device('HOT CUE',(x-.176+j*.070,1.352,.908),(.052,.014,.034),blue if j in (1,2) else amber)
    device('Tempo',(x+s*.344,1.353,.61),(.020,.009,.34),shell)
    device('Pitch',(x+s*.344,1.369,.58),(.051,.029,.046),silver)
for i in range(4):
    x=(i-1.5)*.086
    for j in range(4): disc('EQ',x,1.363,.31+.070*j,.021,.043,copper if j==0 else shell)
    device('Canal',(x,1.35,.65),(.012,.006,.19),silver,0)
    device('Fader',(x,1.366,.61+(i%3)*.039),(.049,.028,.026),dark,.006)
device('Carril de fundido',(0,1.35,.846),(.324,.009,.017),silver,0)
device('Fundido manual',(.032,1.368,.846),(.047,.035,.043),copper)
font=bpy.data.curves.new('Rótulo de cabina','FONT')
font.body='DJ  ASTROTURISTA'
font.align_x=font.align_y='CENTER'
font.size=.076
font.space_character=1.22
obj=bpy.data.objects.new('Rótulo del artista',font)
scene.collection.objects.link(obj)
font.materials.append(silver)
obj.location=at((0,1.152,1.012))
obj.rotation_euler.x=pi/2

# En Blender el codo sigue un polo lateral. La app resuelve los mismos brazos
# a partir de la posición de sus propios platos y faders en cada fotograma.
def point_bone(name,direction,frame):
    pb=rig.pose.bones[name]
    parent=pb.parent
    # Base local de reposo tras aplicar la pose actual del padre.
    mat=pb.bone.matrix_local.copy()
    if parent: mat=parent.matrix @ parent.bone.matrix_local.inverted() @ mat
    local_direction=mat.to_3x3().inverted() @ direction
    pb.rotation_mode='QUATERNION'
    pb.rotation_quaternion=Vector((0,1,0)).rotation_difference(local_direction.normalized())
    pb.keyframe_insert(data_path='rotation_quaternion',frame=frame)
    bpy.context.view_layer.update()

def pose_arm(side,s,target,frame):
    arm_name, fore, hand=side+'Arm',side+'ForeArm',side+'Hand'
    a=rig.pose.bones[arm_name].head.copy()
    direction=(target-a).normalized()
    distance=min(.822,max(.09,(target-a).length))
    mid=(.43*.43+distance**2-.40*.40)/(2*distance)
    pole=at((s*.75,-.9,-.20))
    pole=(pole-direction*pole.dot(direction)).normalized()
    elbow=a+direction*mid+pole*sqrt(max(0,.43*.43-mid*mid))
    point_bone(arm_name,elbow-a,frame)
    point_bone(fore,target-elbow,frame)
    # Al apoyar el guante el dorso mira al techo. Se mantiene el roll de reposo.
    pb=rig.pose.bones[hand]
    basis=pb.parent.matrix @ pb.parent.bone.matrix_local.inverted() @ pb.bone.matrix_local
    rest_q=pb.bone.matrix_local.to_quaternion()
    pb.rotation_quaternion=basis.to_quaternion().inverted() @ rest_q
    pb.keyframe_insert(data_path='rotation_quaternion',frame=frame)

scene.timeline_markers.clear()
scene.frame_start=1
scene.frame_end=96
scene.render.fps=24
for time in range(1,98,4):
    scene.frame_set(time)
    phase=2*pi*(time-1)/96
    for s,side in [(1,'Left'),(-1,'Right')]:
        if s<0:
            target=at((-.657+.075*cos(phase),1.438+.024*sin(phase)**2,.642+.10*sin(phase)))
        else:
            slide=(1-cos(phase))*.5
            target=at((.49*(1-slide)+.06*slide,1.410+.041*sin(phase)**2,.66+.048*slide))
        pose_arm(side,s,target,time)
    head=rig.pose.bones['Head']
    head.rotation_mode='XYZ'
    head.rotation_euler.x=.11+.05*sin(phase*2)
    head.rotation_euler.z=.07*cos(phase)
    head.keyframe_insert(data_path='rotation_euler',frame=time)
scene.timeline_markers.new('Cue',frame=1)
scene.timeline_markers.new('Fundido',frame=49)
rig.animation_data.action.name='Astroturista · cue y fundido de ensayo'
scene.frame_set(21)
scene.name='Silicon Baile · DJ Astroturista'
scene.camera.location=(.60,-3.23,2.20)
scene.camera.rotation_euler=(Vector((0,-.30,1.44))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
scene.camera.data.lens=39
scene.render.resolution_x=1080
scene.render.resolution_y=820
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.use_denoising=True
scene.render.filepath=str(out/'DJ-Astroturista.png')
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
for scr in bpy.data.screens:
    for area in scr.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
scene['Artista']='DJ Astroturista · Silicon Baile Originals'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'DJ-Astroturista.blend'),compress=True)
bpy.ops.render.render(write_still=True)
