# OpenStreetMap OAuth2 Kurulum Talimatları

Bu belge, wikidatamap.github.io projesinde OpenStreetMap'e otomatik Wikidata tag'i ekleyebilmek için gerekli OAuth2 kurulumunu açıklar.

## Adım 1: OpenStreetMap OAuth2 Uygulaması Oluşturma

1. **OpenStreetMap hesabınıza giriş yapın**
   - https://www.openstreetmap.org adresine gidin
   - Hesabınızla giriş yapın (yoksa kayıt olun)

2. **OAuth2 Uygulamaları sayfasına gidin**
   - https://www.openstreetmap.org/oauth2/applications adresine gidin
   - "Register new application" butonuna tıklayın

3. **Uygulama bilgilerini doldurun**
   ```
   Name: wikidatamap.github.io
   Redirect URIs: https://wikidatamap.github.io/
   Confidential application: HAYIR (işaretlemeyin)
   Permissions: Harita Verilerini Değiştirebilir (write_api)
   ```

4. **Kaydet ve Client ID'yi alın**
   - "Register" butonuna tıklayın
   - Açılan sayfada **Client ID** gösterilecektir
   - Bu ID'yi kopyalayın (örnek: `LEo-cKyLHjX5tH6eHzv8Avg3QFox77iDIOW3YFRhEro`)

## Adım 2: Client ID'yi Projeye Ekleme

1. **osm-linker.js dosyasını açın**
   - Projedeki `osm-linker.js` dosyasını bir metin editörü ile açın

2. **Client ID'yi güncelleyin**
   - 13. satırı bulun:
   ```javascript
   clientId: 'BURAYA_KENDI_CLIENT_ID_GIRECEKSINIZ',
   ```

   - Kendi Client ID'nizi yapıştırın:
   ```javascript
   clientId: 'SIZIN_CLIENT_ID_BURAYA',
   ```

3. **Dosyayı kaydedin**
   - Değişiklikleri kaydedin
   - GitHub'a push edin

## Adım 3: Kullanım

1. **Haritada bir konuma tıklayın**
   - OSM verisi olan yeşil bir nokta seçin
   - Popup açılacaktır

2. **"🏷️ OSM'ye Wikidata Ekle" butonuna tıklayın**
   - İlk kullanımda OpenStreetMap yetkilendirme sayfası açılacak
   - OSM hesabınızla giriş yapın ve uygulamaya izin verin

3. **Otomatik tag ekleme**
   - Yetkilendirme tamamlandıktan sonra sayfa yeniden yüklenecek
   - Artık butona tıklayarak otomatik olarak `wikidata=QXXXXX` tag'i ekleyebilirsiniz

## Güvenlik Notları

- **Client ID gizli DEĞİLDİR** - Public OAuth2 uygulamasıdır, paylaşılabilir
- **Client Secret KULLANILMAZ** - PKCE flow kullanıldığı için gerekmez
- **Access Token** - Kullanıcının tarayıcısında localStorage'da saklanır, sunucuya gönderilmez

## Sorun Giderme

### "Token bulunamadı" hatası
- Tarayıcınızın localStorage'ını temizleyin
- Sayfayı yenileyin ve tekrar yetkilendirin

### "OAuth güvenlik hatası: state eşleşmiyor"
- Tarayıcı çerezlerinin açık olduğundan emin olun
- Gizli mod kullanmayın

### "Client ID geçersiz" hatası
- OSM OAuth uygulamanızın "Redirect URI" ayarını kontrol edin
- `https://wikidatamap.github.io/` tam olarak eşleşmeli (son slash dahil)

## Ek Bilgiler

- **OAuth2 PKCE Flow** kullanılmaktadır (güvenli, client secret gerektirmez)
- **Scope**: `write_api` (OSM verilerini düzenleme yetkisi)
- **Token süresi**: Token'lar genellikle 1 saat geçerlidir, sonra yeniden yetkilendirme gerekir

## Yardım

Sorunlarınız için:
- OSM OAuth docs: https://wiki.openstreetmap.org/wiki/OAuth
- GitHub Issues: wikidatamap.github.io repository issues
