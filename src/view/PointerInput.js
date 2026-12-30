// Phaser touch pointers may retain a mouse button from a previous interaction.
export function primaryPress(pointer) {
    return pointer?.wasTouch === true || (pointer?.button ?? 0) === 0;
}

export function primaryAction(callback) {
    return pointer => {
        if (primaryPress(pointer)) callback(pointer);
    };
}
