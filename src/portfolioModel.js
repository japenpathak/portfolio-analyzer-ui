export const baseExpenseTypes = [
  "Property Tax",
  "Insurance",
  "Water",
  "Gas",
  "Electricity",
  "Lawn",
  "Snow",
  "Management",
];

export function makeId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function toNumber(value) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function calculateLoanPayment(loan) {
  const balance = toNumber(loan.computedPrincipal ?? loan.balance);
  const annualRate = toNumber(loan.rate);
  const termYears = toNumber(loan.termYears);
  const monthlyRate = annualRate / 100 / 12;
  const paymentCount = termYears * 12;

  if (balance <= 0 || annualRate < 0) {
    return 0;
  }

  if (loan.paymentType === "interest-only") {
    return balance * monthlyRate;
  }

  if (paymentCount <= 0) {
    return 0;
  }

  if (monthlyRate === 0) {
    return balance / paymentCount;
  }

  const factor = (1 + monthlyRate) ** paymentCount;
  return balance * ((monthlyRate * factor) / (factor - 1));
}

export function calculateLoanPrincipal(loan, priceBasis) {
  const mode = loan.sizingMode ?? "manual-balance";
  const baseAmount = Math.max(toNumber(priceBasis), 0);

  if (mode === "principal-percent") {
    const principalPercentSource =
      loan.loanPrincipalPercent === "" ||
      loan.loanPrincipalPercent === undefined ||
      loan.loanPrincipalPercent === null
        ? loan.downPaymentPercent
        : loan.loanPrincipalPercent;
    const principalPercent = Math.min(
      Math.max(toNumber(principalPercentSource), 0),
      100,
    );
    return Math.max(baseAmount * (principalPercent / 100), 0);
  }

  if (mode === "cash-down") {
    return Math.max(baseAmount - toNumber(loan.cashDownPayment), 0);
  }

  return Math.max(toNumber(loan.balance), 0);
}

export function createUnit() {
  return {
    id: makeId("unit"),
    label: "",
    type: "Apartment",
    beds: "2",
    baths: "1",
    sqft: "",
    condition: "Average",
    occupied: true,
    currentRent: "",
    marketRent: "",
  };
}

export function createExpense(type = "Other") {
  return { id: makeId("expense"), type, amount: "" };
}

export function createFlipItem() {
  return {
    id: makeId("flip"),
    label: "",
    scope: "property",
    unitId: "",
    cost: "",
    rentIncreaseMonthly: "",
    expenseReductionMonthly: "",
  };
}

export function createLoan(name, paymentType = "amortizing") {
  return {
    id: makeId("loan"),
    name,
    balance: "",
    sizingMode: "manual-balance",
    loanPrincipalPercent: "",
    downPaymentPercent: "",
    cashDownPayment: "",
    rate: "",
    termYears: paymentType === "interest-only" ? "1" : "30",
    paymentType,
  };
}

export function createProperty() {
  return {
    id: makeId("property"),
    address: "",
    vacancyRate: "5",
    units: [createUnit()],
    expenses: baseExpenseTypes.map(createExpense),
    flipItems: [],
  };
}

export function createPortfolioState() {
  return {
    name: "Multi-Property Portfolio",
    basisPrice: "",
    sellerAssist: "",
    downPaymentPercent: "20",
    cashInvested: "",
    loans: [
      createLoan("Primary Mortgage", "amortizing"),
      createLoan("Line of Credit", "interest-only"),
    ],
  };
}

export function ensureLoadedPortfolio(payload) {
  const incomingPortfolio = payload?.portfolio ?? {};
  const incomingProperties =
    Array.isArray(payload?.properties) && payload.properties.length > 0
      ? payload.properties
      : [createProperty()];

  return {
    portfolio: {
      ...createPortfolioState(),
      ...incomingPortfolio,
      loans:
        Array.isArray(incomingPortfolio.loans) && incomingPortfolio.loans.length > 0
          ? incomingPortfolio.loans.map((loan, index) => ({
              ...createLoan(
                index === 0 ? "Primary Mortgage" : "Line of Credit",
                index === 0 ? "amortizing" : "interest-only",
              ),
              ...loan,
              loanPrincipalPercent:
                loan.loanPrincipalPercent === "" ||
                loan.loanPrincipalPercent === undefined ||
                loan.loanPrincipalPercent === null
                  ? loan.downPaymentPercent ?? ""
                  : loan.loanPrincipalPercent,
              sizingMode:
                loan.sizingMode === "percent-down"
                  ? "principal-percent"
                  : loan.sizingMode,
            }))
          : createPortfolioState().loans,
    },
    properties: incomingProperties.map((property) => ({
      ...createProperty(),
      ...property,
      units:
        Array.isArray(property.units) && property.units.length > 0
          ? property.units.map((unit) => ({ ...createUnit(), ...unit }))
          : [createUnit()],
      expenses:
        Array.isArray(property.expenses) && property.expenses.length > 0
          ? property.expenses.map((expense) => ({ ...createExpense(), ...expense }))
          : baseExpenseTypes.map(createExpense),
      flipItems: Array.isArray(property.flipItems)
        ? property.flipItems.map((item) => ({ ...createFlipItem(), ...item }))
        : [],
    })),
  };
}

export function calculatePropertyMetrics(property, allocatedBasis = 0) {
  const vacancyRate = toNumber(property.vacancyRate) / 100;
  const currentTotalMonthlyRent = property.units.reduce((sum, unit) => {
    return unit.occupied ? sum + toNumber(unit.currentRent) : sum;
  }, 0);
  const currentTotalMarketRent = property.units.reduce((sum, unit) => {
    return sum + toNumber(unit.marketRent);
  }, 0);
  const operatingExpensesAnnual = property.expenses.reduce(
    (sum, expense) => sum + toNumber(expense.amount),
    0,
  );
  const annualRentLift = property.flipItems.reduce(
    (sum, item) => sum + toNumber(item.rentIncreaseMonthly) * 12,
    0,
  );
  const annualExpenseReduction = property.flipItems.reduce(
    (sum, item) => sum + toNumber(item.expenseReductionMonthly) * 12,
    0,
  );
  const currentGrossIncomeAnnual = property.units.reduce((sum, unit) => {
    return unit.occupied ? sum + toNumber(unit.currentRent) * 12 : sum;
  }, 0);
  const marketGrossIncomeAnnual = property.units.reduce((sum, unit) => {
    return sum + toNumber(unit.marketRent) * 12;
  }, 0);
  const proFormaGrossIncomeAnnual = property.units.reduce((sum, unit) => {
    const baseRent = unit.occupied
      ? toNumber(unit.currentRent)
      : toNumber(unit.marketRent);
    return sum + baseRent * 12;
  }, 0);
  const futureScheduledIncome = marketGrossIncomeAnnual + annualRentLift;
  const postFlipMonthlyRent = futureScheduledIncome / 12;
  const postFlipAnnualRent = futureScheduledIncome;
  const currentVacancyLoss = currentGrossIncomeAnnual * vacancyRate;
  const marketVacancyLoss = marketGrossIncomeAnnual * vacancyRate;
  const futureVacancyLoss = futureScheduledIncome * vacancyRate;
  const futureOperatingExpenses = Math.max(
    operatingExpensesAnnual - annualExpenseReduction,
    0,
  );
  const currentNOI =
    currentGrossIncomeAnnual - currentVacancyLoss - operatingExpensesAnnual;
  const marketRentNOI =
    marketGrossIncomeAnnual - marketVacancyLoss - operatingExpensesAnnual;
  const futureNOI =
    futureScheduledIncome - futureVacancyLoss - futureOperatingExpenses;

  return {
    vacancyRate,
    currentTotalMonthlyRent,
    currentTotalMarketRent,
    operatingExpensesAnnual,
    annualRentLift,
    annualExpenseReduction,
    currentGrossIncomeAnnual,
    marketGrossIncomeAnnual,
    proFormaGrossIncomeAnnual,
    futureScheduledIncome,
    postFlipMonthlyRent,
    postFlipAnnualRent,
    currentVacancyLoss,
    marketVacancyLoss,
    futureVacancyLoss,
    futureOperatingExpenses,
    currentNOI,
    marketRentNOI,
    futureNOI,
    currentCapRate: allocatedBasis > 0 ? currentNOI / allocatedBasis : null,
    futureCapRate: allocatedBasis > 0 ? futureNOI / allocatedBasis : null,
    currentValueAt10: marketRentNOI > 0 ? marketRentNOI / 0.1 : null,
    currentValueAt12: marketRentNOI > 0 ? marketRentNOI / 0.12 : null,
    futureValueAt10: futureNOI > 0 ? futureNOI / 0.1 : null,
    futureValueAt12: futureNOI > 0 ? futureNOI / 0.12 : null,
  };
}

export function calculatePortfolioBundles(portfolio, properties) {
  const basisPrice = toNumber(portfolio.basisPrice);
  const sellerAssist = toNumber(portfolio.sellerAssist);
  const netBasisPrice = Math.max(basisPrice - sellerAssist, 0);
  const downPaymentPercent = Math.min(
    Math.max(toNumber(portfolio.downPaymentPercent), 0),
    100,
  );
  const cashInvested = Math.max(
    basisPrice * (downPaymentPercent / 100) - sellerAssist,
    0,
  );
  const loans = (portfolio.loans ?? []).map((loan) => {
    const computedPrincipal = calculateLoanPrincipal(loan, basisPrice);
    return {
      ...loan,
      computedPrincipal,
      monthlyPayment: calculateLoanPayment({
        ...loan,
        computedPrincipal,
      }),
    };
  });
  const annualDebtService = loans.reduce(
    (sum, loan) => sum + loan.monthlyPayment * 12,
    0,
  );

  const rawMetrics = properties.map((property) => calculatePropertyMetrics(property));
  const weights = rawMetrics.map((metrics, index) => {
    return metrics.proFormaGrossIncomeAnnual > 0
      ? metrics.proFormaGrossIncomeAnnual
      : Math.max(properties[index].units.length, 1);
  });
  const totalWeight =
    weights.reduce((sum, value) => sum + value, 0) || properties.length || 1;

  const propertyBundles = properties.map((property, index) => {
    const basisShare = totalWeight > 0 ? weights[index] / totalWeight : 0;
    const allocatedBasis = netBasisPrice * basisShare;
    return {
      property,
      basisShare,
      allocatedBasis,
      metrics: calculatePropertyMetrics(property, allocatedBasis),
    };
  });

  const totals = propertyBundles.reduce(
    (sum, bundle) => {
      const { metrics } = bundle;
      return {
        currentGrossIncomeAnnual:
          sum.currentGrossIncomeAnnual + metrics.currentGrossIncomeAnnual,
        futureScheduledIncome:
          sum.futureScheduledIncome + metrics.futureScheduledIncome,
        operatingExpensesAnnual:
          sum.operatingExpensesAnnual + metrics.operatingExpensesAnnual,
        futureOperatingExpenses:
          sum.futureOperatingExpenses + metrics.futureOperatingExpenses,
        totalFlipCost:
          sum.totalFlipCost +
          bundle.property.flipItems.reduce(
            (flipSum, item) => flipSum + toNumber(item.cost),
            0,
          ),
        annualExpenseReduction:
          sum.annualExpenseReduction + metrics.annualExpenseReduction,
        currentNOI: sum.currentNOI + metrics.currentNOI,
        marketRentNOI: sum.marketRentNOI + metrics.marketRentNOI,
        futureNOI: sum.futureNOI + metrics.futureNOI,
        futureVacancyLoss: sum.futureVacancyLoss + metrics.futureVacancyLoss,
      };
    },
    {
      currentGrossIncomeAnnual: 0,
      futureScheduledIncome: 0,
      operatingExpensesAnnual: 0,
        totalFlipCost: 0,
        futureOperatingExpenses: 0,
        annualExpenseReduction: 0,
        currentNOI: 0,
        marketRentNOI: 0,
        futureNOI: 0,
        futureVacancyLoss: 0,
      },
  );

  return {
    propertyBundles,
    portfolioMetrics: {
      ...totals,
      basisPrice,
      sellerAssist,
      netBasisPrice,
      downPaymentPercent,
      cashInvested,
      loans,
      annualDebtService,
      currentCashFlow: totals.currentNOI - annualDebtService,
      marketCashFlow: totals.marketRentNOI - annualDebtService,
      futureCashFlow: totals.futureNOI - annualDebtService,
      currentCapRate: netBasisPrice > 0 ? totals.currentNOI / netBasisPrice : null,
      marketCapRate: netBasisPrice > 0 ? totals.marketRentNOI / netBasisPrice : null,
      futureCapRate: netBasisPrice > 0 ? totals.futureNOI / netBasisPrice : null,
      currentCashOnCash:
        cashInvested > 0 ? (totals.currentNOI - annualDebtService) / cashInvested : null,
      marketCashOnCash:
        cashInvested > 0
          ? (totals.marketRentNOI - annualDebtService) / cashInvested
          : null,
      futureCashOnCash:
        cashInvested > 0 ? (totals.futureNOI - annualDebtService) / cashInvested : null,
      currentNoiValueAt10: totals.currentNOI > 0 ? totals.currentNOI / 0.1 : null,
      currentNoiValueAt12: totals.currentNOI > 0 ? totals.currentNOI / 0.12 : null,
      currentValueAt10:
        totals.marketRentNOI > 0 ? totals.marketRentNOI / 0.1 : null,
      currentValueAt12:
        totals.marketRentNOI > 0 ? totals.marketRentNOI / 0.12 : null,
      futureValueAt10: totals.futureNOI > 0 ? totals.futureNOI / 0.1 : null,
      futureValueAt12: totals.futureNOI > 0 ? totals.futureNOI / 0.12 : null,
    },
  };
}
