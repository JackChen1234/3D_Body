import * as THREE from 'three';

/**
 * 递归释放 Object3D 子树下的所有 BufferGeometry 与 Material 资源，避免 WebGL 显存泄漏。
 */
export function disposeObject3D(root: THREE.Object3D | null | undefined): void {
  if (!root) return;
  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      const geo = obj.geometry;
      if (geo && !disposedGeometries.has(geo)) {
        disposedGeometries.add(geo);
        geo.dispose();
      }
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) {
          if (m && !disposedMaterials.has(m)) {
            disposedMaterials.add(m);
            m.dispose();
          }
        }
      } else if (mat && !disposedMaterials.has(mat)) {
        disposedMaterials.add(mat);
        mat.dispose();
      }
    }
  });
}
