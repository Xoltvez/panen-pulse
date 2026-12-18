import * as THREE from "three";

// Bend above the soil in instance space. All parts share the same gust field,
// so the fruit, stems and leaves move together while roots stay anchored.
export function createGardenWind() {
  const time = { value: 0 };
  const strength = { value: 1 };
  function attach(mesh: THREE.InstancedMesh, flutter = 0) {
    const source = `
      uniform float ppTime;
      uniform float ppStrength;
      vec3 ppBend(vec3 p) {
        float h = max(0.0, p.y - 0.32);
        float phase = ppTime * 1.45 + p.x * 0.65 + p.z * 0.38;
        float gust = sin(phase) * 0.65 + sin(phase * 0.47 + 1.7) * 0.35;
        float bend = (0.022 + 0.026 * gust) * h * h * ppStrength;
        p.x += bend;
        p.z += bend * 0.42;
        p.y += sin(ppTime * 4.2 + p.x * 8.0 + p.z * 6.0) * ${flutter.toFixed(4)} * min(h, 1.0) * ppStrength;
        return p;
      }
    `;
    const patch = (material: THREE.Material) => {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.ppTime = time;
        shader.uniforms.ppStrength = strength;
        shader.vertexShader =
          source +
          shader.vertexShader
            .replace(
              "#include <project_vertex>",
              THREE.ShaderChunk.project_vertex.replace(
                "mvPosition = instanceMatrix * mvPosition;",
                "mvPosition = instanceMatrix * mvPosition; mvPosition.xyz = ppBend(mvPosition.xyz);",
              ),
            )
            .replace(
              "#include <worldpos_vertex>",
              THREE.ShaderChunk.worldpos_vertex.replace(
                "worldPosition = instanceMatrix * worldPosition;",
                "worldPosition = instanceMatrix * worldPosition; worldPosition.xyz = ppBend(worldPosition.xyz);",
              ),
            );
      };
      material.customProgramCacheKey = () => "garden-wind-" + flutter;
      material.needsUpdate = true;
    };
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
    mesh.material = mat;
    patch(mat);
    const depth = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: mat.map,
      alphaTest: mat.alphaTest,
      side: mat.side,
    });
    patch(depth);
    mesh.customDepthMaterial = depth;
    mat.addEventListener("dispose", () => depth.dispose());
    // The displacement is small, but an expanded bound prevents edge clipping.
    mesh.frustumCulled = false;
  }
  return { time, strength, attach };
}
