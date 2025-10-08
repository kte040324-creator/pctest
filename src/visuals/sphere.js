import * as THREE from 'three';
import { lerp } from '../utils';

// PATCH: The shaders and logic are updated to match the new detailed mapping.

const vertexShader = `
    uniform float uTime;
    uniform float uNoiseAmount;

    // Classic Perlin 3D Noise (snoise function)
    // ... (noise function code is unchanged)
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

    float snoise(vec3 v) {
        const vec2 C = vec2(1.0/6.0, 1.0/3.0);
        const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

        vec3 i = floor(v + dot(v, C.yyy));
        vec3 x0 = v - i + dot(i, C.xxx);

        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min(g.xyz, l.zxy);
        vec3 i2 = max(g.xyz, l.zxy);

        vec3 x1 = x0 - i1 + C.xxx;
        vec3 x2 = x0 - i2 + C.yyy;
        vec3 x3 = x0 - D.yyy;

        i = mod289(i);
        vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));

        float n_ = 0.142857142857;
        vec3 ns = n_ * D.wyz - D.xzx;

        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_);

        vec4 x = x_ * ns.x + ns.yyyy;
        vec4 y = y_ * ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);

        vec4 b0 = vec4(x.xy, y.xy);
        vec4 b1 = vec4(x.zw, y.zw);

        vec4 s0 = floor(b0) * 2.0 + 1.0;
        vec4 s1 = floor(b1) * 2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));

        vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
        vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

        vec3 p0 = vec3(a0.xy, h.x);
        vec3 p1 = vec3(a0.zw, h.y);
        vec3 p2 = vec3(a1.xy, h.z);
        vec3 p3 = vec3(a1.zw, h.w);

        vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
        p0 *= norm.x;
        p1 *= norm.y;
        p2 *= norm.z;
        p3 *= norm.w;

        vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
        m = m * m;
        return 42.0 * dot(m*m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
    }

    varying vec3 vNormal;
    varying float vNoise;

    void main() {
        vNormal = normal;
        // The noise calculation for displacement remains the same
        float displacement = snoise(normal + uTime * 0.1) * uNoiseAmount;
        vec3 newPosition = position + normal * displacement;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
    }
`;

const fragmentShader = `
    uniform vec3 uColor;
    uniform float uEmissiveIntensity;
    
    varying vec3 vNormal;
    
    void main() {
        // Basic lighting, ensuring dark areas are not completely black
        float light = dot(vNormal, normalize(vec3(0.5, 1.0, 1.0)));
        light = clamp(light, 0.2, 1.0);
        
        vec3 baseColor = uColor * light;
        
        // Emissive color is a brighter version of the base color
        vec3 emissiveColor = uColor * 1.5; 
        
        // Add the emissive glow to the base color
        vec3 finalColor = baseColor + (emissiveColor * uEmissiveIntensity);
        
        gl_FragColor = vec4(finalColor, 1.0);
    }
`;

export function createSphere() {
    const geometry = new THREE.SphereGeometry(1.5, 128, 128);
    // Use a temporary color, it will be updated immediately
    const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
            uTime: { value: 0 },
            uNoiseAmount: { value: 0.15 },
            uColor: { value: new THREE.Color('#0077ff') },
            uEmissiveIntensity: { value: 0.0 },
        }
    });
    const sphere = new THREE.Mesh(geometry, material);

    // For color interpolation
    const colorBlue = new THREE.Color(0x00aaff); // Healthy blue
    const colorRed = new THREE.Color(0xff4444); // Stressed red
    const currentColor = new THREE.Color();

    function update(delta, time, stats) {
        // Update shader time uniform for animation
        material.uniforms.uTime.value = time;

        // 1. Battery -> Color
        const targetColor = colorBlue.clone().lerpHSL(colorRed, 1.0 - stats.batteryLevel);
        currentColor.lerp(targetColor, 0.05);
        material.uniforms.uColor.value = currentColor;

        // 2. Memory -> Size
        const targetScale = 1.5 + stats.memoryUsed * 0.5;

        // 3. FPS -> Pulse
        const fpsFactor = Math.max(0, Math.min(1, (60 - stats.fps) / 45)); // 60fps=0, 15fps=1
        const pulseSpeed = lerp(1.0, 8.0, fpsFactor);
        const pulse = Math.sin(time * pulseSpeed) * 0.05;

        sphere.scale.setScalar(lerp(sphere.scale.x, targetScale + pulse, 0.1));

        // 4. FPS Stability -> Surface Noise
        const instability = 1.0 - stats.fpsStability;
        const targetNoise = lerp(0.1, 0.6, instability);
        material.uniforms.uNoiseAmount.value = lerp(material.uniforms.uNoiseAmount.value, targetNoise, 0.05);

        // 5. Charging & Latency -> Glow Flicker
        let emissiveTarget = 0.0;
        // Charging: gentle sine wave glow
        if (stats.isCharging) {
            emissiveTarget = 0.15 + Math.sin(time * 2.0) * 0.1;
        }
        // Latency: add random flicker
        if (stats.latency !== null) {
            if (stats.latency > 200) {
                emissiveTarget += Math.random() * 0.3;
            } else if (stats.latency > 80) {
                emissiveTarget += Math.random() * 0.15;
            }
        }
        material.uniforms.uEmissiveIntensity.value = lerp(
            material.uniforms.uEmissiveIntensity.value,
            emissiveTarget,
            0.1
        );
    }

    return {
        object: sphere,
        update,
    };
}
