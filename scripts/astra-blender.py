"""Build the local review stage. Use only in Blender background, with --factory-startup."""
import bpy
import runpy
import sys
from pathlib import Path
from mathutils import Vector

assert bpy.app.background, "Ejecutar en un proceso independiente"
folder = Path(sys.argv[sys.argv.index('--')+1]).resolve()
asset = folder/'Viajero-Astra.glb'
assert asset.is_file()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'Silicon Baile · Salón orbital'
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

actor.data.materials[0].name = 'Traje · perla y grafito'
visor = material('Visor · iridio',(.13,.067,.038),.105,.96)
p = visor.node_tree.nodes.get('Principled BSDF')
p.inputs['Coat Weight'].default_value=1
p.inputs['Coat Roughness'].default_value=.08
bronze=material('Titanio · bronce',(.47,.239,.107),.29,.78)
trim=material('Baliza · embarque',(.89,.23,.052),.21,.24,1.48)
for mat in [visor,bronze,trim]:
    actor.data.materials.append(mat)
attr = actor.data.color_attributes.active_color
if attr:
    for face in actor.data.polygons:
        i=face.vertices[0] if attr.domain=='POINT' else face.loop_indices[0]
        c=attr.data[i].color
        if abs(c[0]-.08866)<.003 and abs(c[1]-.04519)<.003:
            face.material_index=1
        elif c[0]>.91 and c[1]<.20:
            face.material_index=3
        elif abs(c[0]-.456)<.02 and abs(c[1]-.216)<.02:
            face.material_index=2
stage=bpy.data.collections.new('Plató · luces y fondo')
scene.collection.children.link(stage)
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
scene.render.resolution_x=1080
scene.render.resolution_y=1350
scene.render.resolution_percentage=100
scene.render.filepath=str(folder/'Salon-Orbital.png')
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
runpy.run_path(str(Path(__file__).with_name('astra-plato.py')))['montar'](scene,stage)
scene.frame_set(8)
bpy.ops.object.select_all(action='DESELECT')
actor.select_set(True)
bpy.context.view_layer.objects.active=actor
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'SiliconBaile-Salon.blend'),compress=True)
print('ASTRA OK',len(rig.pose.bones),cursor,[(t.name,t.strips[0].frame_start,t.strips[0].frame_end) for t in rig.animation_data.nla_tracks])
if '--solo-escena' not in sys.argv:
    bpy.ops.render.render(write_still=True)
