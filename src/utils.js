// src/utils.js

/**
 * Linear interpolation
 */
export function lerp(start, end, t) {
    return start * (1 - t) + end * t;
}

// PATCH: Add new utility functions

/**
 * Clamps a value between 0 and 1.
 * @param {number} value The input number.
 * @returns {number} The clamped number.
 */
export function clamp01(value) {
    return Math.max(0, Math.min(1, value));
}

/**
 * Smoothly interpolates a value towards a target.
 * @param {number} current The current value.
 * @param {number} target The target value.
 * @param {number} factor The interpolation factor (per frame).
 * @returns {number} The new interpolated value.
 */
export function smoothTo(current, target, factor) {
    return lerp(current, target, factor);
}

/**
 * Interpolates hue values (0-360) considering wraparound.
 * @param {number} h1 Start hue.
 * @param {number} h2 End hue.
 * @param {number} t Interpolation factor.
 * @returns {number} The interpolated hue.
 */
export function lerpH(h1, h2, t) {
    const d = h2 - h1;
    let newH;
    if (d > 180) {
        newH = h1 + (d - 360) * t;
    } else if (d < -180) {
        newH = h1 + (d + 360) * t;
    } else {
        newH = h1 + d * t;
    }
    return (newH + 360) % 360;
}

/**
 * cubic easing out function.
 * @param {number} t The input value (0-1).
 * @returns {number} The eased value.
 */
export function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}
