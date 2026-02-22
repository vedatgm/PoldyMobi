// 2026 Parametreleri
const PARAMS = {
    grossMinWage: 33030.00,
    sgkTaban: 33030.00,
    sgkTavan: 297270.00,
    sgkWorkerRate: 0.14,
    unemploymentWorkerRate: 0.01,
    stampTaxRate: 0.007589, // %0.759
    taxBrackets: [
        { limit: 190000, rate: 0.15 },
        { limit: 400000, rate: 0.20 },
        { limit: 1500000, rate: 0.27 },
        { limit: 5300000, rate: 0.35 },
        { limit: Infinity, rate: 0.40 }
    ]
};

// UI Elementleri
const salaryInput = document.getElementById('salaryInput');
const cumulativeInput = document.getElementById('cumulativeInput');
const cumulativeGroup = document.getElementById('cumulativeGroup');
const tabs = document.querySelectorAll('.tab');
const mainResult = document.getElementById('finalResult');
const inputLabel = document.getElementById('inputLabel');
const resultLabel = document.getElementById('resultLabel');

const resSgk = document.getElementById('resSgk');
const resUnemployment = document.getElementById('resUnemployment');
const resIncomeTax = document.getElementById('resIncomeTax');
const resStampTax = document.getElementById('resStampTax');
const resExemption = document.getElementById('resExemption');

const resultsSection = document.getElementById('results');
const monthlyGridSection = document.getElementById('monthlyGridSection');
const monthlyTableBody = document.getElementById('monthlyTableBody');
const monthlyTableFoot = document.getElementById('monthlyTableFoot');
const gridBrutLabel = document.getElementById('gridBrutLabel');

const AY_ADLARI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

let currentMode = 'grossToNet'; // grossToNet | netToGross | liste

// Event Listeners
salaryInput.addEventListener('input', calculate);
cumulativeInput.addEventListener('input', calculate);

tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentMode = tab.dataset.mode;
        updateUIForMode();
        calculate();
    });
});

function updateUIForMode() {
    const isListe = currentMode === 'liste';
    const grid = document.querySelector('.calculator-grid');

    // Parametreler paneli ve layout ayarı
    grid.classList.toggle('liste-mode', isListe);

    // Kümülatif input sadece liste modunda gizli
    cumulativeGroup.style.display = isListe ? 'none' : '';

    // Sonuç bölümlerini ayarla
    resultsSection.style.display = isListe ? 'none' : '';
    monthlyGridSection.style.display = isListe ? '' : 'none';

    if (currentMode === 'grossToNet') {
        inputLabel.textContent = 'Brüt Maaş (TL)';
        resultLabel.textContent = 'NET ELE GEÇEN';
    } else if (currentMode === 'netToGross') {
        inputLabel.textContent = 'Hedef Net Maaş (TL)';
        resultLabel.textContent = 'GEREKEN BRÜT';
    } else {
        inputLabel.textContent = 'Brüt Maaş (TL)';
    }
}

function calculate() {
    const val = parseFloat(salaryInput.value) || 0;
    const cumulative = parseFloat(cumulativeInput.value) || 0;

    if (val === 0) {
        clearResults();
        if (currentMode === 'liste') {
            monthlyTableBody.innerHTML = '';
            monthlyTableFoot.innerHTML = '';
            gridBrutLabel.textContent = '—';
        }
        return;
    }

    if (currentMode === 'grossToNet') {
        const result = calculateGrossToNet(val, cumulative);
        displayResults(result);
    } else if (currentMode === 'netToGross') {
        const result = calculateNetToGross(val, cumulative);
        displayResults(result);
    } else {
        // Liste modu — 12 aylık hesapla
        const rows = calculateMonthlyGrid(val);
        renderMonthlyGrid(rows, val);
    }
}

/**
 * 12 aylık grid hesaplama — brüt sabit, her iki kümülatif ayrı takip edilir
 */
function calculateMonthlyGrid(gross) {
    const rows = [];
    let cumulative = 0; // Brüt ücretin kümülatif matrahı
    let minWageCumulative = 0; // Asgari ücretin kümülatif matrahı

    // Asgari ücret aylık matrahı (sabit)
    const minSgkWorker = PARAMS.grossMinWage * PARAMS.sgkWorkerRate;
    const minUnemployment = PARAMS.grossMinWage * PARAMS.unemploymentWorkerRate;
    const minWageTaxable = PARAMS.grossMinWage - minSgkWorker - minUnemployment;

    for (let i = 0; i < 12; i++) {
        // Her iki kümülatifi geçirerek hesapla
        const res = calculateGrossToNet(gross, cumulative, minWageCumulative);
        const taxableMonth = Math.max(0, gross - res.sgk - res.unemployment);

        rows.push({
            ay: AY_ADLARI[i],
            cumulativeStart: cumulative,
            minWageCumulativeStart: minWageCumulative,
            gross: gross,
            sgk: res.sgk,
            unemployment: res.unemployment,
            taxableMonth: taxableMonth,
            incomeTax: res.incomeTax,
            incomeTaxExemption: res.incomeTaxExemption || 0,
            netIncomeTax: res.incomeTax - (res.incomeTaxExemption || 0),
            stampTax: res.stampTax,
            stampTaxExemption: res.stampTaxExemption || 0,
            netStampTax: res.stampTax - (res.stampTaxExemption || 0),
            totalDeduction: res.sgk + res.unemployment +
                (res.incomeTax - (res.incomeTaxExemption || 0)) +
                (res.stampTax - (res.stampTaxExemption || 0)),
            net: res.net
        });

        // Her iki kümülatifi bir sonraki ay için güncelle
        cumulative += taxableMonth;
        minWageCumulative += minWageTaxable;
    }
    return rows;
}

function renderMonthlyGrid(rows, gross) {
    gridBrutLabel.textContent = `Aylık Brüt: ${formatCurrency(gross)} TL`;

    // Toplam akümülatör
    const totals = rows.reduce((acc, r) => ({
        sgk: acc.sgk + r.sgk,
        unemployment: acc.unemployment + r.unemployment,
        incomeTax: acc.incomeTax + r.incomeTax,
        incomeTaxExemption: acc.incomeTaxExemption + r.incomeTaxExemption,
        netIncomeTax: acc.netIncomeTax + r.netIncomeTax,
        stampTax: acc.stampTax + r.stampTax,
        stampTaxExemption: acc.stampTaxExemption + r.stampTaxExemption,
        netStampTax: acc.netStampTax + r.netStampTax,
        totalDeduction: acc.totalDeduction + r.totalDeduction,
        net: acc.net + r.net
    }), {
        sgk: 0, unemployment: 0,
        incomeTax: 0, incomeTaxExemption: 0, netIncomeTax: 0,
        stampTax: 0, stampTaxExemption: 0, netStampTax: 0,
        totalDeduction: 0, net: 0
    });

    // Hangi vergi diliminde olduğunu anlamak için önceki ayın dilimini tut
    let prevBracket = getBracket(rows[0].cumulativeStart);

    monthlyTableBody.innerHTML = rows.map((r, i) => {
        const curBracket = getBracket(r.cumulativeStart + r.taxableMonth);
        const bracketChanged = i > 0 && curBracket !== prevBracket;
        if (bracketChanged) prevBracket = curBracket;
        const bracketBarHTML = renderBracketBar(r.taxableMonth, r.cumulativeStart);
        return `<tr${bracketChanged ? ' class="bracket-row"' : ''}>
            <td>${r.ay}</td>
            <td>${formatCurrency(r.cumulativeStart)}</td>
            <td>${formatCurrency(r.gross)}</td>
            <td>${formatCurrency(r.sgk)}</td>
            <td>${formatCurrency(r.unemployment)}</td>
            <td>${formatCurrency(r.taxableMonth)}</td>
            <td class="col-brackets">${bracketBarHTML}</td>
            <td>${formatCurrency(r.incomeTax)}</td>
            <td class="col-exemption">${r.incomeTaxExemption > 0 ? '- ' + formatCurrency(r.incomeTaxExemption) : '—'}</td>
            <td>${formatCurrency(r.netIncomeTax)}</td>
            <td>${formatCurrency(r.stampTax)}</td>
            <td class="col-exemption">${r.stampTaxExemption > 0 ? '- ' + formatCurrency(r.stampTaxExemption) : '—'}</td>
            <td>${formatCurrency(r.netStampTax)}</td>
            <td>${formatCurrency(r.totalDeduction)}</td>
            <td class="col-net">${formatCurrency(r.net)}</td>
        </tr>`;
    }).join('');

    monthlyTableFoot.innerHTML = `<tr>
        <td colspan="3">YILLIK TOPLAM</td>
        <td>${formatCurrency(totals.sgk)}</td>
        <td>${formatCurrency(totals.unemployment)}</td>
        <td></td>
        <td></td>
        <td>${formatCurrency(totals.incomeTax)}</td>
        <td class="col-exemption">- ${formatCurrency(totals.incomeTaxExemption)}</td>
        <td>${formatCurrency(totals.netIncomeTax)}</td>
        <td>${formatCurrency(totals.stampTax)}</td>
        <td class="col-exemption">- ${formatCurrency(totals.stampTaxExemption)}</td>
        <td>${formatCurrency(totals.netStampTax)}</td>
        <td>${formatCurrency(totals.totalDeduction)}</td>
        <td class="col-net">${formatCurrency(totals.net)}</td>
    </tr>`;
}

/** Kümülatif matrahın hangi vergi diliminde olduğunu döner */
function getBracket(cumulative) {
    for (let i = 0; i < PARAMS.taxBrackets.length; i++) {
        if (cumulative < PARAMS.taxBrackets[i].limit) return i;
    }
    return PARAMS.taxBrackets.length - 1;
}

/**
 * O ay vergi matrahının hangi dilimlere düştüğünü hesaplar
 * @returns [{rate, amount, pct}]
 */
function getBracketBreakdown(taxableMonth, cumulativeStart) {
    const segments = [];
    let remaining = taxableMonth;
    let cursor = cumulativeStart;

    for (const b of PARAMS.taxBrackets) {
        if (remaining <= 0) break;
        if (cursor < b.limit) {
            const roomInBracket = b.limit - cursor;
            const taxedAmt = Math.min(remaining, roomInBracket);
            segments.push({
                rate: b.rate,
                amount: taxedAmt,
                pct: taxedAmt / taxableMonth
            });
            remaining -= taxedAmt;
            cursor += taxedAmt;
        }
    }
    return segments;
}

/** Vergi dilim stacked bar HTML oluşturur */
function rateToClass(rate) {
    const r = Math.round(rate * 100);
    return r === 15 ? '15' : r === 20 ? '20' : r === 27 ? '27' : r === 35 ? '35' : '40';
}
function renderBracketBar(taxableMonth, cumulativeStart) {
    if (taxableMonth <= 0) return '<span style="opacity:.4">—</span>';
    const segs = getBracketBreakdown(taxableMonth, cumulativeStart);

    const barSegs = segs.map(s => {
        const cls = rateToClass(s.rate);
        const tooltip = `%${Math.round(s.rate * 100)} · ${formatCurrency(s.amount)} TL`;
        return `<div class="bracket-seg seg-${cls}" style="flex:${s.pct.toFixed(4)}" title="${tooltip}"></div>`;
    }).join('');

    const labels = segs.map(s => {
        const cls = rateToClass(s.rate);
        return `<span class="bl-tag bl-${cls}" title="${formatCurrency(s.amount)} TL">%${Math.round(s.rate * 100)}</span>`;
    }).join('');

    return `<div class="bracket-bar">${barSegs}</div><div class="bracket-labels">${labels}</div>`;
}


/**
 * Brüt'ten Net'e Hesaplama
 * @param {number} gross        - Brüt maaş
 * @param {number} cumulative   - Brüt ücretin kümülatif vergi matrahı (önceki ayların toplamı)
 * @param {number} [minWageCumulative] - Asgari ücretin kümülatif vergi matrahı (varsayılan: cumulative ile aynı oranda)
 */
function calculateGrossToNet(gross, cumulative, minWageCumulative) {
    // 1. Temel Kontrol: Brüt asgari ücretten küçük veya eşitse vergi kesilmez
    const IS_MIN_WAGE_OR_LESS = gross <= PARAMS.grossMinWage;

    const sgkBase = Math.min(Math.max(gross, PARAMS.sgkTaban), PARAMS.sgkTavan);

    // SGK & İşsizlik (Her durumda kesilir)
    const sgkWorker = sgkBase * PARAMS.sgkWorkerRate;
    const unemploymentWorker = sgkBase * PARAMS.unemploymentWorkerRate;

    let incomeTax = 0;
    let stampTax = 0;
    let actualIncomeTaxExemption = 0;
    let actualStampTaxExemption = 0;

    if (IS_MIN_WAGE_OR_LESS) {
        // Asgari ücret ve altı için Gelir ve Damga vergisi doğrudan 0
        incomeTax = 0;
        stampTax = 0;
        actualIncomeTaxExemption = 0;
        actualStampTaxExemption = 0;
    } else {
        // Asgari ücret üzeri için hesaplama
        const taxableMonth = Math.max(0, gross - sgkWorker - unemploymentWorker);
        incomeTax = calculateProgressiveTax(taxableMonth, cumulative);
        stampTax = gross * PARAMS.stampTaxRate;

        // ----- Asgari Ücret Gelir Vergisi İndirimi -----
        // Asgari ücretin SGK ve işsizlik kesintileri
        const minSgkWorker = PARAMS.grossMinWage * PARAMS.sgkWorkerRate;
        const minUnemployment = PARAMS.grossMinWage * PARAMS.unemploymentWorkerRate;
        const minWageTaxable = PARAMS.grossMinWage - minSgkWorker - minUnemployment; // 27.745,20 TL

        // Asgari ücret kümülatifini belirle:
        // Liste modunda dışarıdan verilir; tek ay hesabında brüt kümülatifi ile aynı oranda tahmin edilir
        const minWageCum = (minWageCumulative !== undefined)
            ? minWageCumulative
            : (taxableMonth > 0 ? cumulative * (minWageTaxable / taxableMonth) : 0);

        // İndirim = asgari ücretin KENDİ kümülatifinden başlayarak hesaplanan vergi
        const incomeTaxExemptionValue = calculateProgressiveTax(minWageTaxable, minWageCum);
        const stampTaxExemptionValue = PARAMS.grossMinWage * PARAMS.stampTaxRate;

        // İstisna hesaplanan vergiden fazla olamaz
        actualIncomeTaxExemption = Math.min(incomeTax, incomeTaxExemptionValue);
        actualStampTaxExemption = Math.min(stampTax, stampTaxExemptionValue);
    }

    const net = gross - sgkWorker - unemploymentWorker
        - (incomeTax - actualIncomeTaxExemption)
        - (stampTax - actualStampTaxExemption);

    return {
        main: net,
        gross: gross,
        sgk: sgkWorker,
        unemployment: unemploymentWorker,
        incomeTax: incomeTax,
        stampTax: stampTax,
        incomeTaxExemption: actualIncomeTaxExemption,
        stampTaxExemption: actualStampTaxExemption,
        exemption: actualIncomeTaxExemption + actualStampTaxExemption,
        net: net
    };
}

/**
 * Net'ten Brüt'e Hesaplama (Iterative)
 */
function calculateNetToGross(targetNet, cumulative) {
    let low = targetNet;
    let high = targetNet * 2; // Başlangıç tahmini
    let gross = targetNet;
    let count = 0;

    // Binary search (Bisection) to find gross
    while (count < 100) {
        gross = (low + high) / 2;
        const calcNet = calculateGrossToNet(gross, cumulative).main;

        if (Math.abs(calcNet - targetNet) < 0.01) break;

        if (calcNet < targetNet) {
            low = gross;
        } else {
            high = gross;
        }
        count++;
    }

    // Final result with precise gross
    const final = calculateGrossToNet(gross, cumulative);
    return {
        ...final,
        main: gross, // Sonuç ekranında ana değer Brüt olsun
        net: final.main // Detayda net kalsın
    };
}

function calculateProgressiveTax(taxableMonth, cumulativeStart) {
    let totalTax = 0;
    let remaining = taxableMonth;
    let currentCumulative = cumulativeStart;

    for (const bracket of PARAMS.taxBrackets) {
        if (currentCumulative < bracket.limit) {
            const availableInBracket = bracket.limit - currentCumulative;
            const taxedAmount = Math.min(remaining, availableInBracket);

            totalTax += taxedAmount * bracket.rate;
            remaining -= taxedAmount;
            currentCumulative += taxedAmount;

            if (remaining <= 0) break;
        }
    }
    return totalTax;
}

function displayResults(res) {
    mainResult.textContent = formatCurrency(res.main) + ' TL';
    resSgk.textContent = formatCurrency(res.sgk) + ' TL';
    resUnemployment.textContent = formatCurrency(res.unemployment) + ' TL';

    // Gelir vergisi: hesaplanan vergi - indirim = net kesinti
    const netIncomeTax = res.incomeTax - (res.incomeTaxExemption || 0);
    const netStampTax = res.stampTax - (res.stampTaxExemption || 0);

    if (res.incomeTaxExemption > 0) {
        resIncomeTax.textContent = formatCurrency(res.incomeTax) +
            ' - ' + formatCurrency(res.incomeTaxExemption) +
            ' = ' + formatCurrency(netIncomeTax) + ' TL';
    } else {
        resIncomeTax.textContent = formatCurrency(res.incomeTax) + ' TL';
    }

    if (res.stampTaxExemption > 0) {
        resStampTax.textContent = formatCurrency(res.stampTax) +
            ' - ' + formatCurrency(res.stampTaxExemption) +
            ' = ' + formatCurrency(netStampTax) + ' TL';
    } else {
        resStampTax.textContent = formatCurrency(res.stampTax) + ' TL';
    }

    resExemption.textContent = '+ ' + formatCurrency(res.exemption) + ' TL';

    // Update result label if we are in Net to Gross
    if (currentMode === 'netToGross') {
        resultLabel.textContent = `GEREKEN BRÜT (NET: ${formatCurrency(res.net)} TL)`;
    } else {
        resultLabel.textContent = 'NET ELE GEÇEN';
    }
}

function clearResults() {
    mainResult.textContent = '0,00 TL';
    resSgk.textContent = '0,00 TL';
    resUnemployment.textContent = '0,00 TL';
    resIncomeTax.textContent = '0,00 TL';
    resStampTax.textContent = '0,00 TL';
    resExemption.textContent = '+ 0,00 TL';
}

function formatCurrency(val) {
    return val.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Initial Calc
calculate();
