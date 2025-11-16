// Wikidata OSM Linker - OAuth PKCE ile
// wikidatamap.github.io için uyarlanmıştır
(function() {
    'use strict';

    console.log('OSM Wikidata Linker yüklendi');

    // OSM OAuth2 Yapılandırması
    window.OSM_CONFIG = {
        apiUrl: 'https://api.openstreetmap.org/api/0.6/',
        authUrl: 'https://www.openstreetmap.org/oauth2/authorize',
        tokenUrl: 'https://www.openstreetmap.org/oauth2/token',
        // ÖNEMLİ: Aşağıdaki Client ID'yi kendi OSM OAuth uygulamanızla değiştirin
        // https://www.openstreetmap.org/oauth2/applications/new adresinden yeni uygulama oluşturun
        clientId: 'BURAYA_KENDI_CLIENT_ID_GIRECEKSINIZ',
        redirectUri: window.location.origin + window.location.pathname,
        scope: 'write_api'
    };

    // ======================
    // Notification Sistemi
    // ======================
    function showNotification(message, type = 'info') {
        // Mevcut notification'ları temizle
        const existing = document.querySelector('.osm-notification');
        if (existing) existing.remove();

        const notification = document.createElement('div');
        notification.className = `osm-notification osm-notification-${type}`;
        notification.textContent = message;

        // Stil
        Object.assign(notification.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            padding: '15px 25px',
            borderRadius: '8px',
            color: 'white',
            fontWeight: 'bold',
            fontSize: '14px',
            zIndex: '10000',
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            maxWidth: '400px',
            animation: 'slideIn 0.3s ease-out'
        });

        // Renk
        const colors = {
            'info': '#3498db',
            'success': '#2ecc71',
            'error': '#e74c3c',
            'warning': '#f39c12'
        };
        notification.style.backgroundColor = colors[type] || colors.info;

        document.body.appendChild(notification);

        // Otomatik kapat (hata mesajları daha uzun kalır)
        const duration = type === 'error' ? 8000 : 5000;
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease-in';
            setTimeout(() => notification.remove(), 300);
        }, duration);
    }

    // CSS animasyonları ekle
    if (!document.getElementById('osm-linker-styles')) {
        const style = document.createElement('style');
        style.id = 'osm-linker-styles';
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(400px); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(400px); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }

    // ======================
    // Token Yönetimi
    // ======================
    function getAccessToken() {
        return localStorage.getItem('osm_access_token');
    }

    function setAccessToken(token) {
        localStorage.setItem('osm_access_token', token);
    }

    function removeAccessToken() {
        localStorage.removeItem('osm_access_token');
    }

    // ======================
    // PKCE Helper Fonksiyonları
    // ======================
    function generateCodeVerifier() {
        const array = new Uint8Array(32);
        window.crypto.getRandomValues(array);
        return base64UrlEncode(array);
    }

    function base64UrlEncode(buffer) {
        let str = '';
        const bytes = new Uint8Array(buffer);
        for (let i = 0; i < bytes.length; i++) {
            str += String.fromCharCode(bytes[i]);
        }
        return btoa(str)
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=+$/, '');
    }

    async function generateCodeChallenge(verifier) {
        const encoder = new TextEncoder();
        const data = encoder.encode(verifier);
        const hash = await window.crypto.subtle.digest('SHA-256', data);
        return base64UrlEncode(hash);
    }

    // ======================
    // OAuth Callback İşleme
    // ======================
    function handleOAuthCallback() {
        const urlParams = new URLSearchParams(window.location.search);
        const code = urlParams.get('code');
        const state = urlParams.get('state');

        if (code && state) {
            console.log('OAuth callback işleniyor...');

            const savedState = localStorage.getItem('oauth_state');
            const codeVerifier = localStorage.getItem('code_verifier');

            if (state !== savedState) {
                showNotification('OAuth güvenlik hatası: state eşleşmiyor', 'error');
                cleanupOAuthData();
                cleanUrl();
                return;
            }

            if (!codeVerifier) {
                showNotification('OAuth hatası: code verifier bulunamadı', 'error');
                cleanupOAuthData();
                cleanUrl();
                return;
            }

            // Token al
            exchangeCodeForToken(code, codeVerifier);
        }
    }

    async function exchangeCodeForToken(code, codeVerifier) {
        showNotification('OSM yetkilendirme tamamlanıyor...', 'info');

        const data = new URLSearchParams({
            grant_type: 'authorization_code',
            code: code,
            client_id: window.OSM_CONFIG.clientId,
            redirect_uri: window.OSM_CONFIG.redirectUri,
            code_verifier: codeVerifier
        });

        try {
            const response = await fetch(window.OSM_CONFIG.tokenUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: data
            });

            const result = await response.json();

            if (result.access_token) {
                setAccessToken(result.access_token);
                showNotification('✓ OSM yetkilendirme başarılı! Artık tag ekleyebilirsiniz.', 'success');
                cleanupOAuthData();
                cleanUrl();

                // Eğer pending işlem varsa onu gerçekleştir
                const pendingAction = localStorage.getItem('osm_pending_action');
                if (pendingAction) {
                    try {
                        const action = JSON.parse(pendingAction);
                        localStorage.removeItem('osm_pending_action');
                        // Kısa bir gecikme ile işlemi gerçekleştir
                        setTimeout(() => {
                            window.addWikidataToOSM(action.osmType, action.osmId, action.wikidataId);
                        }, 1000);
                    } catch (e) {
                        console.error('Pending action hatası:', e);
                    }
                }
            } else {
                throw new Error('Token alınamadı: ' + JSON.stringify(result));
            }
        } catch (error) {
            console.error('Token exchange hatası:', error);
            showNotification('OAuth hatası: ' + error.message, 'error');
            cleanupOAuthData();
            cleanUrl();
        }
    }

    function cleanupOAuthData() {
        localStorage.removeItem('oauth_state');
        localStorage.removeItem('code_verifier');
    }

    function cleanUrl() {
        // URL'den OAuth parametrelerini temizle
        const url = new URL(window.location.href);
        url.searchParams.delete('code');
        url.searchParams.delete('state');
        window.history.replaceState({}, document.title, url.pathname + url.hash);
    }

    // ======================
    // OAuth Başlatma
    // ======================
    async function initiateOAuth(osmType, osmId, wikidataId) {
        // Pending işlemi kaydet
        localStorage.setItem('osm_pending_action', JSON.stringify({
            osmType: osmType,
            osmId: osmId,
            wikidataId: wikidataId
        }));

        const state = Math.random().toString(36).substring(2, 15);
        const codeVerifier = generateCodeVerifier();
        const codeChallenge = await generateCodeChallenge(codeVerifier);

        localStorage.setItem('oauth_state', state);
        localStorage.setItem('code_verifier', codeVerifier);

        const authUrl = window.OSM_CONFIG.authUrl +
            '?client_id=' + encodeURIComponent(window.OSM_CONFIG.clientId) +
            '&redirect_uri=' + encodeURIComponent(window.OSM_CONFIG.redirectUri) +
            '&response_type=code' +
            '&scope=' + encodeURIComponent(window.OSM_CONFIG.scope) +
            '&state=' + state +
            '&code_challenge=' + codeChallenge +
            '&code_challenge_method=S256';

        console.log('OAuth başlatılıyor (PKCE ile)...');
        window.location.href = authUrl;
    }

    // ======================
    // OSM API İşlemleri
    // ======================
    async function createChangeset(comment) {
        const token = getAccessToken();
        if (!token) throw new Error('Token bulunamadı');

        const changesetXml =
            '<?xml version="1.0" encoding="UTF-8"?>' +
            '<osm>' +
            '<changeset>' +
            '<tag k="created_by" v="Wikidata-OSM-Linker/wikidatamap.github.io"/>' +
            '<tag k="comment" v="' + escapeXml(comment) + '"/>' +
            '<tag k="source" v="Wikidata"/>' +
            '</changeset>' +
            '</osm>';

        const response = await fetch(window.OSM_CONFIG.apiUrl + 'changeset/create', {
            method: 'PUT',
            headers: {
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'text/xml'
            },
            body: changesetXml
        });

        if (!response.ok) {
            const text = await response.text();
            throw new Error('Changeset oluşturulamadı: ' + text);
        }

        return await response.text();
    }

    async function getOSMElement(osmType, osmId) {
        const response = await fetch(window.OSM_CONFIG.apiUrl + osmType + '/' + osmId);

        if (!response.ok) {
            throw new Error('OSM element alınamadı');
        }

        const text = await response.text();
        const parser = new DOMParser();
        return parser.parseFromString(text, 'text/xml');
    }

    async function updateOSMElement(osmType, osmId, changesetId, xmlDoc, wikidataId) {
        const token = getAccessToken();
        if (!token) throw new Error('Token bulunamadı');

        const element = xmlDoc.querySelector(osmType);
        if (!element) throw new Error('Element bulunamadı');

        // Mevcut wikidata tag'ini kontrol et
        const tags = element.querySelectorAll('tag');
        let hasWikidata = false;
        let wikidataTag = null;

        for (let i = 0; i < tags.length; i++) {
            if (tags[i].getAttribute('k') === 'wikidata') {
                hasWikidata = true;
                wikidataTag = tags[i];
                break;
            }
        }

        if (hasWikidata) {
            const existingValue = wikidataTag.getAttribute('v');
            if (existingValue === wikidataId) {
                throw new Error('Wikidata tag zaten mevcut: ' + wikidataId);
            }
            // Mevcut tag'i güncelle
            wikidataTag.setAttribute('v', wikidataId);
        } else {
            // Yeni tag ekle
            const newTag = xmlDoc.createElement('tag');
            newTag.setAttribute('k', 'wikidata');
            newTag.setAttribute('v', wikidataId);
            element.appendChild(newTag);
        }

        // Changeset ID ekle
        element.setAttribute('changeset', changesetId);

        // XML'i serialize et
        const serializer = new XMLSerializer();
        const xmlString = serializer.serializeToString(xmlDoc);

        const response = await fetch(window.OSM_CONFIG.apiUrl + osmType + '/' + osmId, {
            method: 'PUT',
            headers: {
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'text/xml'
            },
            body: xmlString
        });

        if (!response.ok) {
            const text = await response.text();
            throw new Error('Element güncellenemedi: ' + text);
        }

        return await response.text();
    }

    async function closeChangeset(changesetId) {
        const token = getAccessToken();

        const response = await fetch(window.OSM_CONFIG.apiUrl + 'changeset/' + changesetId + '/close', {
            method: 'PUT',
            headers: {
                'Authorization': 'Bearer ' + token
            }
        });

        if (!response.ok) {
            throw new Error('Changeset kapatılamadı');
        }
    }

    // ======================
    // Ana Fonksiyon: Wikidata Tag Ekleme
    // ======================
    window.addWikidataToOSM = async function(osmType, osmId, wikidataId, buttonElement) {
        console.log(`Wikidata tag ekleniyor: ${osmType}/${osmId} -> ${wikidataId}`);

        // Token kontrolü
        if (!getAccessToken()) {
            const confirm = window.confirm(
                'OSM\'de otomatik değişiklik yapmak için yetkilendirme gerekiyor.\n\n' +
                'OpenStreetMap hesabınızla giriş yapmanız istenecektir.\n\n' +
                'Devam edilsin mi?'
            );

            if (confirm) {
                initiateOAuth(osmType, osmId, wikidataId);
            }
            return;
        }

        // Buton durumunu güncelle
        if (buttonElement) {
            buttonElement.textContent = '⏳ Ekleniyor...';
            buttonElement.disabled = true;
            buttonElement.style.background = '#999';
        }

        showNotification('OSM\'ye wikidata tag\'i ekleniyor...', 'info');

        let changesetId;
        const comment = `Add wikidata=${wikidataId} tag`;

        try {
            // 1. Changeset oluştur
            changesetId = await createChangeset(comment);
            console.log('Changeset oluşturuldu:', changesetId);

            // 2. OSM elementini al
            const xmlDoc = await getOSMElement(osmType, osmId);
            console.log('Element alındı');

            // 3. Element'i güncelle
            await updateOSMElement(osmType, osmId, changesetId, xmlDoc, wikidataId);
            console.log('Element güncellendi');

            // 4. Changeset'i kapat
            await closeChangeset(changesetId);
            console.log('Changeset kapatıldı');

            // Başarılı!
            showNotification('✓ Wikidata tag başarıyla OSM\'ye eklendi!', 'success');

            if (buttonElement) {
                buttonElement.textContent = '✓ Eklendi';
                buttonElement.style.background = '#2ecc71';
            }

            // OSM sayfasını aç
            const osmUrl = `https://www.openstreetmap.org/${osmType}/${osmId}`;
            window.open(osmUrl, '_blank');

        } catch (error) {
            console.error('Hata:', error);
            showNotification('Hata: ' + error.message, 'error');

            if (buttonElement) {
                buttonElement.textContent = '🏷️ OSM\'ye Ekle';
                buttonElement.style.background = '#7ebc6f';
                buttonElement.disabled = false;
            }

            // Token hatası varsa temizle
            if (error.message.includes('401') || error.message.includes('unauthorized')) {
                removeAccessToken();
                showNotification('Token süresi dolmuş, lütfen tekrar yetkilendirin', 'warning');
            }
        }
    };

    // Yardımcı fonksiyon: XML escape
    function escapeXml(unsafe) {
        return unsafe.replace(/[<>&'"]/g, function (c) {
            switch (c) {
                case '<': return '&lt;';
                case '>': return '&gt;';
                case '&': return '&amp;';
                case '\'': return '&apos;';
                case '"': return '&quot;';
            }
        });
    }

    // ======================
    // Token Durumu Kontrol Fonksiyonu
    // ======================
    window.checkOSMAuth = function() {
        const token = getAccessToken();
        if (token) {
            return true;
        }
        return false;
    };

    window.clearOSMAuth = function() {
        removeAccessToken();
        cleanupOAuthData();
        showNotification('OSM yetkilendirmesi temizlendi', 'info');
    };

    // ======================
    // Sayfa Yüklendiğinde
    // ======================
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', handleOAuthCallback);
    } else {
        handleOAuthCallback();
    }

    console.log('OSM Linker hazır. Token durumu:', getAccessToken() ? 'Var' : 'Yok');

})();
