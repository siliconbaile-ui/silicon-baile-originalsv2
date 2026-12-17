"""Plató orbital local · fondo independiente del esqueleto y la exportación GLB."""
import bpy
from math import cos, pi, sin
from random import Random
from mathutils import Vector


def montar(scene, stage):
    """Preparar un escenario editable sin borrar el plató de referencia ni el rig."""
    assert scene.camera and stage and bpy.app.background
    for obj in stage.objects:
        if obj.type == 'MESH':
            obj.hide_render = True
            obj.hide_viewport = True

    def coleccion(nombre):
        c = bpy.data.collections.new(nombre)
        stage.children.link(c)
        return c

    entorno = coleccion('01  •  Órbita terrestre')
    puente = coleccion('02  •  Acero y vidrio')
    sonido = coleccion('03  •  Cabina DJ')
    pista = coleccion('04  •  Pista de baile')
    cam = scene.camera
    cam.location = (.24, -4.5, 1.30)
    cam.rotation_euler = (Vector((0, 0, 1.003)) - cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens = 53
    cam.name = 'Retrato · pista central'
    cam.data.clip_end = 130
    scene.world.color = (.003, .007, .019)
    if scene.world.node_tree:
        for node in scene.world.node_tree.nodes:
            if node.type == 'BACKGROUND':
                node.inputs['Color'].default_value = (.002, .006, .021, 1)
                node.inputs['Strength'].default_value = .65
    rng = Random(6301)

    def material(nombre, color, metal=.0, rough=.45, emision=0):
        m = bpy.data.materials.new(nombre)
        m.diffuse_color = (*color, 1)
        if not m.node_tree:
            m.use_nodes = True
        p = m.node_tree.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value = (*color, 1)
        p.inputs['Roughness'].default_value = rough
        p.inputs['Metallic'].default_value = metal
        if emision:
            p.inputs['Emission Color'].default_value = (*color, 1)
            p.inputs['Emission Strength'].default_value = emision
        return m

    metal = material('Titanio • azul petróleo', (.023,.049,.074), .74, .28)
    obsidiana = material('Cerámica de carbono', (.007,.012,.025), .42, .28)
    laton = material('Latón cepillado', (.48,.218,.085), .83, .29)
    esmalte = material('Porcelana polar', (.49,.56,.62), .65, .27)
    vidrio = material('Pantalla de zafiro', (.007,.032,.052), .54, .21)
    led = material('Banda de luz • nácar', (.98,.59,.28), .19, .33, 4.8)
    hielo = material('Datos • azul glaciar', (.17,.73,1), .18,.25, 2.5)
    pulso = material('Datos • naranja', (.96,.17,.033), .13,.21, 2.2)
    piso = material('Basalto pulido', (.021,.031,.063), .59,.24)
    estrellas = material('Estrellas', (.72,.84,1), 0, .28, 4.2)

    def situar(c, nombre, objeto, mat):
        for previo in list(objeto.users_collection):
            previo.objects.unlink(objeto)
        c.objects.link(objeto)
        objeto.name = nombre
        objeto.data.materials.append(mat)
        return objeto

    # En el modo sólido, la malla de la tripulación conserva sus colores por
    # vértice y el decorado adopta el color de cada material.
    def malla(c, nombre, puntos, caras, mat):
        datos = bpy.data.meshes.new(nombre)
        datos.from_pydata(puntos, [], caras)
        datos.update()
        obj = situar(c, nombre, bpy.data.objects.new(nombre, datos), mat)
        canal = datos.color_attributes.new(name='Acabado',type='BYTE_COLOR',domain='POINT')
        canal.data.foreach_set('color', list(mat.diffuse_color)*len(puntos))
        return obj

    def caja(c,nombre,centro,tam,mat,b=.0):
        x,y,z = (a*.5 for a in tam)
        pts = [(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),
               (-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
        obj = malla(c,nombre,pts,[(0,3,2,1),(4,5,6,7),(0,1,5,4),
                                 (1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)
        obj.location = centro
        if b:
            mod = obj.modifiers.new('Borde mecanizado','BEVEL')
            mod.width = b
            mod.segments = 3
            mod.harden_normals = True
        return obj

    def arco(c,nombre,nudos,radio,mat,cerrar=False):
        linea = bpy.data.curves.new(nombre,'CURVE')
        linea.dimensions = '3D'
        linea.bevel_depth = radio
        linea.bevel_resolution = 3
        tramo = linea.splines.new('POLY')
        tramo.points.add(len(nudos)-1)
        for punto, xyz in zip(tramo.points,nudos):
            punto.co = (*xyz,1)
        tramo.use_cyclic_u = cerrar
        situar(c,nombre,bpy.data.objects.new(nombre,linea),mat)

    # Globo real con mar, relieve de continentes, nubes y limbo atmosférico.
    # Se genera en coordenadas de objeto, sin descargar ni incrustar mapas.
    globo = material('Tierra • hemisferio imaginado', (.044,.19,.52))
    tree = globo.node_tree
    nodes = tree.nodes
    nodes.clear()
    def nodo(tipo,x,y):
        nd = nodes.new('ShaderNode'+tipo)
        nd.location = (x,y)
        return nd

    def unir(a,b):
        tree.links.new(a,b)

    def gradiente(origen,colores,x,y):
        nd=nodo('ValToRGB',x,y)
        unir(origen,nd.inputs[0])
        r=nd.color_ramp
        r.elements.remove(r.elements[1])
        for i,(k,color) in enumerate(colores):
            el=r.elements.new(k) if i else r.elements[0]
            el.position=k
            el.color=(*color,1)
        return nd.outputs[0]

    def combinar(a,b,tipo,x,y):
        nd=nodo('MixRGB',x,y)
        nd.blend_type=tipo
        nd.inputs[0].default_value=1
        unir(a,nd.inputs[1])
        unir(b,nd.inputs[2])
        return nd.outputs[0]

    def ruido(escala, alto, aspereza):
        n = nodo('TexNoise',-880,alto)
        n.inputs['Scale'].default_value=escala
        n.inputs['Detail'].default_value=8
        n.inputs['Roughness'].default_value=aspereza
        n.inputs['Distortion'].default_value=.38
        return n.outputs['Fac']

    tierra = gradiente(ruido(6,250,.54),[
        (.24,(.003,.017,.068)),(.47,(.007,.066,.22)),(.512,(.016,.162,.26)),
        (.518,(.053,.106,.086)),(.57,(.017,.048,.069)),(.63,(.078,.126,.128)),
        (.73,(.41,.45,.48))],-625,250)
    nubes = gradiente(ruido(36,-50,.643),[
        (.465,(0,0,0)),(.556,(.06,.088,.12)),(.608,(.36,.48,.62)),
        (.695,(1,1,1))],-625,-50)
    planeta = combinar(tierra,nubes,'ADD',-260,160)
    fresnel = nodo('LayerWeight',-880,-390)
    fresnel.inputs['Blend'].default_value=.5
    borde = gradiente(fresnel.outputs['Facing'],[
        (.44,(0,0,0)),(.63,(.013,.065,.21)),(.834,(.06,.58,1.9)),
        (.985,(1.5,2.95,4.7)),(1,(3,5,8))],-625,-390)
    color = combinar(planeta,borde,'ADD',0,70)
    em = nodo('Emission',205,70)
    unir(color,em.inputs[0])
    unir(em.outputs[0],nodo('OutputMaterial',438,70).inputs['Surface'])
    bpy.ops.mesh.primitive_uv_sphere_add(segments=192, ring_count=96,radius=12,location=(3.7,23,-8.4))
    tierra_obj = situar(entorno, 'Tierra • océano y atmósfera',bpy.context.object,globo)
    from mathutils.noise import noise
    def colores_solidos(objeto, color):
        datos = objeto.data
        atributo = datos.color_attributes.new(name='Vista de trabajo',type='BYTE_COLOR',domain='POINT')
        for v in datos.vertices:
            atributo.data[v.index].color=(*color(v.co.normalized()),1)
        for f in datos.polygons:
            f.use_smooth=True
    def mapa_planeta(n):
        tierra = noise(n*4.2) > .14
        cubierta = max(0, noise(n*17.8)+.42*noise(n*47.2))
        rgb=(.084,.136,.138) if tierra else (.012,.09,.243)
        return tuple(min(1,x+1.23*max(0, cubierta-.12)) for x in rgb)
    colores_solidos(tierra_obj, mapa_planeta)
    tierra_obj.visible_shadow=False
    # Silueta de un satélite pequeño sobre la línea azul. Las dos esferas
    # permanecen físicamente fuera del casco incluso al girar la cámara.
    luna=material('Satélite • basalto frío',(.07,.13,.19),.12,.74)
    luna_shader=luna.node_tree.nodes.get('Principled BSDF')
    capa=luna.node_tree.nodes.new('ShaderNodeLayerWeight')
    arco_luz=luna.node_tree.nodes.new('ShaderNodeValToRGB')
    capa.location=(-785,-313)
    arco_luz.location=(-536,-313)
    grad=arco_luz.color_ramp
    grad.elements[0].position=.32
    grad.elements[0].color=(.004,.013,.026,1)
    grad.elements[1].position=.98
    grad.elements[1].color=(.79,.86,1.28,1)
    luna.node_tree.links.new(capa.outputs['Facing'],arco_luz.inputs[0])
    luna.node_tree.links.new(arco_luz.outputs[0],luna_shader.inputs['Emission Color'])
    luna_shader.inputs['Emission Strength'].default_value=.91
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=36,radius=.415,location=(2.41,14,3.72))
    satelite=situar(entorno,'Satélite natural',bpy.context.object,luna)
    colores_solidos(satelite,lambda n:(.16,.27,.41))
    satelite.visible_shadow=False
    # Estrellas y ventanal comparten el eje +Y hacia el horizonte.
    puntos,caras=[],[]
    for _ in range(1850):
        x,y,z = rng.uniform(-21,21),rng.uniform(40,54),rng.uniform(-8,17)
        r = .011+.042*rng.random()**5
        j = len(puntos)
        puntos.extend([(x-r,y,z),(x,y,z-r),(x+r,y,z),(x,y,z+r)])
        caras.append((j,j+1,j+2,j+3))
    malla(entorno,'Bóveda estelar',puntos,caras,estrellas)
    # Costillas de aluminio con retornos curvos en las esquinas.
    for largo,alto,y,r,mat in [(2.04,1.38,2.77,.14,metal),(2.02,1.36,2.67,.049,laton),
                                (1.946,1.29,2.62,.017,led),(1.907,1.249,2.655,.031,obsidiana),
                                (1.87,1.222,2.69,.006,esmalte)]:
        perfil=[]
        for i in range(224):
            a=2*pi*i/224
            x,z=cos(a),sin(a)
            perfil.append((largo*abs(x)**.31*(1 if x>0 else -1),y,
                           1.505+alto*abs(z)**.31*(1 if z>0 else -1)))
        arco(puente,'Marco del ventanal',perfil,r,mat,True)
    caja(puente,'Dintel acorazado',(0,2.9,3.28),(8,.56,1.02),metal,.088)
    caja(puente,'Aislamiento inferior',(0,2.9,.245),(8,.42,.62),metal,.06)
    caja(puente,'Pasamanos',(0,2.6,.56),(5,.2,.066),laton,.022)
    caja(puente,'Luz bajo el cristal',(0,2.5,.55),(5,.011,.009),led)
    placa=bpy.data.curves.new('Nombre de la estación','FONT')
    placa.body='SILICON BAILE'
    placa.size=.133
    placa.space_character=1.25
    placa.align_x='CENTER'
    placa.align_y='CENTER'
    placa.extrude=.005
    nombre=situar(puente,'Marca de la estación',bpy.data.objects.new('Silicon Baile',placa),led)
    nombre.rotation_euler.x=pi/2
    nombre.location=(-.135,2.604,3.027)
    for s in (-1,1):
        caja(puente,'Panel lateral',(s*2.87,2.73,1.49),(1.67,.53,3.28),obsidiana,.09)
        for i in range(7):
            x=s*(2.14+i*.067)
            caja(puente,'Aleta térmica',(x,2.34,1.51),(.041,.28,3.1),laton if i%3==1 else metal,.009)
        caja(puente,'Montante',(s*1.59,2.86,1.48),(.073,.09,2.5),metal,.018)
        caja(puente,'Canto satinado',(s*1.564,2.804,1.46),(.009,.016,2.43),esmalte)
        # Cabinas independientes a ambos lados del corredor de embarque.
        x=s*1.37
        caja(sonido,'Bastidor de mezcla',(x,1.83,.396),(1.1,.76,.89),metal,.07)
        caja(sonido,'Base retranqueada',(x,1.81,.19),(1.19,.74,.18),laton,.035)
        caja(sonido,'Bandeja flotante',(x,1.79,.86),(1.29,.98,.12),obsidiana,.03)
        caja(sonido,'Luz de consola',(x,1.297,.85),(1.22,.011,.009),led)
        caja(sonido,'Pantalla de análisis',(x,2.112,1.12),(1.06,.096,.405),obsidiana,.023)
        caja(sonido,'Cristal del monitor',(x,2.058,1.12),(.995,.014,.358),vidrio)
        for i in range(42):
            h=(.012+.22*rng.random()**1.7)*(.56+.44*sin(.48*i)**2)
            caja(sonido,'Espectro esculpido',(x-.45+.022*i,2.044,1.119),(.011,.006,h),hielo if i<24 else led)
        for z,r,mat in [(.942,.226,laton),(.96,.217,obsidiana),(.971,.073,esmalte)]:
            bpy.ops.mesh.primitive_cylinder_add(vertices=56,radius=r,depth=.018,location=(x,1.65,z))
            situar(sonido,'Plato de mezcla',bpy.context.object,mat)
        for i in range(5):
            for j in range(2):
                caja(sonido,'Pad',(x-s*(.32+j*.075),1.463+i*.081,.938),(.053,.056,.031),
                     hielo if j==0 else pulso if i==3 else laton,.006)
        for i in range(12):
            caja(sonido,'Rejilla de amplificador',(x-.423+.077*i,1.444,.54),(.023,.036,.399),obsidiana,.007)
    # Pavimento y carriles grabados, en contacto con el plano de apoyo del traje.
    caja(pista,'Pavimento',(0,0,-.094),(11,8,.18),piso,.025)
    for r,t,mat in [(1.007,.005,laton),(1.026,.005,led),(1.057,.003,hielo),
                    (1.47,.015,metal),(1.486,.004,laton),(1.831,.006,hielo)]:
        arco(pista,'Canal orbital',[(r*cos(i*pi/120),r*sin(i*pi/120),-.003) for i in range(240)],t,mat,True)
    for j in range(64):
        a=j*pi/32
        arco(pista,'División de cubierta',[(r*cos(a),r*sin(a),-.002) for r in (1.075,1.157 if j%4==0 else 1.108)],
             .004,led if j%4==0 else laton)

    # Las luces hero del plató se mantienen. El exterior no participa en el
    # muestreo directo del interior, para contener el ruido de Cycles.
    for obj in entorno.objects:
        obj.visible_diffuse=False
    scene['Plató']='Ventanal orbital · vista ficticia de la Tierra. Escenario para la revisión de Silicon Baile.'
