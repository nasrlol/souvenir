window.arHistorique = {
    watchId: null, // Stocke l'identifiant du suivi GPS continu

    demarrerSuiviGps: function(dotNetHelper) {
        if (!("geolocation" in navigator)) {
            console.error("GPS non supporté sur ce navigateur.");
            return;
        }

        // Démarre l'écoute continue du GPS (haute précision)
        this.watchId = navigator.geolocation.watchPosition(
            (position) => {
                // Envoie les nouvelles coordonnées à C# à chaque déplacement
                dotNetHelper.invokeMethodAsync(
                    'OnPositionGpsMiseAJour',
                    position.coords.latitude,
                    position.coords.longitude
                );
            },
            (erreur) => {
                console.warn("Erreur GPS :", erreur.message);
            },
            {
                enableHighAccuracy: true, // Utilise la puce GPS du téléphone
                maximumAge: 2000,         // Cache max de 2 secondes
                timeout: 10000
            }
        );
    },

    arreterSuiviGps: function() {
        // Coupe le GPS à la fermeture pour économiser la batterie
        if (this.watchId !== null) {
            navigator.geolocation.clearWatch(this.watchId);
            this.watchId = null;
        }
    },

    initialiserScene: function(photos, videos, opaciteInitiale, dotNetHelper) {
        const scene = document.querySelector('a-scene');
        const assets = document.querySelector('a-assets');

        // Nettoyage des médias précédents
        document.querySelectorAll('.ar-media').forEach(el => el.remove());
        assets.innerHTML = '';

        const ajouterPoint = (item, estVideo) => {
            const prefixe = estVideo ? 'vid' : 'img';
            const mediaId = `${prefixe}-${item.id}`;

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

            const arEl = document.createElement(estVideo ? 'a-video' : 'a-image');
            arEl.classList.add('ar-media', 'cliquable');
            arEl.setAttribute('src', `#${mediaId}`);
            arEl.setAttribute('gps-new-entity-place', `latitude: ${item.latitude}; longitude: ${item.longitude};`);
            arEl.setAttribute('look-at', '[gps-new-camera]');
            arEl.setAttribute('scale', `${item.largeur} ${item.hauteur} 1`);
            arEl.setAttribute('position', '0 5 0');
            arEl.setAttribute('opacity', opaciteInitiale.toString());

            arEl.addEventListener('click', () => {
                dotNetHelper.invokeMethodAsync('OnMediaClique', item.id, estVideo);
            });

            scene.appendChild(arEl);
        };

        photos.forEach(p => ajouterPoint(p, false));
        videos.forEach(v => ajouterPoint(v, true));
    },

    changerOpacite: function(nouvelleOpacite) {
        document.querySelectorAll('.ar-media').forEach(el => {
            el.setAttribute('opacity', nouvelleOpacite.toString());
        });
    },

    lancerVideos: function() {
        document.querySelectorAll('a-assets video').forEach(v => v.play());
    },

    basculerSon: function(id) {
        const video = document.querySelector(`#vid-${id}`);
        if (video) {
            video.muted = !video.muted;
            video.play();
        }
    }
};
