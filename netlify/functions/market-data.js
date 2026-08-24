// Zırhlı Çoklu Kazıyıcı (Sadece ALTINS1 İçin)
async function fetchAltins1() {
    const headers = { 
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "tr-TR,tr;q=0.9"
    };

    // Kaynak 1: Bigpara
    try {
        const res = await fetch("https://bigpara.hurriyet.com.tr/borsa/hisse-fiyatlari/altins1-darphane-altin-sertifikasi-detay/", { headers });
        const html = await res.text();
        const match = html.match(/<span class="value[^>]*>([\d,]+)<\/span>/i);
        if (match && match[1]) {
            const fiyat = parseFloat(match[1].replace(',', '.'));
            if (fiyat > 50 && fiyat < 150) return fiyat; 
        }
    } catch (e) { console.log("Bigpara başarısız"); }

    // Kaynak 2: Google Finance
    try {
        const res = await fetch("https://www.google.com/finance/quote/ALTINS1:IST", { headers });
        const html = await res.text();
        const match = html.match(/class="YMlKec fxKbKc"[^>]*>([^<]+)/i);
        if (match && match[1]) {
            const raw = match[1].replace(/₺/g, '').replace(/\./g, '').replace(',', '.').trim();
            const fiyat = parseFloat(raw);
            if (fiyat > 50 && fiyat < 150) return fiyat;
        }
    } catch (e) { console.log("Google Finance başarısız"); }

    // Kaynak 3: Mynet
    try {
        const res = await fetch("https://finans.mynet.com/borsa/hisseler/altins1-darphane-altin-sertifikasi/", { headers });
        const html = await res.text();
        const match = html.match(/(?:"last"|"price"|text-3xl)[^>:]*[:>]\s*([\d]+[,.][\d]+)/i);
        if (match && match[1]) {
            const fiyat = parseFloat(match[1].replace(',', '.'));
            if (fiyat > 50 && fiyat < 150) return fiyat;
        }
    } catch (e) { console.log("Mynet başarısız"); }

    throw new Error("ALTINS1 kazıma hedefleri yanıt vermedi.");
}

// Canlı Gram ve Ons Altın (Proxy Tünelli)
async function fetchCanliAltin() {
    // Doğrudan istek atmak yerine açık proxy tüneli kullanıyoruz
    const targetUrl = "https://api.genelpara.com/embed/altin.json";
    const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`;
    
    const res = await fetch(proxyUrl);
    if (!res.ok) throw new Error("Proxy tüneli yanıt vermedi");
    
    const wrapper = await res.json();
    const gpData = JSON.parse(wrapper.contents);
    
    const gramPrice = parseFloat(gpData.GA.satis);
    const gramRatio = parseFloat(gpData.GA.degisim);
    const gramDiff = gramPrice - (gramPrice / (1 + (gramRatio / 100)));

    const onsPrice = parseFloat(gpData.ONS.satis);
    const onsRatio = parseFloat(gpData.ONS.degisim);
    const onsDiff = onsPrice - (onsPrice / (1 + (onsRatio / 100)));

    return {
        ons: { fiyat: onsPrice, degisim_tutar: onsDiff, degisim_yuzde: onsRatio },
        gram: { fiyat: gramPrice, degisim_tutar: gramDiff, degisim_yuzde: gramRatio }
    };
}
}

exports.handler = async function(event, context) {
    try {
        // İki veriyi de eşzamanlı olarak çekiyoruz
        const [a1Fiyat, canliVeri] = await Promise.all([
            fetchAltins1(),
            fetchCanliAltin()
        ]);

        const responseData = {
            altins1: {
                fiyat: a1Fiyat,
                min: a1Fiyat,
                max: a1Fiyat,
                degisim_tutar: 0, 
                degisim_yuzde: 0
            },
            canli: canliVeri
        };

        return {
            statusCode: 200,
            headers: { 
                "Access-Control-Allow-Origin": "*", 
                "Content-Type": "application/json",
                "Cache-Control": "no-cache"
            },
            body: JSON.stringify(responseData)
        };
        
    } catch (error) {
        return {
            statusCode: 500,
            headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" },
            body: JSON.stringify({ error: "API Hatası", detay: error.message })
        };
    }
};
