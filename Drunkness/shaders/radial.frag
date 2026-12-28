// https://www.shadertoy.com/view/XsfSDs
#pragma header

uniform float blur;
uniform vec2 center;

// warp (previously a separate pass)
uniform bool warpEnabled;
uniform float warpStrength;

// darkenbutlights (previously a separate pass)
uniform bool darkenEnabled;
uniform vec4 darkenTint;
uniform float darkenThreshold;
uniform float darkenGradientY;
uniform float darkenGradientHeight;
uniform float darkenStrength;

const int nsamples = 6;

vec2 applyWarp(vec2 uv) {
    if (!warpEnabled) return uv;
    vec2 st = uv - 0.5;
    float uvD = dot(st, st);
    return 0.5 + st * (1.0 - warpStrength * uvD);
}

vec4 sampleScene(vec2 uv) {
    return flixel_texture2D(bitmap, applyWarp(uv));
}

vec4 darkenColor(vec4 col) {
    if (col.a == 0.0) discard;
    if (darkenStrength != 0.0) {
        float shadowBrightness = dot(darkenTint.rgb, vec3(0.2126, 0.7152, 0.0722));
        float b = (dot(col.rgb, vec3(0.2126, 0.7152, 0.0722)) * (1.0 + shadowBrightness)) + darkenThreshold - shadowBrightness;
        vec3 c = mix(mix(col.rgb, min(darkenTint.rgb, col.rgb), darkenTint.a), col.rgb, min(pow(b, 1.0 + darkenStrength) - darkenThreshold, 1.0));
        col.rgb = mix(col.rgb, c, min(mix(0.0, darkenStrength, min(max((openfl_TextureCoordv.y - darkenGradientY) / darkenGradientHeight, 0.0), 1.0)), 1.0));
    }
    return col;
}

void main()
{
	vec2 uv = openfl_TextureCoordv;
    uv -= center;

    vec4 color = sampleScene(openfl_TextureCoordv);
    if (blur <= 0.0) {
        if (darkenEnabled) color = darkenColor(color);
        gl_FragColor = color;
        return;
    }

    float precompute = blur * (1.0 / float(nsamples - 1));
    for(int i = 1; i < nsamples; i++) {
        float scale = 1.0 + (float(i)* precompute);
        color += sampleScene(uv * scale + center);
    }
    color /= float(nsamples);

    if (darkenEnabled) color = darkenColor(color);
	gl_FragColor = color;
}
