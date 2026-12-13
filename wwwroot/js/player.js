export { progress, save, turn, pass, invitation } from "./family.js";
import { currentId } from "./family.js";

export function language(requested) {
    // A language in a shared link should follow a later switch on reload.
    const url = new URL(location.href);
    if ((requested === "en" || requested === "fr") && url.searchParams.has("lang") &&
        url.searchParams.get("lang") !== requested) {
        url.searchParams.set("lang", requested);
        history.replaceState(history.state, "", url);
    }
    let lang = requested;
    try {
        if (lang === "en" || lang === "fr") localStorage.setItem("souvenir.lang", lang);
        else lang = localStorage.getItem("souvenir.lang");
    } catch { /* Private browsing can disable local storage. */ }
    document.documentElement.lang = lang === "en" ? "en" : "fr";
    const banner = document.getElementById("blazor-error-ui");
    if (banner) {
        banner.querySelector("span").textContent = lang === "en" ? "Your journey was interrupted." : "Le voyage a été interrompu.";
        banner.querySelector(".reload").textContent = lang === "en" ? "Reload" : "Recharger";
        banner.querySelector(".dismiss").ariaLabel = lang === "en" ? "Dismiss message" : "Fermer le message";
    }
    return lang !== "en";
}

export function lastStop() {
    try {
        const pair = JSON.parse(localStorage.getItem("souvenir.departure." + currentId()));
        if (Array.isArray(pair) && pair.length === 2 && pair.every(Number.isSafeInteger)) return pair;
    } catch { /* Skip invalid saved positions. */ }
    return [];
}

export function rememberStop(index, step) {
    try {
        localStorage.setItem("souvenir.departure." + currentId(), JSON.stringify([index, step]));
    } catch { /* The ride works in memory too. */ }
}

let origin;
const station = () => document.querySelector(".ride .place h1, .driver-panel h1");

export function rememberFocus() {
    // Starting the finale from a puzzle reward should still return to the train.
    if (document.querySelector(".journey.playing")) return;
    origin = { button: document.activeElement, top: window.scrollY, station: station()?.textContent };
}

function focus(element) {
    if (!element || element.closest("[hidden], [inert]") || element.matches(":disabled")) return;
    if (element.tabIndex < 0 && !element.hasAttribute("tabindex")) element.tabIndex = -1;
    element.focus({ preventScroll: true });
}

export function moveFocus(target) {
    switch (target) {
        case "sheet": {
            // The camera dialog and stamp book set their own initial focus.
            const sheet = document.querySelector(".journey > .sheet");
            if (!sheet) return;
            sheet.scrollTop = 0;
            focus(sheet);
            break;
        }
        case "puzzle":
            window.scrollTo(0, 0);
            // Station puzzles handle their own entry focus after laying out the objective.
            focus(document.querySelector(".archive-game h1"));
            break;
        case "reward": {
            const reward = document.querySelector(".journey > .reward");
            focus(reward);
            reward?.scrollIntoView({ block: "nearest" });
            break;
        }
        case "home": {
            const picker = document.querySelector(".sheet.lines");
            if (picker) {
                focus(picker.querySelector(".line-options button:last-child") || picker);
                origin = null;
                return;
            }
            const heading = station();
            const sameStop = origin && origin.station === heading?.textContent;
            const button = sameStop && origin.button;
            window.scrollTo(0, sameStop ? origin.top : 0);
            origin = null;
            if (button?.isConnected && button.closest(".mast, .ride")) {
                focus(button);
                if (document.activeElement === button) {
                    button.scrollIntoView({ block: "nearest" });
                    return;
                }
            }
            focus(heading);
            break;
        }
    }
}
