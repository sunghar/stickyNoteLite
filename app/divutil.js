//-------------------------------------------------------
//                  for div
//-------------------------------------------------------
function createDiv(divId, className, innerHTML) {
    var div = document.createElement('div');
    div.id = divId;
    div.className = className;
    if (innerHTML) {
        div.innerHTML = innerHTML;
    }
    return div
}

function createButtomButtonInner(divId) {
    return `
            <button class="hidden-button" type="button" onclick="deleteItem()" id="`+ divId + `" aria-label="删除">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14"/><path d="M9.5 7V5.2h5V7"/><path d="M7.6 7.2l.7 12h7.4l.7-12"/></svg>
            </button>
            <button class="hidden-button" type="button" onclick="doneItem()" id="`+ divId + `" aria-label="完成">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7.2"/></svg>
            </button>
            <button class="hidden-button" type="button" onclick="setTop()" id="`+ divId + `" aria-label="置顶">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6"/><path d="M6.5 11.5L12 6l5.5 5.5"/></svg>
            </button>
        `
}
