import * as THREE from './vendor/three.module.js';

function turnaroundGeometry(buffer) {
  const [vertexCount, indexCount] = new Uint32Array(buffer, 0, 2);
  const vertices = new Float32Array(buffer, 8, vertexCount * 3);
  const indices = new Uint32Array(buffer, 8 + vertices.byteLength, indexCount);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  return geometry;
}

function marbleMaterial(atlas, viewingDirection) {
  const material = new THREE.MeshStandardMaterial({map: atlas, color: '#f0e4d5', roughness: .84});
  // Blend orthographic projections as the camera moves between the four views.
  // The reference alpha preserves thin features at each cardinal angle.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.carvingView = {value: viewingDirection};
    shader.vertexShader = 'varying vec3 vCarvingPosition; varying vec3 vCarvingNormal;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vCarvingPosition = position;
      vCarvingNormal = normal;
    `);
    shader.fragmentShader = `
      varying vec3 vCarvingPosition;
      varying vec3 vCarvingNormal;
      uniform vec3 carvingView;
      vec4 carvedView(sampler2D atlas, float column, float projectedX, float height) {
        float u = clamp(0.5 + projectedX * (219.0 / 480.0), 0.002, 0.998);
        float v = clamp(0.5 + height * (219.0 / 720.0), 0.002, 0.998);
        return texture2D(atlas, vec2((column + u) * 0.25, v));
      }
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 carvingNormal = normalize(vCarvingNormal);
      vec3 carvingPoint = vCarvingPosition;
      vec4 front = carvedView(map, 0.0, carvingPoint.x, carvingPoint.y);
      vec4 right = carvedView(map, 1.0, -carvingPoint.z, carvingPoint.y);
      vec4 back = carvedView(map, 2.0, -carvingPoint.x, carvingPoint.y);
      vec4 left = carvedView(map, 3.0, carvingPoint.z, carvingPoint.y);
      vec4 facing = max(vec4(carvingView.z, carvingView.x, -carvingView.z, -carvingView.x), vec4(0.0));
      vec4 directions = pow(facing, vec4(5.0));
      vec4 coverage = vec4(front.a, right.a, back.a, left.a);
      float alignment = max(max(facing.x, facing.y), max(facing.z, facing.w));
      float silhouette = dot(directions, coverage) / dot(directions, vec4(1.0));
      if (mix(1.0, silhouette, smoothstep(0.79, 0.98, alignment)) < 0.24) discard;
      vec4 normalFacing = max(vec4(carvingNormal.z, carvingNormal.x, -carvingNormal.z, -carvingNormal.x), vec4(0.0));
      vec4 weights = (directions + 0.045 * pow(normalFacing, vec4(3.0))) * coverage;
      float sumWeights = dot(weights, vec4(1.0));
      if (sumWeights > 0.0001) {
        vec3 marble = (front.rgb * weights.x + right.rgb * weights.y + back.rgb * weights.z + left.rgb * weights.w) / sumWeights;
        diffuseColor.rgb *= mix(vec3(0.75), marble, 0.88);
      } else {
        diffuseColor.rgb *= vec3(0.75);
      }
    `);
  };
  return material;
}

export async function mountJustice(frame) {
  const loader = new THREE.TextureLoader();
  const [atlas, buffer] = await Promise.all([
    loader.loadAsync(frame.dataset.turnaround),
    fetch(frame.dataset.mesh).then((response) => {
      if (!response.ok) throw new Error('Model unavailable');
      return response.arrayBuffer();
    })
  ]);
  atlas.colorSpace = THREE.SRGBColorSpace;
  const renderer = new THREE.WebGLRenderer({alpha: true, antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.55));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  frame.append(renderer.domElement);

  const scene = new THREE.Scene();
  const viewingDirection = new THREE.Vector3(0, 0, 1);
  const model = new THREE.Mesh(turnaroundGeometry(buffer), marbleMaterial(atlas, viewingDirection));
  scene.add(model, new THREE.HemisphereLight('#fff3e4', '#bca9a1', 2.18));
  const studio = new THREE.DirectionalLight('#fff5e9', 1.65);
  studio.position.set(3, 5, 5);
  const rim = new THREE.DirectionalLight('#e8d1b7', 1.05);
  rim.position.set(-3, 2, -4);
  scene.add(studio, rim);
  const camera = new THREE.OrthographicCamera(-1, 1, 1.66, -1.66, .1, 20);
  camera.position.z = 6;

  function draw() {
    if (frame.clientHeight && frame.clientWidth) renderer.render(scene, camera);
  }

  function resize() {
    const {clientWidth: width, clientHeight: height} = frame;
    if (!width || !height) return;
    const aspect = width / height;
    const vertical = Math.max(1.66, 1.08 / aspect);
    camera.left = -vertical * aspect;
    camera.right = vertical * aspect;
    camera.top = vertical;
    camera.bottom = -vertical;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  }

  new ResizeObserver(resize).observe(frame);
  resize();
  frame.dataset.model = '';
  renderer.domElement.addEventListener('webglcontextlost', () => { delete frame.dataset.model; });
  renderer.domElement.addEventListener('webglcontextrestored', () => { frame.dataset.model = ''; draw(); });
  return (angle) => {
    model.rotation.y = THREE.MathUtils.degToRad(angle);
    viewingDirection.set(-Math.sin(model.rotation.y), 0, Math.cos(model.rotation.y));
    draw();
  };
}
