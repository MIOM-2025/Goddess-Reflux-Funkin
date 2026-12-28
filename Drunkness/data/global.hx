import funkin.backend.system.framerate.Framerate;

function preStateCreate(state) {
    // Hide the engine's original FPS/debug overlay while the mod is loaded.
    Framerate.debugMode = 0;
    if (Framerate.instance != null) Framerate.instance.alpha = 0;

    FlxG.game.setFilters([]);
    // No custom FPS HUD and no framerate cap.
}
