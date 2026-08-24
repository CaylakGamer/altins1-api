exports.handler = async function(event, context) {
    try {
        // 1. ALTINS1 (Mynet API)
        const mynetRes = await fetch("https://finans.mynet.com/borsa/api/quotes/ALTINS1/");
        const mynetData = await mynetRes.json();
        
        const altins1Price = parseFloat(mynetData.session.last);
        const altins1Min = parseFloat(mynetData.session.low);
        const altins1Max = parseFloat(mynetData.session.high);
        const altins1Diff = parseFloat(mynetData.session.difference);
        const altins1DiffRatio = parseFloat(mynetData.session.differenceRatio);

        // 2. Canlı Gram ve Ons (GenelPara)
        const gpRes = await fetch("https://api.genelpara.com/embed/altin.json");
        const gpData = await gpRes.json();
        
        const gramPrice = parseFloat(gpData.GA.satis);
        const gramDiffRatio = parseFloat(gpData.GA.degisim);
        // GenelPara tutar değişimi vermez, oran üzerinden biz hesaplıyoruz
        const gramDiff = (gramPrice - (gramPrice / (1 + (gramDiffRatio / 100)))).toFixed(2);

        const onsPrice = parseFloat(gpData.ONS.satis);
        const onsDiffRatio = parseFloat(gpData.ONS.degisim);
        const onsDiff = (onsPrice - (onsPrice / (1 + (onsDiffRatio / 100)))).toFixed(2);

        const responseData = {
            altins1: {
                fiyat: altins1Price,
                min: altins1Min,
                max: altins1Max,
                degisim_tutar: altins1Diff,
                degisim_yuzde: altins1DiffRatio
            },
            canli: {
                gram: { fiyat: gramPrice, degisim_tutar: parseFloat(gramDiff), degisim_yuzde: gramDiffRatio },
                ons: { fiyat: onsPrice, degisim_tutar: parseFloat(onsDiff), degisim_yuzde: onsDiffRatio }
            }
        };

        return {
            statusCode: 200,
            headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" },
            body: JSON.stringify(responseData)
        };
    } catch (error) {
        return {
            statusCode: 500,
            body: JSON.stringify({ error: "Veri çekilirken hata oluştu." })
        };
    }
};