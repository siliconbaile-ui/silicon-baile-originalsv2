"""Exporta el personaje seleccionado por contrato. Usar con Blender en segundo plano."""
from pathlib import Path
import bpy
import sys
import gzip

assert bpy.app.background, 'Usar --background en un proceso independiente'
args = sys.argv[sys.argv.index('--')+1:]
destino = Path(args[0]).resolve()
assert destino.suffix == '.glb'
scene = bpy.context.scene
actor = bpy.data.objects['Viajero']
arm = actor.find_armature()
assert arm and len(arm.data.bones) == 52 and actor.type == 'MESH'
assert {'Hips', 'Head', 'LeftFoot', 'RightFoot'} <= set(arm.data.bones.keys())
assert {'bounce_mid_120','walk','zero_g_float'} <= set(arm.animation_data.nla_tracks.keys())
assert len(actor.material_slots) >= 2
bpy.ops.object.select_all(action='DESELECT')
for part in (arm,actor):
    part.hide_set(False)
    part.select_set(True)
bpy.context.view_layer.objects.active = arm
scene.frame_set(1)
assert set(bpy.context.selected_objects) == {actor,arm}
result = bpy.ops.export_scene.gltf(
    filepath=str(destino), export_format='GLB', use_selection=True, export_yup=True,
    export_meshopt_compression_enable=False,
    export_materials='EXPORT', export_vertex_color='MATERIAL', export_all_vertex_colors=False,
    export_cameras=False, export_lights=False, export_skins=True, export_animations=True,
    export_animation_mode='NLA_TRACKS', export_anim_slide_to_zero=True,
    export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True,
    export_extras=False, export_texcoords=False, export_copyright='Silicon Baile Originals | Motion adapted from CMU Graphics Lab 60_01, NSF EIA-0196217')
assert 'FINISHED' in result
# El navegador descomprime de forma nativa sin ejecutar WebAssembly.
archivo=destino.with_suffix('.glb.gz')
archivo.write_bytes(gzip.compress(destino.read_bytes(),compresslevel=9,mtime=0))
print('ASTRA · móvil',archivo.stat().st_size,'bytes')
print('ASTRA · GLB',destino.stat().st_size, 'bytes', len(arm.data.bones), 'huesos')
