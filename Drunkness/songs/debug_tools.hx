import funkin.editors.charter.Charter;

public var curSpeed:Float = 1;

function update(elapsed:Float) {
    if (startingSong || !canPause || paused || health <= 0 || !Options.devMode) return;

    if (FlxG.keys.justPressed.ONE && generatedMusic ) endSong();
    if (FlxG.keys.justPressed.TWO) curSpeed -= 0.1;
    if (FlxG.keys.justPressed.THREE) curSpeed = 1;
    if (FlxG.keys.justPressed.FOUR) curSpeed += 0.1;
    curSpeed = FlxMath.bound(curSpeed, 0.1, 2);

    updateSpeed(FlxG.keys.pressed.FIVE ? 10 : curSpeed);

    if (scripts.contains("assets/data/scripts/VideoHandler.hx") && VideoHandler.curVideo != null) VideoHandler.curVideo.bitmap.rate = FlxG.timeScale;

    if (FlxG.keys.justPressed.SEVEN) { //i got tired of exiting the song ok - lean
        FlxG.switchState(new Charter(PlayState.SONG.meta.name, PlayState.difficulty, null, true));
    }
}

function updateSpeed(speed:Float)
    FlxG.timeScale = inst.pitch = vocals.pitch = speed;

function onGamePause() {updateSpeed(1);}
function onSongEnd() {updateSpeed(1);}
function destroy() {FlxG.timeScale = 1;FlxG.sound.muted = false;}
