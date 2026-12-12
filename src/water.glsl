// Adapted from Başak Özsoy’s flooded-square.glsl (MIT). See public/licenses.
const float FS_TAU = 6.28318530717959;
// PCG-style 1D integer hash.
uint fs_pcgHash(uint v) {
    uint state = v * 747796405u + 2891336453u;
    uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
    return (word >> 22u) ^ word;
}
// 3D integer hash, three decorrelated outputs.
uvec3 fs_pcg3d(uvec3 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    v ^= v >> 16u;
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    return v;
}
// Map a uint to [0,1) using the top 24 bits, so the result can never round up to 1.0.
float fs_uintToUnit(uint h) { return float(h >> 8u) * (1.0 / 16777216.0); }
vec2 fs_uintToUnit(uvec2 h) { return vec2(h >> 8u) * (1.0 / 16777216.0); }
vec3 fs_uintToUnit(uvec3 h) { return vec3(h >> 8u) * (1.0 / 16777216.0); }
vec4 fs_uintToUnit(uvec4 h) { return vec4(h >> 8u) * (1.0 / 16777216.0); }
// Random float in [0,1) for an integer-valued 2D input.
float fs_hash12(vec2 p) {
    uvec2 q = uvec2(ivec2(floor(p)));
    return fs_uintToUnit(fs_pcgHash(q.x + fs_pcgHash(q.y)));
}
// Random vec3 in [0,1)^3 for an integer-valued 3D input.
vec3 fs_hash33(vec3 p) { return fs_uintToUnit(fs_pcg3d(uvec3(ivec3(floor(p))))); }

// --- noise.glsl: FBM_MAX_OCTAVES, quinticFade, quinticFadeDeriv, latticeGradient, gradientNoiseD, gradientNoise, latticeGradDot, fbm ---
// Quintic fade 6t^5 - 15t^4 + 10t^3: C2-continuous interpolation weights for lattice noise.
vec2 fs_quinticFade(vec2 f) { return f * f * f * (f * (f * 6.0 - 15.0) + 10.0); }
vec3 fs_quinticFade(vec3 f) { return f * f * f * (f * (f * 6.0 - 15.0) + 10.0); }
// Derivative of quinticFade: 30 t^2 (t - 1)^2.
vec2 fs_quinticFadeDeriv(vec2 f) { return 30.0 * f * f * (f * (f - 2.0) + 1.0); }
vec3 fs_quinticFadeDeriv(vec3 f) { return 30.0 * f * f * (f * (f - 2.0) + 1.0); }
// Unit gradient for a 2D lattice point.
vec2 fs_latticeGradient(vec2 cell) {
    float a = FS_TAU * fs_hash12(cell);
    return vec2(cos(a), sin(a));
}
// 2D gradient (Perlin-style) noise with analytic derivatives. Returns vec3(value, d/dx, d/dy). Gradient noise has less grid-aligned blockiness than value noise. Prefer it for fBm.
vec3 fs_gradientNoiseD(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = fs_quinticFade(f), du = fs_quinticFadeDeriv(f);
    vec2 ga = fs_latticeGradient(i);
    vec2 gb = fs_latticeGradient(i + vec2(1.0, 0.0));
    vec2 gc = fs_latticeGradient(i + vec2(0.0, 1.0));
    vec2 gd = fs_latticeGradient(i + vec2(1.0, 1.0));
    float va = dot(ga, f);
    float vb = dot(gb, f - vec2(1.0, 0.0));
    float vc = dot(gc, f - vec2(0.0, 1.0));
    float vd = dot(gd, f - vec2(1.0, 1.0));
    float k = va - vb - vc + vd;
    float value = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k;
    vec2 deriv = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd)
               + du * (vec2(vb - va, vc - va) + u.yx * k);
    return vec3(value, deriv);
}
// 2D gradient noise.
float fs_gradientNoise(vec2 p) { return fs_gradientNoiseD(p).x; }
// Dot product of a hashed 3D gradient with the offset to its lattice corner.
float fs_latticeGradDot(vec3 cell, vec3 corner, vec3 f) {
    vec3 g = fs_hash33(cell + corner) * 2.0 - 1.0;
    return dot(g, f - corner);
}
// 3D gradient noise.
float fs_gradientNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    vec3 u = fs_quinticFade(f);
    return mix(mix(mix(fs_latticeGradDot(i, vec3(0, 0, 0), f), fs_latticeGradDot(i, vec3(1, 0, 0), f), u.x),
                   mix(fs_latticeGradDot(i, vec3(0, 1, 0), f), fs_latticeGradDot(i, vec3(1, 1, 0), f), u.x), u.y),
               mix(mix(fs_latticeGradDot(i, vec3(0, 0, 1), f), fs_latticeGradDot(i, vec3(1, 0, 1), f), u.x),
                   mix(fs_latticeGradDot(i, vec3(0, 1, 1), f), fs_latticeGradDot(i, vec3(1, 1, 1), f), u.x), u.y), u.z);
}
// 3D gradient noise with analytic derivatives. Returns vec4(value, d/dx, d/dy, d/dz); value equals gradientNoise(p). The trilinear blend is expanded as a polynomial in the fade weights, so the gradient is the same blend of the corner gradients plus the chain-rule term of the fade.
vec4 fs_gradientNoiseD(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    vec3 u = fs_quinticFade(f), du = fs_quinticFadeDeriv(f);
    vec3 g000 = fs_hash33(i) * 2.0 - 1.0;
    vec3 g100 = fs_hash33(i + vec3(1, 0, 0)) * 2.0 - 1.0;
    vec3 g010 = fs_hash33(i + vec3(0, 1, 0)) * 2.0 - 1.0;
    vec3 g110 = fs_hash33(i + vec3(1, 1, 0)) * 2.0 - 1.0;
    vec3 g001 = fs_hash33(i + vec3(0, 0, 1)) * 2.0 - 1.0;
    vec3 g101 = fs_hash33(i + vec3(1, 0, 1)) * 2.0 - 1.0;
    vec3 g011 = fs_hash33(i + vec3(0, 1, 1)) * 2.0 - 1.0;
    vec3 g111 = fs_hash33(i + vec3(1, 1, 1)) * 2.0 - 1.0;
    float v000 = dot(g000, f);
    float v100 = dot(g100, f - vec3(1, 0, 0));
    float v010 = dot(g010, f - vec3(0, 1, 0));
    float v110 = dot(g110, f - vec3(1, 1, 0));
    float v001 = dot(g001, f - vec3(0, 0, 1));
    float v101 = dot(g101, f - vec3(1, 0, 1));
    float v011 = dot(g011, f - vec3(0, 1, 1));
    float v111 = dot(g111, f - vec3(1, 1, 1));
    // value = v000 + kx u.x + ky u.y + kz u.z + kxy u.x u.y + kyz u.y u.z + kzx u.z u.x + kxyz u.x u.y u.z
    float kx = v100 - v000, ky = v010 - v000, kz = v001 - v000;
    float kxy = v000 - v100 - v010 + v110;
    float kyz = v000 - v010 - v001 + v011;
    float kzx = v000 - v100 - v001 + v101;
    float kxyz = -v000 + v100 + v010 - v110 + v001 - v101 - v011 + v111;
    float value = v000 + kx * u.x + ky * u.y + kz * u.z
                + kxy * u.x * u.y + kyz * u.y * u.z + kzx * u.z * u.x + kxyz * u.x * u.y * u.z;
    vec3 grad = g000 + (g100 - g000) * u.x + (g010 - g000) * u.y + (g001 - g000) * u.z
              + (g000 - g100 - g010 + g110) * u.x * u.y
              + (g000 - g010 - g001 + g011) * u.y * u.z
              + (g000 - g100 - g001 + g101) * u.z * u.x
              + (-g000 + g100 + g010 - g110 + g001 - g101 - g011 + g111) * u.x * u.y * u.z
              + du * vec3(kx + kxy * u.y + kzx * u.z + kxyz * u.y * u.z,
                          ky + kxy * u.x + kyz * u.z + kxyz * u.x * u.z,
                          kz + kyz * u.y + kzx * u.x + kxyz * u.x * u.y);
    return vec4(value, grad);
}
const int FS_FBM_MAX_OCTAVES = 12;
// Fractional Brownian motion over 2D gradient noise. Each octave is rotated to hide lattice alignment. persistence 0.5 is the classic look (H = 1). Lower is smoother, higher is rougher.
float fs_fbm(vec2 p, int octaves, float lacunarity, float persistence) {
    const mat2 octaveRotation = mat2(0.8, 0.6, -0.6, 0.8);
    float sum = 0.0, amp = 1.0, norm = 0.0;
    for (int i = 0; i < FS_FBM_MAX_OCTAVES; i++) {
        if (i >= octaves) break;
        sum += amp * fs_gradientNoise(p);
        norm += amp;
        amp *= persistence;
        p = lacunarity * (octaveRotation * p) + vec2(17.13, -3.71);
    }
    return 1.4 * sum / norm;
}
// 2D fBm with the usual defaults (lacunarity 2.01 so octave peaks never re-align, persistence 0.5).
float fs_fbm(vec2 p, int octaves) { return fs_fbm(p, octaves, 2.01, 0.5); }
// fBm over 3D gradient noise.
float fs_fbm(vec3 p, int octaves, float lacunarity, float persistence) {
    const mat3 octaveRotation = mat3(0.00, 0.80, 0.60,
                                     -0.80, 0.36, -0.48,
                                     -0.60, -0.48, 0.64);
    float sum = 0.0, amp = 1.0, norm = 0.0;
    for (int i = 0; i < FS_FBM_MAX_OCTAVES; i++) {
        if (i >= octaves) break;
        sum += amp * fs_gradientNoise(p);
        norm += amp;
        amp *= persistence;
        p = lacunarity * (octaveRotation * p) + vec3(17.13, -3.71, 5.29);
    }
    return sum / norm;
}
vec2 fs_rippleAt(vec2 fragCoord, float d) {
    float x = (2.0 * fragCoord.x - uSize.x) / uSize.y;
    float persp = 1.0 / (0.10 + d);                                   // far water is compressed toward the line
    vec2 q = vec2(x * (2.2 + 4.5 * persp * 0.25), 3.2 * persp);
    float a = fs_gradientNoise(vec3(q * vec2(1.0, 2.6), 0.55 * uTime));
    float b = fs_gradientNoise(vec3(q * vec2(2.3, 6.0) + 9.0, 0.9 * uTime + 4.0));
    float c = fs_fbm(vec3(q * vec2(0.5, 1.4) - 3.0, 0.25 * uTime), 3, 2.01, 0.5);
    return vec2(0.6 * a + 0.3 * b, a + 0.5 * b + 0.8 * c);
}
