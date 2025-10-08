import './style.css'
import * as THREE from 'three';
import { initSystemStats, getSystemStats, updatePerformanceStats } from './sensors';
import { createScene, updateScene } from './scene';

// --- Initialization ---
initSystemStats();
// PATCH: Destructure stars and composer from createScene result
const { renderer, scene, camera, sphere, stars, composer } = createScene();
document.body.appendChild(renderer.domElement);

// --- HUD Setup (unchanged) ---
const hud = {
    time: document.getElementById('hud-time'),
    fps: document.getElementById('hud-fps'),
    stabilityBar: document.getElementById('hud-stability-bar'),
    memory: document.getElementById('hud-memory'),
    memoryBar: document.getElementById('hud-memory-bar'),
    batteryStatus: document.getElementById('hud-battery-status'),
    batteryBar: document.getElementById('hud-battery-bar'),
    networkStatus: document.getElementById('hud-network-status'),
    latency: document.getElementById('hud-latency'),
};

// --- Main Loop ---
const clock = new THREE.Clock();

function animate() {
	requestAnimationFrame( animate );

    const delta = clock.getDelta();
    const time = clock.getElapsedTime();
    
    updatePerformanceStats(delta);
    const stats = getSystemStats();
    
    // PATCH: Pass stars AND scene to updateScene
    updateScene({ delta, time, stats, camera, sphere, stars, scene });

    // --- HUD Update (unchanged) ---
    hud.time.textContent = `${String(stats.koreaHour).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;
    hud.fps.textContent = `${stats.fps} FPS`;
    hud.stabilityBar.style.width = `${stats.fpsStability * 100}%`;
    const memoryPercent = stats.memoryUsed * 100;
    hud.memory.textContent = `${memoryPercent.toFixed(1)} %`;
    hud.memoryBar.style.width = `${memoryPercent}%`;
    const batteryPercent = stats.batteryLevel * 100;
    hud.batteryStatus.textContent = `${batteryPercent.toFixed(0)} % ${stats.isCharging ? '⚡' : ''}`;
    hud.batteryBar.style.width = `${batteryPercent}%`;
    if (stats.isCharging) {
        hud.batteryStatus.classList.add('charging');
        hud.batteryBar.classList.add('charging');
    } else {
        hud.batteryStatus.classList.remove('charging');
        hud.batteryBar.classList.remove('charging');
    }
    if (stats.isOnline) {
        hud.networkStatus.textContent = 'ONLINE';
        hud.networkStatus.classList.remove('offline');
        hud.latency.textContent = stats.latency === null ? '--- MS' : `${stats.latency} MS`;
    } else {
        hud.networkStatus.textContent = 'OFFLINE';
        hud.networkStatus.classList.add('offline');
        hud.latency.textContent = '--- MS';
    }

    // PATCH: Use composer to render the scene with bloom
    composer.render();
}

animate();
