"""Run with blender -b -t 2 -P tests/blender_assets.py for an independent GLB audit."""
import json
import math
from pathlib import Path

import bpy
from mathutils import Vector


def audit():
    root = Path(__file__).resolve().parents[1]
    # Ignore superseded procedural shells where an artist model is installed.
    assets = [p for p in (root / 'models').glob('*.glb')
              if not p.with_name(p.stem + '-source.glb').exists()]
    assets.append(root / 'r33-district.glb')
    results = {}
    for path in sorted(assets):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(path))
        objects = [o for o in bpy.context.scene.objects if o.type == 'MESH']
        bounds = [o.matrix_world @ Vector(v) for o in objects for v in o.bound_box]
        dims = [round(max(axis) - min(axis), 4) for axis in zip(*bounds)]
        faces = sum(len(o.data.polygons) for o in objects)
        materials = {m.name for o in objects for m in o.data.materials if m}
        if not (faces and materials and len(dims) == 3 and all(math.isfinite(x) and x > 0 for x in dims)):
            raise ValueError(f'Invalid shell {path.name}')
        if not (1.2 < dims[0] < 2.6 and 3.2 < dims[1] < 5.4 and 0.8 < dims[2] < 1.75):
            raise ValueError(f'Check unscaled axes for {path.name} {dims}')
        results[path.name] = dict(shell_dimensions_m=dims, faces=faces, materials=len(materials))
    return results


if __name__ == '__main__':
    print(json.dumps(audit(), indent=2))
