// src/sensors.js

const stats = {
    // Battery
    batteryLevel: 1.0,      // PATCH: Fallback to 1.0
    isCharging: false,      // PATCH: Fallback to false
    // Network
    isOnline: true,
    latency: null,          // in ms
    // Performance
    fps: 60,                // PATCH: Fallback to 60
    fpsStability: 1,        // PATCH: Fallback to 1 (1 = stable, 0 = unstable)
    // Memory
    memoryUsed: 0.25,       // PATCH: Fallback to 0.25
    // Time (KST)
    koreaHour: 0,
    // PATCH: Add overload value
    overload: 0.25,
};

// --- Battery ---
async function initBatterySensor() {
    if ('getBattery' in navigator) {
        try {
            const battery = await navigator.getBattery();
            stats.batteryLevel = battery.level;
            stats.isCharging = battery.charging;

            battery.addEventListener('levelchange', () => stats.batteryLevel = battery.level);
            battery.addEventListener('chargingchange', () => stats.isCharging = battery.charging);
        } catch (error) {
            console.error("Could not get battery status. Using fallback.", error);
        }
    } else {
        console.warn("Battery Status API not supported. Using fallback.");
    }
}

// --- Network ---
const latencyHistory = [];
const LATENCY_AVG_COUNT = 3; // PATCH: average over 3 pings

async function updateLatency() {
    const startTime = performance.now();
    try {
        const response = await fetch(`/dummy.bin?t=${Date.now()}`, { cache: 'no-store' });
        if (!response.ok) throw new Error('Network response was not ok.');
        await response.blob();
        const endTime = performance.now();
        const currentLatency = endTime - startTime;

        latencyHistory.push(currentLatency);
        if (latencyHistory.length > LATENCY_AVG_COUNT) latencyHistory.shift();
        
        const avgLatency = latencyHistory.reduce((a, b) => a + b, 0) / latencyHistory.length;
        stats.latency = Math.round(avgLatency);
    } catch (error) {
        stats.latency = null;
    }
}

function initNetworkSensor() {
    stats.isOnline = navigator.onLine;
    window.addEventListener('online', () => stats.isOnline = true);
    window.addEventListener('offline', () => stats.isOnline = false);

    if (stats.isOnline) updateLatency();
    setInterval(() => {
        if (stats.isOnline) updateLatency();
    }, 5000);
}

// --- Memory ---
function initMemorySensor() {
    if ('memory' in performance) {
        setInterval(() => {
            const mem = performance.memory;
            if (mem.jsHeapSizeLimit > 0) {
                stats.memoryUsed = mem.usedJSHeapSize / mem.jsHeapSizeLimit;
            }
        }, 1000);
    } else {
        console.warn("Performance Memory API not supported. Using fallback.");
    }
}

// --- Frame Stability ---
const frameDeltas = [];
const FPS_STABILITY_SAMPLES = 120; // Approx 2 seconds

export function updatePerformanceStats(delta) { // delta in seconds
    stats.fps = isFinite(1 / delta) ? Math.round(1 / delta) : 0;
    
    const deltaMs = delta * 1000;
    frameDeltas.push(deltaMs);
    if (frameDeltas.length > FPS_STABILITY_SAMPLES) frameDeltas.shift();

    if (frameDeltas.length > 1) {
        const mean = frameDeltas.reduce((a, b) => a + b, 0) / frameDeltas.length;
        const variance = frameDeltas.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / frameDeltas.length;
        const stdDev = Math.sqrt(variance);
        
        // PATCH: Normalize stability. 1 = perfectly stable, 0 = very unstable (std dev > 10ms)
        const normalizedInstability = Math.min(stdDev / 10, 1);
        stats.fpsStability = 1.0 - normalizedInstability;

    } else {
        stats.fpsStability = 1.0;
    }
}

// --- Time ---
function initTimeSensor() {
    const updateKST = () => {
        const now = new Date();
        const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
        const kstDate = new Date(utc + (9 * 3600000));
        stats.koreaHour = kstDate.getHours();
    };
    updateKST();
    setInterval(updateKST, 60 * 1000);
}

// PATCH: This is a simplified version of the final edit.
// I will create a mockStats object inside initSystemStats and have __debug__ methods update it.
// Then, in getSystemStats, I will check if a mock value exists and use it.
// This is safer than directly manipulating the stats object from the window.
let mockStats = {};

// --- Public API ---
export function initSystemStats() {
    initBatterySensor();
    initNetworkSensor();
    initMemorySensor();
    initTimeSensor();
    console.log('System stats monitoring initialized.');
    
    // PATCH: Add debug triggers for testing
    mockStats = {
        batteryLevel: null,
        memoryUsed: null,
        fpsStability: null,
        latency: null,
    };

    window.__debug__ = {
        setBattery: (x) => mockStats.batteryLevel = Math.max(0, Math.min(1, x)),
        setMemory: (x) => mockStats.memoryUsed = Math.max(0, Math.min(1, x)),
        setFPSStability: (x) => mockStats.fpsStability = Math.max(0, Math.min(1, x)),
        setLatency: (ms) => mockStats.latency = ms,
        reset: () => {
            mockStats.batteryLevel = null;
            mockStats.memoryUsed = null;
            mockStats.fpsStability = null;
            mockStats.latency = null;
            console.log('Debug stats reset.');
        }
    };
    console.log('Debug triggers enabled: window.__debug__.setBattery(0.5), .setMemory(0.8), etc.');
}

export function getSystemStats() {
    // PATCH: Calculate and include overload value
    stats.overload = Math.max(stats.memoryUsed, 1 - stats.fpsStability);
    
    // PATCH: Prioritize debug values if they are set
    const finalStats = {
        ...stats,
        batteryLevel: mockStats.batteryLevel ?? stats.batteryLevel,
        memoryUsed: mockStats.memoryUsed ?? stats.memoryUsed,
        fpsStability: mockStats.fpsStability ?? stats.fpsStability,
        latency: mockStats.latency ?? stats.latency,
    };
    
    // Recalculate overload if debug values are present
    if (mockStats.memoryUsed !== null || mockStats.fpsStability !== null) {
        finalStats.overload = Math.max(finalStats.memoryUsed, 1 - finalStats.fpsStability);
    }

    return finalStats;
}
