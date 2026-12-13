import { defaultEndpoint } from "./family.js";

// A visitor can compare a photo without uploading it. Only the preview below
// is sent, and only by the explicit submit handler.
async function prepare(source) {
    const width = source.videoWidth || source.naturalWidth;
    const height = source.videoHeight || source.naturalHeight;
    const scale = Math.min(1, 1920 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    if (Math.min(canvas.width, canvas.height) < 96) throw Error("size");
    const context = canvas.getContext("2d", {alpha:false});
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    for (const quality of [.91, .78, .62]) {
        const image = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
        if (image?.type === "image/jpeg" && image.size <= 2 * 1024 * 1024) return image;
    }
    throw Error("size");
}

export function setupArchive(root, signal, t, getLocal, setReference, compare) {
    const endpoint = document.querySelector('meta[name="photo-api"]')?.content ?? defaultEndpoint();
    const el = selector => root.querySelector(selector);
    if (!endpoint) {
        el(".sh-community").hidden = true;
        return;
    }
    const url = endpoint + "/photos/" + root.dataset.station;
    const dialog = el(".sh-archive"), heading = el("#archive-heading");
    const library = el(".sh-library"), grid = el(".sh-grid"), detail = el(".sh-detail");
    const feedback = el(".sh-feedback"), more = el(".sh-more"), retry = el(".sh-retry");
    const form = el(".sh-submit"), preview = el(".sh-preview"), pick = el(".sh-pick");
    const file = el(".sh-upload-file"), send = el(".sh-send"), done = el(".sh-done");
    const report = el(".sh-report-form"), reportSend = report.querySelector("button[type=submit]");
    const full = el(".sh-detail img"), usePast = el(".sh-reference"), useNow = el(".sh-compare");
    const on = (target, type, fn) => target.addEventListener(type, fn, {signal});
    const title = heading.textContent, sendLabel = send.textContent, pickLabel = pick.textContent;
    let operation, selected, blob, previewUrl, page, lastButton;

    function clearDraft() {
        blob = null;
        send.disabled = true;
        form.elements.consent.checked = false;
        preview.hidden = true;
        preview.removeAttribute("src");
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = null;
        pick.textContent = pickLabel;
    }
    function clear() {
        operation?.abort();
        clearDraft();
        form.reset();
        selected = lastButton = null;
        grid.replaceChildren();
        full.removeAttribute("src");
    }
    function show(section, label) {
        operation?.abort();
        heading.textContent = label;
        feedback.textContent = "";
        for (const panel of [library, detail, form, report, done]) panel.hidden = section !== panel;
        if (!dialog.open) dialog.showModal();
        dialog.scrollTop = 0;
        heading.focus({preventScroll:true});
    }
    function begin() {
        operation?.abort();
        operation = new AbortController();
        return operation.signal;
    }
    function request(path, abort, options = {}) {
        return fetch(path, {credentials:"omit", cache:"no-store", redirect:"error",
            referrerPolicy:"no-referrer", signal:AbortSignal.any([abort, AbortSignal.timeout(30000)]), ...options});
    }
    on(dialog, "close", clear);
    on(el(".sh-dismiss"), "click", () => dialog.close());
    on(done, "click", () => dialog.close());
    signal.addEventListener("abort", () => {
        if (dialog.open) dialog.close();
        clear();
    }, {once:true});

    function view(item, button) {
        lastButton = button;
        selected = item;
        const label = button ? title : t("Photo published", "Photo publiée");
        show(detail, label + " · " + item.year);
        full.alt = item.caption || heading.textContent;
        full.src = item.src;
        el(".sh-detail p").textContent = item.caption;
        usePast.disabled = useNow.disabled = !full.complete || !full.naturalWidth;
    }
    function tile(item) {
        const button = document.createElement("button"), img = new Image();
        const year = document.createElement("strong"), caption = document.createElement("span");
        item.src = url + "/" + item.id;
        img.src = item.src + "/thumbnail";
        img.alt = "";
        img.loading = "lazy";
        year.textContent = item.year;
        caption.textContent = item.caption;
        button.type = "button";
        button.append(img, year, caption);
        button.onclick = () => view(item, button);
        return button;
    }
    on(full, "load", () => { usePast.disabled = useNow.disabled = false; });
    on(full, "error", () => {
        usePast.disabled = useNow.disabled = true;
        if (!detail.hidden) feedback.textContent = t("Photo unavailable.", "Photo indisponible.");
    });
    on(el(".sh-return"), "click", () => {
        if (!lastButton) return browse();
        show(library, title);
        lastButton.focus();
    });
    on(usePast, "click", () => { setReference(selected); dialog.close(); });
    on(useNow, "click", () => { compare(selected); dialog.close(); });
    on(el(".sh-report"), "click", () => {
        report.reset();
        reportSend.disabled = false;
        show(report, t("Report photo", "Signaler la photo") + " · " + selected.year);
    });
    on(el(".sh-cancel"), "click", () => view(selected, lastButton));
    on(report, "submit", async event => {
        event.preventDefault();
        if (reportSend.disabled || !report.reportValidity()) return;
        const abort = begin();
        reportSend.disabled = true;
        feedback.textContent = t("Sending…", "Envoi…");
        try {
            const response = await request(selected.src + "/report", abort, {
                method:"POST", headers:{"Content-Type":"application/json"},
                body:JSON.stringify({reason:report.elements.reason.value})
            });
            if (abort.aborted) return;
            if (response.status !== 204) throw response.status;
            show(done, t("Report sent", "Signalement envoyé"));
            feedback.textContent = t("Thank you. Your report is ready for review.",
                "Merci. Votre signalement a bien été enregistré.");
        } catch (status) {
            if (abort.aborted) return;
            reportSend.disabled = false;
            feedback.textContent = status === 404 ? t("Photo unavailable.", "Photo indisponible.")
                : t("Couldn’t send the report. Try again later.", "Envoi impossible. Réessayez plus tard.");
            feedback.focus();
        }
    });

    async function load() {
        const abort = begin();
        more.hidden = retry.hidden = true;
        feedback.textContent = t("Loading photos…", "Chargement des photos…");
        try {
            const response = await request(url + "?page=" + page, abort);
            if (!response.ok) throw Error();
            const data = await response.json();
            if (abort.aborted) return;
            const photos = data.items.map(tile);
            grid.append(...photos);
            more.hidden = !data.more;
            if (page > 0) photos[0]?.focus();
            page++;
            feedback.textContent = grid.childElementCount ? "" : t(
                "No shared photos here yet. Add the first view of this stop.",
                "Aucune photo partagée pour le moment. Ajoutez la première vue de cet arrêt.");
        } catch {
            if (abort.aborted) return;
            feedback.textContent = t("Couldn’t load the archive. Check your connection.",
                "Archives indisponibles. Vérifiez votre connexion.");
            retry.hidden = false;
        }
    }
    function browse() {
        page = 0;
        grid.replaceChildren();
        show(library, title);
        load();
    }
    on(el(".sh-browse"), "click", browse);
    on(more, "click", load);
    on(retry, "click", load);

    async function draft(source) {
        const abort = begin();
        clearDraft();
        feedback.textContent = t("Preparing photo…", "Préparation de la photo…");
        let local;
        try {
            if (source instanceof File) {
                if (!["image/jpeg","image/png","image/webp"].includes(source.type) || source.size > 25 * 1024 * 1024)
                    throw Error("file");
                local = URL.createObjectURL(source);
                source = new Image();
                source.src = local;
                await source.decode();
                if (abort.aborted) return;
            }
            const result = await prepare(source);
            if (abort.aborted) return;
            blob = result;
            preview.src = previewUrl = URL.createObjectURL(blob);
            preview.hidden = false;
            pick.textContent = t("Change photo", "Changer de photo");
            if (source instanceof HTMLVideoElement) form.elements.year.value = new Date().getFullYear();
            feedback.textContent = "";
            send.disabled = false;
        } catch {
            if (!abort.aborted) feedback.textContent = t(
                "Choose a JPEG, PNG or WebP under 25 MB with at least 96 pixels on each side.",
                "Choisissez une image JPEG, PNG ou WebP de moins de 25 Mo et d’au moins 96 pixels de côté.");
        } finally {
            if (local) URL.revokeObjectURL(local);
        }
    }
    function contribute() {
        clearDraft();
        form.reset();
        send.textContent = sendLabel;
        pick.disabled = false;
        show(form, t("Add a photo", "Ajouter une photo"));
        const source = getLocal();
        if (source) draft(source);
        else file.click();
    }
    on(el(".sh-add"), "click", contribute);
    on(el(".sh-contribute"), "click", contribute);
    on(pick, "click", () => file.click());
    on(file, "change", () => {
        const source = file.files[0];
        file.value = "";
        if (source) draft(source);
    });
    on(form, "submit", async event => {
        event.preventDefault();
        if (!blob || send.disabled || !form.reportValidity()) return;
        const abort = begin();
        const body = new FormData(form);
        body.set("consent", "public");
        body.set("photo", blob, "photo.jpg");
        send.disabled = pick.disabled = true;
        send.textContent = t("Sending…", "Envoi…");
        feedback.textContent = "";
        try {
            const response = await request(url, abort, {method:"POST", body});
            if (abort.aborted) return;
            if (response.status !== 201) throw response.status;
            const result = await response.json();
            if (abort.aborted) return;
            clearDraft();
            view({...result, src:url + "/" + result.id});
        } catch (status) {
            if (abort.aborted) return;
            send.disabled = pick.disabled = false;
            send.textContent = sendLabel;
            feedback.textContent = status === 409
                ? t("This station already has this photo.", "Cette photo a déjà été envoyée pour cette gare.")
                : status === 429 || status === 507
                ? t("The archive is busy or full. Please try later.", "Les archives sont occupées ou pleines. Réessayez plus tard.")
                : [400, 413, 415, 422].includes(status)
                ? t("Check the year and caption or choose another photo.", "Vérifiez l’année et la légende ou changez de photo.")
                : t("Couldn’t confirm the upload. Check your connection and try again.",
                    "Envoi non confirmé. Vérifiez votre connexion et réessayez.");
            feedback.focus();
        }
    });
}
