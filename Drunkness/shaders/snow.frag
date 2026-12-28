// SHADER MODDED BY LUNAR (YOU CAN USE THIS FOR WHATEVER IDC!!!!!)
#pragma header

uniform float time;
uniform float dofValue;
uniform vec2 res;

uniform float cameraZoom;
uniform vec2 cameraPosition;

uniform int STARTING_LAYERS;
uniform bool flipY;

uniform vec4 snowMeltRect;
uniform bool snowMelts;

uniform bool pixely;

// (https://www.shadertoy.com/view/ldscWH)
/*
	Smooth Noise Contours
	---------------------

    Using a cheap - but effective - hack to produce antialiased-looking contour lines without the 
	need for supersampling. I had Airtight's elegant "Cartoon Fire" shader in mind when making this, 
	and have provided a link to it below. 

	I've always liked the abstract look of functional contour segments, lines, etc. There's a couple 
	of ways to produce them, depending on the look you're going for. One method involves combining
	your function value (noise, Voronoi, etc) with the "fract" function and the other involves 
	stepping the function values with the "floor" function.

    Each looks all right, except for the aliasing. You could take care of that with supersampling,
	but it's a lot of work for the GPU, so I figured there might be a way to combine the "smoothstep" 
	and "fwidth" functions to produce a smooth "fract" function. Since "x - fract(x)" is "floor(x)," 
	you'd get the "floor" function too.

	After playing around for a while, I came up with something that seems to work. As you can see,
	the partitioned contours look relatively jaggy free, even after the application of border lines 
	and highlighting.

	Anyway, the smooth fract "sFract" and complimentary smooth floor "sFloor" functions are below.
	They haven't undergone extensive testing, so I'd use them cautiously. :)

	The rest is just coloring and highlighting. I went for a simplistic cardboard cutout, vector-graphic
	style.

	Similar examples:

    Cartoon Fire - airtight
	https://www.shadertoy.com/view/lsscWr

    // More sophisticated smoothing method, but I might switch to this one in future.
	Smooth Voronoi Contours - Shane
    https://www.shadertoy.com/view/4sdXDX


*/
float ns;
float sFract(float x, float sm){
    const float sf = 1.; 
    
    vec2 u = vec2(x, fwidth(x)*sf*sm);
    
    u.x = fract(u.x);
    u += (1. - 2.*u)*step(u.y, u.x);
    return clamp(1. - u.x/u.y, 0., 1.); // Cos term ommitted.
}
float sFloor(float x){ return x - sFract(x, 1.); } 
vec3 hash33(vec3 p){ 
    float n = sin(dot(p, vec3(7.0, 157.0, 113.0)));    
    return fract(vec3(2097152.0, 262144.0, 32768.0)*n)*2. - 1.; // return fract(vec3(64, 8, 1)*32768.0*n)*2.-1.; 
}
float tetraNoise(in vec3 p){
    vec3 i = floor(p + dot(p, vec3(1./3.)) );  p -= i - dot(i, vec3(1./6.));
    vec3 i1 = step(p.yzx, p), i2 = max(i1, 1. - i1.zxy); i1 = min(i1, 1. - i1.zxy);    
    vec3 p1 = p - i1 + 1./6., p2 = p - i2 + 1./3., p3 = p - .5;
    vec4 v = max(.5 - vec4(dot(p, p), dot(p1, p1), dot(p2, p2), dot(p3, p3)), 0.);
    vec4 d = vec4(dot(p, hash33(i)), dot(p1, hash33(i + i1)), dot(p2, hash33(i + i2)), dot(p3, hash33(i + 1.)));
    return clamp(dot(d, v*v*v*8.)*1.732 + .5, 0., 2.); // Not sure if clamping is necessary. Might be overkill.
}
float func(vec2 p){
    float n = tetraNoise(vec3(p.x*4., p.y*4., 0.0) - vec3(0.0, .25, .5)*time);
    float taper = .0 + dot(p, p*vec2(.35, 1.0));
	n = max(n - taper, 0.)/max(1. - taper, .0000);
    ns = n; 
    const float palNum = 100.; 
    return n*.25 + clamp(sFloor(n*(palNum - .001))/(palNum - 1.), 0., 1.)*.75;
}

float coolHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float coolNoise() {
    vec2 u = (gl_FragCoord.xy - openfl_TextureSize.xy*.4)/openfl_TextureSize.y;
    vec2 p = u * 4.0 + vec2(0.0, -time * 0.25);
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = coolHash(i);
    float b = coolHash(i + vec2(1.0, 0.0));
    float c = coolHash(i + vec2(0.0, 1.0));
    float d = coolHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// (https://www.shadertoy.com/view/ldsGDn)
/*
    Copyright (c) 2013 Andrew Baldwin (twitter: baldand, www: http://thndl.com)
    License = Attribution-NonCommercial-ShareAlike (http://creativecommons.org/licenses/by-nc-sa/3.0/deed.en_US)

    "Just snow"
    Simple (but not cheap) snow made from multiple parallax layers with randomly positioned
    flakes and directions. Also includes a DoF effect. Pan around with mouse.
*/

uniform float BRIGHT;
uniform float snowOpacity;
uniform int LAYERS;
uniform float DEPTH;
uniform float WIDTH;
uniform float SPEED;
uniform float DEPTH2;
uniform float SPEED2;
uniform float BRIGHT2;

uniform float blur;
uniform vec2 center;
uniform bool warpEnabled;
uniform float warpStrength;

// darkenbutlights (merged into the second snow pass)
uniform bool darkenEnabled;
uniform vec4 darkenTint;
uniform float darkenThreshold;
uniform float darkenGradientY;
uniform float darkenGradientHeight;
uniform float darkenStrength;

const mat3 p = mat3(13.323122,23.5112,21.71123,21.1212,28.7312,11.9312,21.8112,14.7212,61.3934);

float brightness(vec3 color) {
    return (color.r + color.g + color.b) / 3.0;
}

vec3 snowHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
}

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

vec3 snowLayers(vec2 uvCentered, float depth, float speed, bool pixel, float dof) {
    vec3 acc = vec3(0.0);
    float widthScale = WIDTH * (pixel ? 1.5 : 1.0);
    for (int i = STARTING_LAYERS; i < LAYERS; i++) {
        float fi = float(i);
        vec2 q = uvCentered * (1. + fi * depth);
        q += vec2(q.y * (widthScale * mod(fi * 7.238917, 1.) - widthScale * .5) + ((speed * ((float(LAYERS - i)) * .2)) * (time * .4)), speed * time / (1. + fi * depth * .03));
        vec3 n = vec3(floor(q), 31.189 + fi);
        vec2 r = snowHash(n).xy;
        vec2 s = abs(mod(q, 1.) - .5 + .9 * r - .45);
        s += .01 * abs(2. * fract(10. * q.yx) - 1.);
        float d = .6 * max(s.x - s.y, s.x + s.y) + max(s.x, s.y) - .01;
        float edge = .005 + .05 * min(.5 * abs(fi - 5. - dof), 1.);
        acc += vec3(smoothstep(edge, -edge, d) * (r.x / (1. + .02 * fi * depth)));
    }
    return acc;
}

void main()
{
	vec2 trueFragCoord = gl_FragCoord.xy * (res / openfl_TextureSize);

    vec2 centeredPixel = trueFragCoord - res.xy * 0.5;
    vec2 zoomedCenteredPixel = centeredPixel * (1.0/(cameraZoom + 1.));
    vec2 pixel = zoomedCenteredPixel + res.xy * 0.5 + cameraPosition.xy;

	vec2 uvCentered = (2.0 * (pixel) / (res.y));
    if (flipY) uvCentered.y *= -1.0;

	float meltiness = abs(1.-((pixel.y-snowMeltRect.y)/snowMeltRect.w));
	if (pixel.y >= snowMeltRect.y + snowMeltRect.w) meltiness = 0.0;

	if (pixely) uvCentered = floor(uvCentered / 0.009) * 0.009;

	float dof = dofValue;
	vec3 accA = snowLayers(uvCentered, DEPTH, SPEED, pixely, dof);
	vec3 accB = snowLayers(uvCentered, DEPTH2, SPEED2, pixely, dof);

	vec4 rect = vec4((snowMeltRect.x / openfl_TextureSize.x) * res.x,
        (snowMeltRect.y / openfl_TextureSize.y) * res.y,
        (snowMeltRect.z / openfl_TextureSize.x) * res.x,
        (snowMeltRect.w / openfl_TextureSize.y) * res.y);
	rect.xy += openfl_TextureSize.xy-res.xy;

	if (snowMelts && ((pixel.x >= rect.x) && (pixel.x < rect.x + rect.z) && (pixel.y >= rect.y))) {
		accA *= meltiness;
		accB *= meltiness;
	}

	vec2 ruv = openfl_TextureCoordv;
	ruv -= center;
	vec4 rcolor = sampleScene(openfl_TextureCoordv);
	if (blur > 0.0) {
		float precompute = blur * (1.0 / float(nsamples - 1));
		for (int ri = 1; ri < nsamples; ri++) {
			float scale = 1.0 + (float(ri) * precompute);
			rcolor += sampleScene(ruv * scale + center);
		}
		rcolor /= float(nsamples);
	}
	vec4 flixelColor = rcolor;

	float cool = .6 + (coolNoise() * .4);
	vec3 effectA = clamp(snowOpacity, 0.0, 1.0) * vec3(accA) * .8 * cool;
	vec3 effectB = clamp(snowOpacity, 0.0, 1.0) * vec3(accB) * .8 * cool;
	float brightScale = (pixely ? 1.6 : 1.0);

	flixelColor.rgb += effectA * brightScale * BRIGHT;
	if (flixelColor.a == 0.0 && (effectA.r > 0. || effectA.g > 0. || effectA.b > 0.))
		flixelColor.a = brightness(effectA);

	flixelColor.rgb += effectB * brightScale * BRIGHT2;
	if (flixelColor.a == 0.0 && (effectB.r > 0. || effectB.g > 0. || effectB.b > 0.))
		flixelColor.a = brightness(effectB);

	if (darkenEnabled) {
	    if (flixelColor.a == 0.0) discard;
	    if (darkenStrength != 0.0) {
	        float shadowBrightness = dot(darkenTint.rgb, vec3(0.2126, 0.7152, 0.0722));
	        float b = (dot(flixelColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * (1.0 + shadowBrightness)) + darkenThreshold - shadowBrightness;
	        vec3 color = mix(mix(flixelColor.rgb, min(darkenTint.rgb, flixelColor.rgb), darkenTint.a), flixelColor.rgb, min(pow(b, 1.0 + darkenStrength) - darkenThreshold, 1.0));
	        flixelColor.rgb = mix(flixelColor.rgb, color, min(mix(0.0, darkenStrength, min(max((openfl_TextureCoordv.y - darkenGradientY) / darkenGradientHeight, 0.0), 1.0)), 1.0));
	    }
	}

	gl_FragColor = flixelColor;
}
