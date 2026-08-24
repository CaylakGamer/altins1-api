// Yahoo Finance (Sadece Ons ve Dolar/TL için - Çok güvenilirdir)
async function fetchYahoo(symbol) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d`;
    const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!response.ok) throw new Error(`${symbol} Yahoo'dan çekilemedi`);
    const data = await response.json();
    const meta = data.chart.result[0].meta;
    
    return {
        fiyat: meta.regularMarketPrice,
        prevClose: meta.chartPreviousClose
    };
}

exports.handler = async function(event, context) {
    try {
        // 1. TRADINGVIEW API (Sadece ALTINS1 için - Netlify engeli yoktur)
        const tvPayload = {
            symbols: { tickers: ["BIST:ALTINS1"] },
            columns: ["close", "low", "high", "change_abs", "change"]
        };
        
        const tvRes = await fetch("https://scanner.tradingview.com/turkey/scan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(tvPayload)
        });
        
        if (!tvRes.ok) throw new Error("TradingView API Yanıt Vermedi");
        
        const tvData = await tvRes.json();
        // TradingView verileri dizi olarak döner: [fiyat, min, max, tutar_fark, yuzde_fark]
        const a1Data = tvData.data[0].d; 

        // 2. YAHOO API (Canlı Ons ve Dolar/TL için)
        const [ons, usdtry] = await Promise.all([
            fetchYahoo("XAUUSD=X"),
            fetchYahoo("TRY=X")
        ]);

        // 3. Canlı Gram Altın Hesaplama (Kapalıçarşı marjsız, saf piyasa değeri)
        const ONS_CARPAN = 31.1034768;
        const gramFiyat = (ons.fiyat / ONS_CARPAN) * usdtry.fiyat;
        const gramPrevClose = (ons.prevClose / ONS_CARPAN) * usdtry.prevClose;
        
        const gramDiff = gramFiyat - gramPrevClose;
        const gramDiffRatio = (gramDiff / gramPrevClose) * 100;
        
        const onsDiff = ons.fiyat - ons.prevClose;
        const onsDiffRatio = (onsDiff / ons.prevClose) * 100;

        // 4. Veri Paketini Hazırlama
        const responseData = {
            altins1: {
                fiyat: a1Data[0],
                min: a1Data[1],
                max: a1Data[2],
                degisim_tutar: a1Data[3],
                degisim_yuzde: a1Data[4]
            },
            canli: {
                ons: {
                    fiyat: ons.fiyat,
                    degisim_tutar: onsDiff,
                    degisim_yuzde: onsDiffRatio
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
