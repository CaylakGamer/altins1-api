// Yahoo Finance'ten veri çekmek için yardımcı fonksiyon
async function fetchYahoo(symbol) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d`;
    const response = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0" }
    });
    
    if (!response.ok) throw new Error(`${symbol} verisi çekilemedi`);
    
    const data = await response.json();
    const meta = data.chart.result[0].meta;
    
    const price = meta.regularMarketPrice;
    const prevClose = meta.chartPreviousClose;
    const diff = price - prevClose;
    const diffRatio = (diff / prevClose) * 100;
    
    return {
        fiyat: price,
        min: meta.regularMarketDayLow || price,
        max: meta.regularMarketDayHigh || price,
        degisim_tutar: diff,
        degisim_yuzde: diffRatio,
        prevClose: prevClose
    };
}

exports.handler = async function(event, context) {
    try {
        // 1. Verileri Yahoo'dan Paralel Olarak Çek (Çok daha hızlı çalışır)
        const [altins1, ons, usdtry] = await Promise.all([
            fetchYahoo("ALTINS1.IS"),
            fetchYahoo("XAUUSD=X"),
            fetchYahoo("TRY=X")
        ]);

        // 2. Anlık Gram Altın Hesaplama Formülü: (Ons / 31.1034768) * Dolar Kur
        const ONS_CARPAN = 31.1034768;
        const gramFiyat = (ons.fiyat / ONS_CARPAN) * usdtry.fiyat;
        const gramPrevClose = (ons.prevClose / ONS_CARPAN) * usdtry.prevClose;
        
        const gramDiff = gramFiyat - gramPrevClose;
        const gramDiffRatio = (gramDiff / gramPrevClose) * 100;

        // 3. Ön Yüze Gönderilecek Veri Paketi
        const responseData = {
            altins1: {
                fiyat: altins1.fiyat,
                min: altins1.min,
                max: altins1.max,
                degisim_tutar: altins1.degisim_tutar,
                degisim_yuzde: altins1.degisim_yuzde
            },
            canli: {
                ons: {
                    fiyat: ons.fiyat,
                    degisim_tutar: ons.degisim_tutar,
                    degisim_yuzde: ons.degisim_yuzde
                },
                gram: {
                    fiyat: gramFiyat,
                    degisim_tutar: gramDiff,
                    degisim_yuzde: gramDiffRatio
                }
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
            body: JSON.stringify({ error: "Veri API'den çekilemedi", detay: error.message })
        };
    }
};
