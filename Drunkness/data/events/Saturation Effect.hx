import funkin.editors.charter.Charter;

public var saturation:CustomShader;
var saturationAdded:Bool = false;

function ensureSaturationShader() {
    if (!saturationAdded) {
        FlxG.game.addShader(saturation);
        saturationAdded = true;
    }
}

function maybeRemoveSaturationShader() {
    if (saturationAdded && saturation.sat == 1 && saturation.contrast == 1) {
        FlxG.game.removeShader(saturation);
        saturationAdded = false;
    }
}

function create() {
    saturation = new CustomShader("saturation");
    saturation.sat = 1;
    saturation.contrast = 1;
    // The shader is only added when an event actually changes sat/contrast;
    // otherwise this would be an extra full-screen pass for the whole song.
}

var saturationTween:FlxTween = null;
var curSaturation:Float = 1;

function onEvent(eventEvent) {
    var params:Array = eventEvent.event.params;
    if (eventEvent.event.name == "Saturation Effect") {
        if (params[0] == false || (PlayState.chartingMode && Charter.startHere && eventEvent.event.time < Charter.startTime)) {
            if (params[1] != 1) ensureSaturationShader();
            saturation.sat = curSaturation = params[1];
            maybeRemoveSaturationShader();
        }
        else {
            if (saturationTween != null) saturationTween.cancel();
            var flxease:String = params[3] + (params[3] == "linear" ? "" : params[4]);
            var sat = params[1];
            if (FlxG.save.data.antiFlash && sat != 1)
                sat *= 0.5;

            if (sat != 1) ensureSaturationShader();
            saturationTween = FlxTween.num(curSaturation, sat, ((Conductor.crochet / 4) / 1000) * params[2],
            {ease: Reflect.field(FlxEase, flxease), onComplete: function(_) { maybeRemoveSaturationShader(); }}, (val:Float) -> {saturation.sat = curSaturation = val;});
        }
    }
}
