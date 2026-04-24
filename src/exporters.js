import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

const PAGE_MARGIN = 40;

function currency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

function percent(value) {
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Number.isFinite(value) ? value : 0);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function calculateUnitFutureMonthlyRent(unit, flipItems) {
  const unitRentLift = flipItems.reduce((sum, item) => {
    if (item.scope !== "unit" || item.unitId !== unit.id) {
      return sum;
    }
    return sum + Number(item.rentIncreaseMonthly || 0);
  }, 0);

  return Number(unit.marketRent || 0) + unitRentLift;
}

function buildFlipRows(property) {
  return property.flipItems.map((item) => {
    const monthlyBenefit =
      Number(item.rentIncreaseMonthly || 0) +
      Number(item.expenseReductionMonthly || 0);
    const annualBenefit = monthlyBenefit * 12;
    const cost = Number(item.cost || 0);
    const breakEvenMonths = cost > 0 && monthlyBenefit > 0 ? cost / monthlyBenefit : null;
    const annualReturn = cost > 0 ? annualBenefit / cost : null;
    const unitLabel =
      item.scope === "unit"
        ? property.units.find((unit) => unit.id === item.unitId)?.label || "Selected unit"
        : "Property";

    return [
      item.label || "Unnamed flip item",
      item.scope === "unit" ? `Unit: ${unitLabel}` : "Property-wide",
      currency(cost),
      currency(Number(item.rentIncreaseMonthly || 0)),
      currency(Number(item.expenseReductionMonthly || 0)),
      currency(annualBenefit),
      breakEvenMonths ? `${breakEvenMonths.toFixed(1)} mo` : "N/A",
      annualReturn !== null ? percent(annualReturn) : "N/A",
    ];
  });
}

function buildExpenseRows(property) {
  return property.expenses.map((expense) => [
    expense.type || "Expense",
    currency(Number(expense.amount || 0)),
  ]);
}

function ensureSpace(doc, minY, resetY = PAGE_MARGIN) {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (minY > pageHeight - PAGE_MARGIN) {
    doc.addPage();
    return resetY;
  }
  return minY;
}

function drawTableIntro(doc, y, title, detail) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const wrappedDetail = doc.splitTextToSize(
    detail,
    pageWidth - PAGE_MARGIN * 2,
  );
  doc.setTextColor(17, 44, 36);
  doc.setFontSize(12);
  doc.text(title, PAGE_MARGIN, y);
  doc.setTextColor(92, 105, 100);
  doc.setFontSize(8.5);
  doc.text(wrappedDetail, PAGE_MARGIN, y + 14);
  return y + 18 + wrappedDetail.length * 10;
}

function buildOverviewRows(portfolio, portfolioMetrics, bundles) {
  return [
    ["Portfolio", portfolio.name || "Unnamed portfolio"],
    ["Properties", bundles.length],
    ["Price Basis", currency(portfolioMetrics.basisPrice)],
    ["Down Payment %", percent((portfolioMetrics.downPaymentPercent || 0) / 100)],
    ["Seller Assist", currency(portfolioMetrics.sellerAssist)],
    ["Net Price Basis", currency(portfolioMetrics.netBasisPrice)],
    ["Total Cash Invested", currency(portfolioMetrics.cashInvested)],
    ["Current NOI", currency(portfolioMetrics.currentNOI)],
    ["Future NOI", currency(portfolioMetrics.futureNOI)],
    ["Annual Debt Service", currency(portfolioMetrics.annualDebtService)],
    ["Current Cash Flow", currency(portfolioMetrics.currentCashFlow)],
    ["Future Cash Flow", currency(portfolioMetrics.futureCashFlow)],
    ["Current Cap Rate", portfolioMetrics.currentCapRate !== null ? percent(portfolioMetrics.currentCapRate) : "N/A"],
    ["Future Cap Rate", portfolioMetrics.futureCapRate !== null ? percent(portfolioMetrics.futureCapRate) : "N/A"],
    ["Current Cash-on-Cash", portfolioMetrics.currentCashOnCash !== null ? percent(portfolioMetrics.currentCashOnCash) : "N/A"],
    ["Future Cash-on-Cash", portfolioMetrics.futureCashOnCash !== null ? percent(portfolioMetrics.futureCashOnCash) : "N/A"],
    ["Value @ 10% Cap", portfolioMetrics.currentValueAt10 ? currency(portfolioMetrics.currentValueAt10) : "N/A"],
    ["Future Value @ 10% Cap", portfolioMetrics.futureValueAt10 ? currency(portfolioMetrics.futureValueAt10) : "N/A"],
  ];
}

export async function exportPortfolioPdf(portfolio, portfolioMetrics, bundles) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(17, 63, 51);
  doc.roundedRect(
    PAGE_MARGIN,
    PAGE_MARGIN,
    pageWidth - PAGE_MARGIN * 2,
    88,
    14,
    14,
    "F",
  );
  doc.setTextColor(248, 245, 239);
  doc.setFontSize(24);
  doc.text(portfolio.name || "Portfolio Analyzer Report", PAGE_MARGIN + 16, 76);
  doc.setFontSize(11);
  doc.text("Multi-property investment portfolio summary", PAGE_MARGIN + 16, 98);
  doc.text(new Date().toLocaleString(), PAGE_MARGIN + 16, 116);

  autoTable(doc, {
    startY: PAGE_MARGIN + 108,
    theme: "grid",
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
    head: [["Metric", "Value"]],
    body: buildOverviewRows(portfolio, portfolioMetrics, bundles),
    headStyles: {
      fillColor: [38, 113, 91],
      textColor: [255, 252, 247],
    },
    alternateRowStyles: {
      fillColor: [244, 249, 246],
    },
    styles: {
      fontSize: 10,
      cellPadding: 8,
      lineColor: [216, 227, 221],
    },
  });

  let cursorY = doc.lastAutoTable.finalY + 22;
  cursorY = drawTableIntro(
    doc,
    cursorY,
    "Portfolio Financing",
    "Shows the loan stack used for debt service, including sizing method, computed principal, interest rate, term, and monthly payment.",
  );

  autoTable(doc, {
    startY: cursorY,
    theme: "striped",
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
    head: [[
      "Loan",
      "Sizing",
      "Principal",
      "Rate",
      "Term",
      "Payment Type",
      "Monthly Payment",
    ]],
    body: (portfolioMetrics.loans ?? []).map((loan) => [
      loan.name,
      loan.sizingMode === "principal-percent"
        ? `${Number(loan.loanPrincipalPercent || 0).toFixed(1)}% of total basis`
        : loan.sizingMode === "cash-down"
          ? `Cash down ${currency(Number(loan.cashDownPayment || 0))}`
          : "Manual balance",
      currency(Number(loan.computedPrincipal || loan.balance || 0)),
      `${Number(loan.rate || 0).toFixed(2)}%`,
      loan.paymentType === "interest-only" ? "Interest only" : `${loan.termYears} years`,
      loan.paymentType === "interest-only" ? "Interest only" : "Amortizing",
      currency(Number(loan.monthlyPayment || 0)),
    ]),
    headStyles: {
      fillColor: [74, 82, 153],
      textColor: [255, 255, 255],
    },
    alternateRowStyles: {
      fillColor: [243, 244, 252],
    },
    styles: {
      fontSize: 8,
      cellPadding: 6,
    },
  });

  cursorY = doc.lastAutoTable.finalY + 34;
  bundles.forEach((bundle, index) => {
    doc.addPage();
    cursorY = PAGE_MARGIN;

    doc.setTextColor(17, 44, 36);
    doc.setFontSize(16);
    doc.text(bundle.property.address || `Property ${index + 1}`, PAGE_MARGIN, cursorY);
    cursorY += 12;

    cursorY = drawTableIntro(
      doc,
      cursorY + 10,
      "Property Valuation Snapshot",
      "Shows allocated basis, NOI, cap rates, and value at a 10% cap based on the current underwriting state.",
    );

    autoTable(doc, {
      startY: cursorY,
      theme: "striped",
      margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
      head: [[
        "Allocated Basis",
        "Current NOI",
        "Future NOI",
        "Current Cap",
        "Future Cap",
        "Value @ 10%",
      ]],
      body: [[
        currency(bundle.allocatedBasis),
        currency(bundle.metrics.currentNOI),
        currency(bundle.metrics.futureNOI),
        bundle.metrics.currentCapRate !== null ? percent(bundle.metrics.currentCapRate) : "N/A",
        bundle.metrics.futureCapRate !== null ? percent(bundle.metrics.futureCapRate) : "N/A",
        bundle.metrics.futureValueAt10 ? currency(bundle.metrics.futureValueAt10) : "N/A",
      ]],
      headStyles: {
        fillColor: [214, 157, 64],
        textColor: [36, 32, 22],
      },
      alternateRowStyles: {
        fillColor: [252, 248, 237],
      },
      styles: {
        fontSize: 9,
        cellPadding: 7,
      },
    });

    cursorY = doc.lastAutoTable.finalY + 20;
    cursorY = drawTableIntro(
      doc,
      cursorY,
      "Rent And Expense Summary",
      "Future rent uses market rent plus flip rent lifts. Future expenses equal current expenses less modeled expense reductions.",
    );

    autoTable(doc, {
      startY: cursorY,
      theme: "striped",
      margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
      head: [[
        "Current Monthly Rent",
        "Current Market Rent",
        "Post-Flip Monthly Rent",
        "Post-Flip Annual Rent",
        "Current Expenses",
        "Future Expenses",
        "Flip Cost",
        "Flip ROI",
      ]],
      body: [[
        currency(bundle.metrics.currentTotalMonthlyRent),
        currency(bundle.metrics.currentTotalMarketRent),
        currency(bundle.metrics.postFlipMonthlyRent),
        currency(bundle.metrics.postFlipAnnualRent),
        currency(bundle.metrics.operatingExpensesAnnual),
        currency(bundle.metrics.futureOperatingExpenses),
        currency(
          bundle.property.flipItems.reduce(
            (sum, item) => sum + Number(item.cost || 0),
            0,
          ),
        ),
        (() => {
          const totalFlipCost = bundle.property.flipItems.reduce(
            (sum, item) => sum + Number(item.cost || 0),
            0,
          );
          const totalAnnualBenefit =
            (bundle.metrics.annualRentLift + bundle.metrics.annualExpenseReduction);
          return totalFlipCost > 0 ? percent(totalAnnualBenefit / totalFlipCost) : "N/A";
        })(),
      ]],
      headStyles: {
        fillColor: [90, 127, 86],
        textColor: [255, 255, 255],
      },
      alternateRowStyles: {
        fillColor: [243, 248, 241],
      },
      styles: {
        fontSize: 8,
        cellPadding: 6,
      },
    });

    cursorY = doc.lastAutoTable.finalY + 20;
    cursorY = drawTableIntro(
      doc,
      cursorY,
      "Unit Rent Roll",
      "Future rent at the unit level uses market rent plus any unit-specific flip rent increase. Property-wide rent lifts remain in the property summary above.",
    );

    autoTable(doc, {
      startY: cursorY,
      theme: "grid",
      margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
      head: [[
        "Unit",
        "Type",
        "Beds",
        "Baths",
        "Sq Ft",
        "Occupied",
        "Current Rent",
        "Market Rent",
        "Future Rent",
      ]],
      body: bundle.property.units.map((unit, unitIndex) => [
        unit.label || `Unit ${unitIndex + 1}`,
        unit.type,
        unit.beds,
        unit.baths,
        unit.sqft,
        unit.occupied ? "Yes" : "No",
        currency(Number(unit.currentRent || 0)),
        currency(Number(unit.marketRent || 0)),
        currency(calculateUnitFutureMonthlyRent(unit, bundle.property.flipItems)),
      ]),
      foot: [[
        "Total",
        "",
        "",
        "",
        "",
        "",
        currency(
          bundle.property.units.reduce(
            (sum, unit) => sum + Number(unit.currentRent || 0),
            0,
          ),
        ),
        currency(
          bundle.property.units.reduce(
            (sum, unit) => sum + Number(unit.marketRent || 0),
            0,
          ),
        ),
        currency(
          bundle.property.units.reduce(
            (sum, unit) =>
              sum + calculateUnitFutureMonthlyRent(unit, bundle.property.flipItems),
            0,
          ),
        ),
      ]],
      showFoot: "lastPage",
      headStyles: {
        fillColor: [56, 112, 152],
        textColor: [255, 255, 255],
      },
      footStyles: {
        fillColor: [214, 228, 238],
        textColor: [22, 48, 69],
        fontStyle: "bold",
      },
      alternateRowStyles: {
        fillColor: [243, 248, 252],
      },
      styles: {
        fontSize: 8,
        cellPadding: 6,
      },
    });

    cursorY = doc.lastAutoTable.finalY + 20;
    cursorY = drawTableIntro(
      doc,
      cursorY,
      "Current Expenses Breakdown",
      "Lists current annual operating expenses by category. The total row equals the current expense figure used in NOI calculations.",
    );

    autoTable(doc, {
      startY: cursorY,
      theme: "grid",
      margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
      head: [["Expense Type", "Annual Amount"]],
      body: buildExpenseRows(bundle.property),
      foot: [[
        "Total",
        currency(
          bundle.property.expenses.reduce(
            (sum, expense) => sum + Number(expense.amount || 0),
            0,
          ),
        ),
      ]],
      showFoot: "lastPage",
      headStyles: {
        fillColor: [104, 116, 72],
        textColor: [255, 255, 255],
      },
      footStyles: {
        fillColor: [231, 236, 219],
        textColor: [42, 54, 24],
        fontStyle: "bold",
      },
      alternateRowStyles: {
        fillColor: [247, 249, 241],
      },
      styles: {
        fontSize: 8,
        cellPadding: 6,
      },
    });

    cursorY = doc.lastAutoTable.finalY + 10;

    if (bundle.property.flipItems.length > 0) {
      cursorY = ensureSpace(doc, cursorY + 16);
      cursorY = drawTableIntro(
        doc,
        cursorY,
        "Flip Case And ROI",
        "Annual benefit equals annual rent increase plus annual expense savings. ROI equals annual benefit divided by flip cost. Break-even shows cost divided by monthly benefit.",
      );
      autoTable(doc, {
        startY: cursorY,
        theme: "grid",
        margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
        head: [[
          "Flip Item",
          "Scope",
          "Cost",
          "Rent Lift/Mo",
          "Expense Save/Mo",
          "Annual Benefit",
          "Break Even",
          "ROI",
        ]],
        body: buildFlipRows(bundle.property),
        foot: [[
          "Total",
          "",
          currency(
            bundle.property.flipItems.reduce(
              (sum, item) => sum + Number(item.cost || 0),
              0,
            ),
          ),
          currency(
            bundle.property.flipItems.reduce(
              (sum, item) => sum + Number(item.rentIncreaseMonthly || 0),
              0,
            ),
          ),
          currency(
            bundle.property.flipItems.reduce(
              (sum, item) => sum + Number(item.expenseReductionMonthly || 0),
              0,
            ),
          ),
          currency(
            bundle.property.flipItems.reduce((sum, item) => {
              const monthlyBenefit =
                Number(item.rentIncreaseMonthly || 0) +
                Number(item.expenseReductionMonthly || 0);
              return sum + monthlyBenefit * 12;
            }, 0),
          ),
          "",
          (() => {
            const totalCost = bundle.property.flipItems.reduce(
              (sum, item) => sum + Number(item.cost || 0),
              0,
            );
            const totalAnnualBenefit = bundle.property.flipItems.reduce((sum, item) => {
              const monthlyBenefit =
                Number(item.rentIncreaseMonthly || 0) +
                Number(item.expenseReductionMonthly || 0);
              return sum + monthlyBenefit * 12;
            }, 0);
            return totalCost > 0 ? percent(totalAnnualBenefit / totalCost) : "N/A";
          })(),
        ]],
        showFoot: "lastPage",
        headStyles: {
          fillColor: [176, 90, 59],
          textColor: [255, 246, 240],
        },
        footStyles: {
          fillColor: [241, 218, 208],
          textColor: [79, 34, 18],
          fontStyle: "bold",
        },
        alternateRowStyles: {
          fillColor: [252, 244, 239],
        },
        styles: {
          fontSize: 8,
          cellPadding: 6,
        },
      });

      cursorY = doc.lastAutoTable.finalY + 30;
    } else {
      doc.setFontSize(9);
      doc.setTextColor(92, 105, 100);
      doc.text(
        "No flip items recorded for this property.",
        PAGE_MARGIN,
        cursorY + 10,
      );
      cursorY += 28;
    }
  });

  doc.save(`${(portfolio.name || "portfolio-report").replace(/\s+/g, "-").toLowerCase()}.pdf`);
}

export async function exportPortfolioExcel(portfolio, portfolioMetrics, bundles) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Codex";
  workbook.created = new Date();

  const overview = workbook.addWorksheet("Overview");
  overview.columns = [
    { header: "Metric", key: "metric", width: 28 },
    { header: "Value", key: "value", width: 28 },
  ];
  overview.addRows(
    buildOverviewRows(portfolio, portfolioMetrics, bundles).map(([metric, value]) => ({
      metric,
      value,
    })),
  );

  overview.getRow(1).eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1B6A56" } };
    cell.font = { color: { argb: "FFF8F5EF" }, bold: true };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  bundles.forEach((bundle, index) => {
    const sheet = workbook.addWorksheet(`Property ${index + 1}`);
    sheet.addRow([bundle.property.address || `Property ${index + 1}`]);
    sheet.getCell("A1").font = { bold: true, size: 16, color: { argb: "FF123F33" } };
    sheet.mergeCells("A1:G1");

    sheet.addRow([
      "Allocated Basis",
      "Current NOI",
      "Future NOI",
      "Current Cap Rate",
      "Future Cap Rate",
      "Current Value @ 10%",
      "Future Value @ 10%",
    ]);

    sheet.addRow([
      bundle.allocatedBasis,
      bundle.metrics.currentNOI,
      bundle.metrics.futureNOI,
      bundle.metrics.currentCapRate ?? "",
      bundle.metrics.futureCapRate ?? "",
      bundle.metrics.currentValueAt10 ?? "",
      bundle.metrics.futureValueAt10 ?? "",
    ]);

    const propertyHeader = sheet.getRow(2);
    propertyHeader.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD69D40" } };
      cell.font = { bold: true, color: { argb: "FF242016" } };
    });

    sheet.addRow([]);
    sheet.addRow([
      "Unit",
      "Type",
      "Beds",
      "Baths",
      "Sq Ft",
      "Occupied",
      "Current Rent",
      "Market Rent",
    ]);

    const unitsHeader = sheet.getRow(5);
    unitsHeader.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF387098" } };
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    });

    bundle.property.units.forEach((unit, unitIndex) => {
      sheet.addRow([
        unit.label || `Unit ${unitIndex + 1}`,
        unit.type,
        unit.beds,
        unit.baths,
        unit.sqft,
        unit.occupied ? "Yes" : "No",
        Number(unit.currentRent || 0),
        Number(unit.marketRent || 0),
      ]);
    });

    sheet.columns.forEach((column) => {
      column.width = Math.max(column.width || 12, 14);
    });

    [3, ...Array.from({ length: bundle.property.units.length }, (_, offset) => offset + 6)].forEach((rowNumber) => {
      ["A", "B", "C", "D", "E", "F", "G"].forEach((columnLetter) => {
        const cell = sheet.getCell(`${columnLetter}${rowNumber}`);
        if (["A", "B", "F"].includes(columnLetter)) {
          return;
        }
        if (["C", "D", "E"].includes(columnLetter)) {
          cell.numFmt = "0.0";
          return;
        }
        if (["G", "A", "B"].includes(columnLetter)) {
          cell.numFmt = "$#,##0";
        }
      });
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `${(portfolio.name || "portfolio-report").replace(/\s+/g, "-").toLowerCase()}.xlsx`,
  );
}
