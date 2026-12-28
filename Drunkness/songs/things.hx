import flixel.text.FlxTextBorderStyle;
static var hudElements:Array<FlxBasic> = [];
static var camHUD2:FlxCamera = null;

function create(){
    hudElements = []; allowGitaroo = false;
    
    camHUD2 = new FlxCamera();
    camHUD2.bgColor = 0x00000000;
    camHUD2.visible = true;
    FlxG.cameras.add(camHUD2, false);
    //te quiero mucho camHUD2

    introSprites = ['game/countdown/three', 'game/countdown/two', 'game/countdown/one', 'game/countdown/cheers'];
}

function postCreate(){
    PlayState.instance.introSounds = ['intro3', 'intro2', 'intro1', 'introGo'];

    // Preload the score sprites. combo starts at 10 around the dense section, which is
    // exactly when displayCombo/displayRatingNumbers first run and lazily load
    // combo.png + num0..9.png. Those first-time loads were the 60-130 ms hitches.
    var __scoreKeys:Array<String> = ['combo'];
    for (r in PlayState.instance.ratingManager.ratingData) __scoreKeys.push(r.name);
    for (i in 0...10) __scoreKeys.push('num' + i);
    for (k in __scoreKeys) Paths.getFrames(Paths.image('game/score/' + k), true);

    for (txt in [scoreTxt, missesTxt, accuracyTxt]) {
        txt.setFormat(Paths.font("BarlowCondensed-ExtraBoldItalic.ttf"), 21);

        txt.borderStyle = FlxTextBorderStyle.SHADOW;
        txt.borderSize = 2;
        txt.borderColor = 0xFF000000;
        txt.bold = true;
        txt.antialiasing = true;
    }
}

function update(elapsed:Float) {
    if (startedCountdown && controls.RESET) {
        controls.RESET = false;
    }
}

function onNoteHit(event) {
    // Hide the judgment text/combo numbers (splash and all judgment math stay active).
    event.showRating = false;
}

function onPlayerMiss(event) {
    event.healthGain *= 2;
}

function onNoteCreation(e)
{
    for (i => strum in strumLines.members) {
        if (e.note.strumLine == strum) {
            if (i == 1){
                e.noteSprite = "game/notes/pinknotes";
                if (e.note.isSustainNote) {
                    e.note.sustainLength *= 1.04;
                }
            }
            else if (i == 0){
                e.noteSprite = "game/notes/pinknotes";
                if (e.note.isSustainNote) {
                    e.note.sustainLength *= 1.04;
                }
            }
        }
    }
}

function onStrumCreation(e)
{
    e.cancelAnimation();
    if (e.player == 1){
        e.sprite = "game/notes/pinknotes";
    }
    else if (e.player == 0){
        e.sprite = "game/notes/pinknotes";
    }
}

function onPostCountdown(event){
    event.sprite?.cameras = [camHUD2];
}