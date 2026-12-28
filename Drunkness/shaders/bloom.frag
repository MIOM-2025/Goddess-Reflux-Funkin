#pragma header

uniform float brightness;
uniform float directions;
uniform int quality;
uniform float size;
uniform float sampleScale;

// Adapted from the QQ-received bloom.frag logic:
// fixed 8 taps (4 diagonal directions x 2 jittered samples), no trig loops,
// soft-capped radius, screen-blended glow with a size fade.
const float SQRT_HALF = 0.7071067812;

void main(void)
{
    vec2 uv = openfl_TextureCoordv.xy;
    vec4 color = flixel_texture2D(bitmap, uv);

    float sz = abs(size);

    // No blur area, or no extra brightness: output is exactly the input.
    if (sz <= 0.000001 || brightness == 1.0)
    {
        gl_FragColor = color;
        return;
    }

    float qf = max(abs(float(quality)), 1.0);
    float totalSamples = abs(directions) * qf;
    float sampleFactor = clamp(totalSamples / 16.0, 0.5, 1.5) / max(sampleScale, 1.0);

    float cappedSize = sz / (1.0 + sz * 0.1);
    vec2 texStep = 1.0 / openfl_TextureSize.xy;
    vec2 blurOffset = texStep * 1.5;

    float minRadius = 1.0 / qf;
    float oneMinusMin = 1.0 - minRadius;
    float baseRadius = cappedSize * minRadius;
    float radiusScale = cappedSize * oneMinusMin;

    vec2 d0 = vec2(SQRT_HALF, SQRT_HALF) * texStep;
    vec2 d1 = vec2(-SQRT_HALF, SQRT_HALF) * texStep;
    vec2 d2 = vec2(-SQRT_HALF, -SQRT_HALF) * texStep;
    vec2 d3 = vec2(SQRT_HALF, -SQRT_HALF) * texStep;

    vec4 radialSum = vec4(0.0);

    vec2 p0 = uv + d0 * (baseRadius + radiusScale * 0.25);
    vec2 o0 = blurOffset * (1.0 - 0.2 * 0.0625);
    radialSum += flixel_texture2D(bitmap, p0 + o0) * 0.5;
    radialSum += flixel_texture2D(bitmap, p0 - o0) * 0.5;

    vec2 p1 = uv + d1 * (baseRadius + radiusScale * 0.50);
    vec2 o1 = blurOffset * (1.0 - 0.2 * 0.25);
    radialSum += flixel_texture2D(bitmap, p1 + vec2(-o1.x, o1.y)) * 0.5;
    radialSum += flixel_texture2D(bitmap, p1 + vec2(o1.x, -o1.y)) * 0.5;

    vec2 p2 = uv + d2 * (baseRadius + radiusScale * 0.75);
    vec2 o2 = blurOffset * (1.0 - 0.2 * 0.5625);
    radialSum += flixel_texture2D(bitmap, p2 + o2) * 0.5;
    radialSum += flixel_texture2D(bitmap, p2 - o2) * 0.5;

    vec2 p3 = uv + d3 * (baseRadius + radiusScale * 1.00);
    vec2 o3 = blurOffset * (1.0 - 0.2 * 1.0);
    radialSum += flixel_texture2D(bitmap, p3 + vec2(-o3.x, o3.y)) * 0.5;
    radialSum += flixel_texture2D(bitmap, p3 + vec2(o3.x, -o3.y)) * 0.5;

    float radialScale = 0.10 * sampleFactor;
    float fade = clamp(cappedSize, 0.0, 1.0);

    float brightnessApply = brightness;
    if (brightness < 1.5)
    {
        float t = abs(1.0 - (brightness - 1.0) * 2.0);
        brightnessApply = 1.5 * (1.0 - t);
    }
    brightnessApply = max(brightnessApply, 0.0);

    vec3 glowColor = radialSum.rgb * radialScale * brightnessApply;
    vec3 screenBlend = 1.0 - (1.0 - color.rgb) * (1.0 - glowColor);

    vec3 bloomColor = mix(color.rgb, screenBlend, fade);
    gl_FragColor = vec4(bloomColor, color.a);
}
