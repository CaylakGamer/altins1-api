// Yahoo Finance (Sadece Ons ve Dolar/TL İçin - Uluslararası verilerde kusursuzdur)
async function fetchYahoo(symbol) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d`;
    const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!response.ok) throw new Error(`${symbol} verisi alınamadı`);
    const data = await response.json();
    const meta = data.chart.result[0].meta;
    return { fiyat: meta.regularMarketPrice, prevClose: meta.chartPreviousClose };
}

// Zırhlı Çoklu Kazıyıcı (Bigpara, Google Finance, Mynet)
async function fetchAltins1() {
    const headers = { 
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "tr-TR,tr;q=0.9"
    };

    // Kaynak 1: Bigpara (En temiz HTML yapısına sahiptir)
    try {
        const res = await fetch("https://bigpara.hurriyet.com.tr/borsa/hisse-fiyatlari/altins1-darphane-altin-sertifikasi-detay/", { headers });
        const html = await res.text();
        const match = html.match(/<span class="value[^>]*>([\d,]+)<\/span>/i);
        if (match && match[1]) {
            const fiyat = parseFloat(match[1].replace(',', '.'));
            if (fiyat > 50 && fiyat < 150) return fiyat; // Mantık Filtresi
        }
    } catch (e) { console.log("Bigpara başarısız"); }

    // Kaynak 2: Google Finance (Arayüzü sabittir, kolay kolay bozulmaz)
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

    // Kaynak 3: Mynet (Genişletilmiş Regex cımbızı ile son çare)
    try {
        const res = await fetch("https://finans.mynet.com/borsa/hisseler/altins1-darphane-altin-sertifikasi/", { headers });
        const html = await res.text();
        const match = html.match(/(?:"last"|"price"|text-3xl)[^>:]*[:>]\s*([\d]+[,.][\d]+)/i);
        if (match && match[1]) {
            const fiyat = parseFloat(match[1].replace(',', '.'));
            if (fiyat > 50 && fiyat < 150) return fiyat;
        }
    } catch (e) { console.log("Mynet başarısız"); }

    throw new Error("Tüm kazıma hedefleri (Bigpara, Google, Mynet) tasarım değiştirmiş veya erişilemiyor.");
}

exports.handler = async function(event, context) {
    try {
        // 1. Verileri Paralel Olarak Çek (Performans için aynı anda başlatılır)
        const [a1Fiyat, ons, usdtry] = await Promise.all([
            fetchAltins1(),
            fetchYahoo("XAUUSD=X"),
            fetchYahoo("TRY=X")
        ]);

        // 2. Canlı Gram Altın Hesaplama
        const ONS_CARPAN = 31.1034768;
        const gramFiyat = (ons.fiyat / ONS_CARPAN) * usdtry.fiyat;
        const gramPrevClose = (ons.prevClose / ONS_CARPAN) * usdtry.prevClose;
        
        const gramDiff = gramFiyat - gramPrevClose;
        const gramDiffRatio = (gramDiff / gramPrevClose) * 100;
        const onsDiff = ons.fiyat - ons.prevClose;
        const onsDiffRatio = (onsDiff / ons.prevClose) * 100;

        // 3. Ön Yüze Gidecek Temiz Paket
        const responseData = {
            altins1: {
                fiyat: a1Fiyat,
                min: a1Fiyat, 
                max: a1Fiyat,
                degisim_tutar: 0, // Scraping ile detaylı veri alınmadığı için sıfırlanır
                degisim_yuzde: 0
            },
            canli: {
                ons: { fiyat: ons.fiyat, degisim_tutar: onsDiff, degisim_yuzde: onsDiffRatio },
                gram: { fiyat: gramFiyat, degisim_tutar: gramDiff, degisim_yuzde: gramDiffRatio }
            }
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
            body: JSON.stringify({ error: "API Kazıma Hatası", detay: error.message })
        };
    }
};
