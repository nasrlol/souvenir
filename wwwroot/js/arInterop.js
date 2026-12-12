window.arHistorique = {
    initialiserScene: function (photos, videos, opaciteInitiale, dotNetHelper) {
        const scene = document.querySelector('a-scene');
        const assets = document.querySelector('a-assets');

        // Fonction interne pour créer chaque point GPS
        const ajouterPoint = (item, estVideo) => {
            const prefixe = estVideo ? 'vid' : 'img';
            const mediaId = `${prefixe}-${item.id}`;

            // 1. Création du média dans <a-assets>
            const mediaEl = document.createElement(estVideo ? 'video' : 'img');
            mediaEl.id = mediaId;
            mediaEl.src = item.url;
            mediaEl.setAttribute('crossorigin', 'anonymous');

            if (estVideo) {
                mediaEl.setAttribute('preload', 'auto');
                mediaEl.setAttribute('loop', '');
                mediaEl.setAttribute('muted', '');
                mediaEl.setAttribute('playsinline', '');
            }
            assets.appendChild(mediaEl);

            // 2. Création de l'entité AR dans <a-scene>
            const arEl = document.createElement(estVideo ? 'a-video' : 'a-image');
            arEl.classList.add('ar-media', 'cliquable');
            arEl.setAttribute('src', `#${mediaId}`);
            arEl.setAttribute('gps-new-entity-place', `latitude: ${item.latitude}; longitude: ${item.longitude};`);
            arEl.setAttribute('look-at', '[gps-new-camera]');
            arEl.setAttribute('scale', `${item.largeur} ${item.hauteur} 1`);
            arEl.setAttribute('position', '0 5 0');
            arEl.setAttribute('opacity', opaciteInitiale.toString());

            // 3. Événement tactile (clic sur le média dans la caméra)
            arEl.addEventListener('click', () => {
                dotNetHelper.invokeMethodAsync('OnMediaClique', item.id, estVideo);
            });

            scene.appendChild(arEl);
        };

        // Injection des deux listes séparées
        photos.forEach(p => ajouterPoint(p, false));
        videos.forEach(v => ajouterPoint(v, true));
    },

    changerOpacite: function (nouvelleOpacite) {
        document.querySelectorAll('.ar-media').forEach(el => {
            el.setAttribute('opacity', nouvelleOpacite.toString());
        });
    },

    lancerVideos: function () {
        document.querySelectorAll('a-assets video').forEach(v => v.play());
    },

    basculerSon: function (id) {
        const video = document.querySelector(`#vid-${id}`);
        if (video) {
            video.muted = !video.muted;
            video.play();
        }
    }
};
