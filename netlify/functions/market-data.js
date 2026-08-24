// Yahoo Finance (Canlı Ons ve Dolar/TL İçin - Bu kaynakta asla engel yoktur)
async function fetchYahoo(symbol) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d`;
    const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!response.ok) throw new Error(`${symbol} Yahoo'dan çekilemedi`);
    const data = await response.json();
    const meta = data.chart.result[0].meta;
    return { fiyat: meta.regularMarketPrice, prevClose: meta.chartPreviousClose };
}

exports.handler = async function(event, context) {
    try {
        // 1. GERİLLA YÖNTEMİ (HTML Scraping): Mynet'ten ALTINS1 Fiyatını Kazıma
        const mynetRes = await fetch("https://finans.mynet.com/borsa/hisseler/altins1-darphane-altin-sertifikasi/", {
            headers: { 
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept-Language": "tr-TR,tr;q=0.9"
            }
        });
        
        if (!mynetRes.ok) throw new Error("Mynet Sayfasına Erişilemedi");
        const html = await mynetRes.text();
        
        // Regex Cımbızı: Mynet'in HTML/JSON state kodları arasından "last":80.20 tarzı veriyi çeker
        const priceMatch = html.match(/"last":\s*([\d.]+)/) || html.match(/class="[^"]*dynamic-price-ALTINS1[^"]*"[^>]*>([\d,]+)/i);
        
        let a1Fiyat = 0;
        if (priceMatch && priceMatch[1]) {
            a1Fiyat = parseFloat(priceMatch[1].replace(',', '.'));
        } else {
            throw new Error("HTML içinde fiyat bulunamadı. Mynet sayfa tasarımını değiştirmiş olabilir.");
        }

        // 2. Canlı Altın ve Dolar Verisini Çekme (Yahoo)
        const [ons, usdtry] = await Promise.all([
            fetchYahoo("XAUUSD=X"),
            fetchYahoo("TRY=X")
        ]);

        // 3. Canlı Gram Altın Hesaplama (Kapalıçarşı Marjsız)
        const ONS_CARPAN = 31.1034768;
        const gramFiyat = (ons.fiyat / ONS_CARPAN) * usdtry.fiyat;
        const gramPrevClose = (ons.prevClose / ONS_CARPAN) * usdtry.prevClose;
        
        const gramDiff = gramFiyat - gramPrevClose;
        const gramDiffRatio = (gramDiff / gramPrevClose) * 100;
        
        const onsDiff = ons.fiyat - ons.prevClose;
        const onsDiffRatio = (onsDiff / ons.prevClose) * 100;

        // 4. Widget Ön Yüzüne Veriyi Gönderme
        const responseData = {
            altins1: {
                fiyat: a1Fiyat,
                min: a1Fiyat, // Scraping ile detaya inmemek için min/max sabit geçiliyor
                max: a1Fiyat,
                degisim_tutar: 0, 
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
