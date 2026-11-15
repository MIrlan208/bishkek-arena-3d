import bpy, sys, os, time, math
HERE=os.path.dirname(os.path.abspath(__file__))
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
cams=args[0].split(',') if args else ['Cam aerial']
mode=args[1] if len(args)>1 else 'day'
res=tuple(int(x) for x in (args[2].split('x') if len(args)>2 else ['720','900']))
spp=int(args[3]) if len(args)>3 else 24
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE,'out','bishkek_arena.blend'))
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=spp
sc.cycles.use_denoising=True;sc.cycles.max_bounces=3;sc.cycles.diffuse_bounces=2;sc.cycles.glossy_bounces=2
sc.render.resolution_x,sc.render.resolution_y=res;sc.render.resolution_percentage=100
sc.render.threads_mode='FIXED';sc.render.threads=2
sc.view_settings.view_transform='Standard'
bg=sc.world.node_tree.nodes['Background'];sun=bpy.data.objects['Sun']
def E(name,v):
    m=bpy.data.materials.get(name)
    if m:m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=v
if mode=='night':
    bg.inputs[0].default_value=(0.004,0.005,0.012,1);sun.data.energy=0.02
    E('LED lines',14);E('Floodlights',30);E('Sign',5);E('Screens',3);E('Membrane underside',0.25);E('Stage screen',6);E('Beams',3)
    m=bpy.data.materials['Facade panel'];b=m.node_tree.nodes['Principled BSDF'];b.inputs['Emission Color'].default_value=(1,0.16,0.03,1);b.inputs['Emission Strength'].default_value=1.6
elif mode=='concert':
    bg.inputs[0].default_value=(0.004,0.006,0.02,1);sun.data.energy=0.0
    E('LED lines',10);E('Floodlights',0.15);E('Sign',5);E('Screens',2.5);E('Membrane underside',0.0);E('Stage screen',14);E('Beams',0.9);E('Stage edge light',10)
    bpy.data.lights['Concert wash'].energy=38000
elif mode=='sunset':
    bg.inputs[0].default_value=(0.75,0.45,0.35,1);bg.inputs[1].default_value=0.6
    sun.rotation_euler=(math.radians(80),0,math.radians(-70));sun.data.energy=3;sun.data.color=(1,0.7,0.5)
for c in cams:
    sc.camera=bpy.data.objects[c];t=time.time()
    sc.render.filepath=os.path.join(HERE,'out','r_%s_%s.png'%(c.replace(' ','_'),mode))
    bpy.ops.render.render(write_still=True);print('RENDER',c,mode,round(time.time()-t,1),'s')
