import bpy, sys, os, time, runpy
HERE=os.path.dirname(os.path.abspath(__file__))
t=time.time()
ns=runpy.run_path(os.path.join(HERE,'build_arena.py'))
print('build s',round(time.time()-t,1))
out=os.path.join(HERE,'out')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'bishkek_arena.blend'))
try:
    bpy.ops.export_scene.gltf(filepath=os.path.join(out,'bishkek_arena.glb'),export_format='GLB',export_apply=True,export_cameras=False,export_lights=False)
    print('glb MB',round(os.path.getsize(os.path.join(out,'bishkek_arena.glb'))/1e6,2))
except Exception as e: print('GLB FAIL',e)
print('blend MB',round(os.path.getsize(os.path.join(out,'bishkek_arena.blend'))/1e6,2))
