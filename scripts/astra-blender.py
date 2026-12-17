"""Build the local review stage. Use only in Blender background, with --factory-startup."""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

assert bpy.app.background, "Ejecutar en un proceso independiente"
folder = Path(sys.argv[sys.argv.index('--')+1]).resolve()
asset = folder/'Viajero-Astra.glb'
assert asset.is_file()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'Silicon Baile · Prueba de vestuario'
scene.render.fps = 30
bpy.ops.import_scene.gltf(filepath=str(asset))
actor = bpy.data.objects['Viajero']
rig = actor.find_armature()
assert len(rig.pose.bones) == 52
scene.frame_start = 1
rig.animation_data.action = None
cursor = 1
for clip, label in [('bounce_mid_120','01   Baile'),('zero_g_float','02   Flotar'),('walk','03   Caminar')]:
    track = rig.animation_data.nla_tracks[clip]
    track.mute = False
    strip = track.strips[0]
    strip.extrapolation = 'NOTHING'
    strip.frame_start = cursor
    strip.frame_end = cursor+round(bpy.data.actions[clip].frame_range[1])
    scene.timeline_markers.new(label,frame=cursor)
    cursor = round(strip.frame_end)
scene.frame_end = cursor-1
scene.frame_set(8)
rig.show_in_front = False
rig.data.display_type = 'STICK'
rig.hide_render = False
# glTF vertex colors remain editable. Separate the metallic visor from the fabric.
def material(name, rgb, rough=.44, metal=.1, glow=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb,1)
    if not m.node_tree:
        m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    if glow:
        p.inputs['Emission Color'].default_value=(*rgb,1)
        p.inputs['Emission Strength'].default_value=glow
    return m

visor = material('Visor · iridio',(.13,.067,.038),.105,.96)
actor.data.materials.append(visor)
attr = actor.data.color_attributes.active_color
if attr:
    for face in actor.data.polygons:
        i=face.vertices[0] if attr.domain=='POINT' else face.loop_indices[0]
        c=attr.data[i].color
        if abs(c[0]-.08866)<.003 and abs(c[1]-.04519)<.003:
            face.material_index=len(actor.data.materials)-1
stage=bpy.data.collections.new('Plató · luces y fondo')
scene.collection.children.link(stage)
def mount(ob):
    for old in list(ob.users_collection):
        old.objects.unlink(ob)
    stage.objects.link(ob)
    return ob

def aim(ob,point):
    ob.rotation_euler=(Vector(point)-ob.location).to_track_quat('-Z','Y').to_euler()

def lamp(name,pos,rgb,watts,size):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=watts
    data.shape='DISK'
    data.size=size
    data.color=rgb
    ob=bpy.data.objects.new(name,data)
    stage.objects.link(ob)
    ob.location=pos
    aim(ob,(0,0,1.08))
    return ob

dark=material('Obsidiana',(.018,.024,.047),.31,.56)
gold=material('Champán',(.96,.56,.25),.3,.3,3.2)
cyan=material('Luz polar',(.24,.61,.95),.34,.21,2.6)
bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=9,depth=.14,location=(0,0,-.084))
base=mount(bpy.context.object)
base.name='Cubierta'
base.data.materials.append(dark)
for j,(radius,mat) in enumerate([(1.02,gold),(1.055,cyan),(1.56,gold),(2.4,cyan)]):
    bpy.ops.mesh.primitive_torus_add(major_segments=144,minor_segments=8,major_radius=radius,minor_radius=.006,location=(0,0,-.011))
    ring=mount(bpy.context.object)
    ring.name='Órbita '+str(j+1)
    ring.data.materials.append(mat)
for i in range(17):
    a=(i-8)*.19
    bpy.ops.mesh.primitive_cube_add(size=1,location=(3*math.sin(a),3*math.cos(a),1.8))
    panel=mount(bpy.context.object)
    panel.name='Costilla '+str(i+1)
    panel.scale=(.556,.13,4.5)
    panel.rotation_euler.z=-a
    panel.data.materials.append(dark)
    if i%3==1:
        bpy.ops.mesh.primitive_cube_add(size=1,location=(2.92*math.sin(a),2.92*math.cos(a),1.8))
        lampbar=mount(bpy.context.object)
        lampbar.name='Guía de luz'
        lampbar.scale=(.017,.015,4.5)
        lampbar.data.materials.append(gold if i<8 else cyan)
lamp('Recorte azul',(1,1.2,2.65),(.38,.67,1),240,1.5)
lamp('Clave',(-2.3,-1.8,3.2),(1,.8,.61),225,2.1)
lamp('Relleno',(2,-2.7,2),(.72,.86,1),114,2.8)
lamp('Contorno',(-1,1.7,1.86),(1,.42,.21),175,.87)
camera=bpy.data.cameras.new('Retrato 58 mm')
cam=bpy.data.objects.new('Cámara',camera)
stage.objects.link(cam)
cam.location=(1.38,-4.35,1.36)
aim(cam,(0,0,.968))
camera.lens=58
scene.camera=cam
scene.world=bpy.data.worlds.new('Órbita')
scene.world.color=(.015,.018,.04)
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.use_denoising=True
scene.render.resolution_x=800
scene.render.resolution_y=960
scene.render.resolution_percentage=100
scene.render.filepath=str(folder/'Viajero-Astra.png')
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
bpy.ops.object.select_all(action='DESELECT')
actor.select_set(True)
bpy.context.view_layer.objects.active=actor
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.overlay.show_overlays=False
            view.shading.color_type='VERTEX'
            view.shading.show_cavity=True
            view.shading.cavity_type='BOTH'
            view.region_3d.view_perspective='CAMERA'
            view.region_3d.view_camera_zoom=8
scene['Procedencia']='Silicon Baile Originals. Movimiento adaptado de CMU 60_01, NSF EIA-0196217.'
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'SiliconBaile-Astra.blend'),compress=True)
print('ASTRA OK',len(rig.pose.bones),cursor,[(t.name,t.strips[0].frame_start,t.strips[0].frame_end) for t in rig.animation_data.nla_tracks])
bpy.ops.render.render(write_still=True)
