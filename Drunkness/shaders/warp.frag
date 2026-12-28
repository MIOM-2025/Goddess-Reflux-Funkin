#pragma header

//	 CHROMATIC ABBERATION https://www.shadertoy.com/view/wsdBWM
//	 by Tech_ (ported by lunar) 

uniform float distortion;

vec2 PincushionDistortion(in vec2 uv, float strength) 
{
	vec2 st = uv - 0.5;
    float uvD = dot(st, st);
    return 0.5 + st * (1.0 - strength * uvD);
}

vec4 ChromaticAbberation(sampler2D tex, in vec2 uv) 
{
    vec4 retColor = vec4(flixel_texture2D(tex, PincushionDistortion(uv, 0.3 * distortion)));
    return retColor;
}

void main()
{
    gl_FragColor = ChromaticAbberation(bitmap, openfl_TextureCoordv);
}