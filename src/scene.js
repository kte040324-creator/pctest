import * as THREE from 'three';
import { createSphere } from './visuals/sphere.js';
// PATCH: Add post-processing imports for basic bloom
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
// PATCH: Correct the import path again
import { lerp } from './utils.js';

// PATCH: Function to create stars
function createStars() {
    const starGeometry = new THREE.BufferGeometry();
    const starVertices = [];
    for (let i = 0; i < 5000; i++) {
        const x = THREE.MathUtils.randFloatSpread(200);
        const y = THREE.MathUtils.randFloatSpread(200);
        const z = THREE.MathUtils.randFloatSpread(200);
        starVertices.push(x, y, z);
    }
    starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starVertices, 3));
    const starMaterial = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.1,
        transparent: true,
        opacity: 0
    });
    return new THREE.Points(starGeometry, starMaterial);
}

export function createScene() {
    // --- Basic Setup ---
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.z = 5;

    // --- Basic Light ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
    directionalLight.position.set(5, 5, 5);
    scene.add(ambientLight, directionalLight);

    // PATCH: The createSphere function now returns the shader-based planet.
    // No changes are needed here, as the interface is the same.
    const sphere = createSphere();
    scene.add(sphere.object);
    
    // PATCH: Add stars to the scene
    const stars = createStars();
    scene.add(stars);
    
    // PATCH: Setup basic post-processing
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.7, 0.5, 0.8);
    composer.addPass(bloomPass);

    // --- Resize Listener ---
    function onResize() {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        // PATCH: Resize composer
        composer.setSize(window.innerWidth, window.innerHeight);
    }
    window.addEventListener('resize', onResize);

    // PATCH: Return stars and composer
    return { renderer, scene, camera, sphere, stars, composer };
}

// PATCH: Day/Night color constants
const DAY_BG = new THREE.Color('#1a2a3a');
const NIGHT_BG = new THREE.Color('#020308');

/**
 * The update loop for the scene.
 */
export function updateScene({ delta, time, stats, camera, sphere, stars, scene }) {
    // PATCH: Call the sphere's own update function
    sphere.update(delta, time, stats);

    // PATCH: Update day/night cycle
    const isNight = stats.koreaHour < 7 || stats.koreaHour >= 18;
    const targetBgColor = isNight ? NIGHT_BG : DAY_BG;
    scene.background.lerp(targetBgColor, 0.02);
    
    const targetStarOpacity = isNight ? 1.0 : 0.0;
    stars.material.opacity = lerp(stars.material.opacity, targetStarOpacity, 0.02);
    
    // Simple camera orbit
    camera.position.x = Math.sin(time * 0.1) * 8;
    camera.position.z = Math.cos(time * 0.1) * 8;
    camera.lookAt(sphere.object.position);
}
