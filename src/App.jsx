import { useMemo, useRef, useState } from "react";
import CurrencyInput from "./CurrencyInput";
import PropertyEditor from "./PropertyEditor";
import { exportPortfolioExcel, exportPortfolioPdf } from "./exporters";
import {
  calculatePortfolioBundles,
  createExpense,
  createFlipItem,
  createPortfolioState,
  createProperty,
  createUnit,
  ensureLoadedPortfolio,
} from "./portfolioModel";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const percentFormatter = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatCurrency(value) {
  return currencyFormatter.format(Number.isFinite(value) ? value : 0);
}

function formatPercent(value) {
  return percentFormatter.format(Number.isFinite(value) ? value : 0);
}

function MetricCard({ label, value, helper }) {
  return (
    <article className="metric-card">
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
      {helper ? <small>{helper}</small> : null}
    </article>
  );
}

function MetricGroup({ tag, title, description, children }) {
  return (
    <section className="metric-group">
      <div className="metric-group-heading">
        <p className="section-tag">{tag}</p>
        <h3>{title}</h3>
        {description ? <p>{description}</p> : null}
      </div>
      <div className="metrics-grid metric-group-grid">{children}</div>
    </section>
  );
}

function App() {
  const [portfolio, setPortfolio] = useState(createPortfolioState);
  const [properties, setProperties] = useState([createProperty()]);
  const [activePropertyId, setActivePropertyId] = useState("");
  const [statusMessage, setStatusMessage] = useState("Ready");
  const fileInputRef = useRef(null);

  const stableProperties = useMemo(() => {
    if (properties.length > 0) {
      return properties;
    }
    return [createProperty()];
  }, [properties]);

  const normalizedActivePropertyId = useMemo(() => {
    if (stableProperties.some((property) => property.id === activePropertyId)) {
      return activePropertyId;
    }
    return stableProperties[0].id;
  }, [activePropertyId, stableProperties]);

  const { propertyBundles, portfolioMetrics } = useMemo(
    () => calculatePortfolioBundles(portfolio, stableProperties),
    [portfolio, stableProperties],
  );

  const activeBundle =
    propertyBundles.find((bundle) => bundle.property.id === normalizedActivePropertyId) ??
    propertyBundles[0];

  const headlineMetrics = useMemo(
    () =>
      propertyBundles.reduce(
        (sum, bundle) => ({
          currentTotalMonthlyRent:
            sum.currentTotalMonthlyRent + bundle.metrics.currentTotalMonthlyRent,
          currentTotalMarketRent:
            sum.currentTotalMarketRent + bundle.metrics.currentTotalMarketRent,
          postFlipMonthlyRent:
            sum.postFlipMonthlyRent + bundle.metrics.postFlipMonthlyRent,
          postFlipAnnualRent:
            sum.postFlipAnnualRent + bundle.metrics.postFlipAnnualRent,
          annualRentIncrease: sum.annualRentIncrease + bundle.metrics.annualRentLift,
        }),
        {
          currentTotalMonthlyRent: 0,
          currentTotalMarketRent: 0,
          postFlipMonthlyRent: 0,
          postFlipAnnualRent: 0,
          annualRentIncrease: 0,
        },
      ),
    [propertyBundles],
  );

  function updatePortfolioField(field, value) {
    setPortfolio((current) => ({ ...current, [field]: value }));
  }

  function updateProperty(propertyId, updater) {
    setProperties((current) =>
      current.map((property) =>
        property.id === propertyId ? updater(property) : property,
      ),
    );
  }

  function updatePropertyField(propertyId, field, value) {
    updateProperty(propertyId, (property) => ({ ...property, [field]: value }));
  }

  function addProperty() {
    const property = createProperty();
    setProperties((current) => [...current, property]);
    setActivePropertyId(property.id);
    setStatusMessage("Added a new property tab.");
  }

  function removeProperty(propertyId) {
    setProperties((current) => {
      if (current.length === 1) {
        return current;
      }

      const nextProperties = current.filter((property) => property.id !== propertyId);
      setActivePropertyId((currentActive) =>
        currentActive === propertyId ? nextProperties[0].id : currentActive,
      );
      return nextProperties;
    });
    setStatusMessage("Removed property.");
  }

  function applyPropertyChange(propertyId, field, value) {
    updateProperty(propertyId, (property) => ({ ...property, [field]: value }));
  }

  function updateUnit(propertyId, unitId, field, value) {
    updateProperty(propertyId, (property) => ({
      ...property,
      units: property.units.map((unit) =>
        unit.id === unitId ? { ...unit, [field]: value } : unit,
      ),
    }));
  }

  function appendUnit(propertyId) {
    updateProperty(propertyId, (property) => ({
      ...property,
      units: [...property.units, createUnit()],
    }));
  }

  function removeUnit(propertyId, unitId) {
    updateProperty(propertyId, (property) => ({
      ...property,
      units:
        property.units.length === 1
          ? property.units
          : property.units.filter((unit) => unit.id !== unitId),
      flipItems: property.flipItems.map((item) =>
        item.unitId === unitId ? { ...item, scope: "property", unitId: "" } : item,
      ),
    }));
  }

  function addExpense(propertyId) {
    updateProperty(propertyId, (property) => ({
      ...property,
      expenses: [...property.expenses, createExpense()],
    }));
  }

  function updateExpense(propertyId, expenseId, field, value) {
    updateProperty(propertyId, (property) => ({
      ...property,
      expenses: property.expenses.map((expense) =>
        expense.id === expenseId ? { ...expense, [field]: value } : expense,
      ),
    }));
  }

  function removeExpense(propertyId, expenseId) {
    updateProperty(propertyId, (property) => ({
      ...property,
      expenses:
        property.expenses.length === 1
          ? property.expenses
          : property.expenses.filter((expense) => expense.id !== expenseId),
    }));
  }

  function addFlipItem(propertyId) {
    updateProperty(propertyId, (property) => ({
      ...property,
      flipItems: [...property.flipItems, createFlipItem()],
    }));
  }

  function updateFlipItem(propertyId, itemId, field, value) {
    updateProperty(propertyId, (property) => ({
      ...property,
      flipItems: property.flipItems.map((item) => {
        if (item.id !== itemId) {
          return item;
        }
        if (field === "scope" && value === "property") {
          return { ...item, scope: value, unitId: "" };
        }
        return { ...item, [field]: value };
      }),
    }));
  }

  function removeFlipItem(propertyId, itemId) {
    updateProperty(propertyId, (property) => ({
      ...property,
      flipItems: property.flipItems.filter((item) => item.id !== itemId),
    }));
  }

  function buildSavePayload() {
    const serializedLoans = (portfolio.loans ?? []).map((loan) => ({
      id: loan.id,
      name: loan.name,
      balance: loan.balance,
      sizingMode: loan.sizingMode,
      loanPrincipalPercent: loan.loanPrincipalPercent,
      downPaymentPercent: loan.downPaymentPercent,
      cashDownPayment: loan.cashDownPayment,
      rate: loan.rate,
      termYears: loan.termYears,
      paymentType: loan.paymentType,
    }));

    return {
      version: 1,
      savedAt: new Date().toISOString(),
      portfolio: {
        ...portfolio,
        cashInvested: String(portfolioMetrics.cashInvested || 0),
        loans: serializedLoans,
      },
      properties: stableProperties,
    };
  }

  async function handleSaveJson() {
    try {
      const payload = JSON.stringify(buildSavePayload(), null, 2);
      const suggestedName = `${(portfolio.name || "portfolio-scenario")
        .replace(/\s+/g, "-")
        .toLowerCase()}.json`;

      if ("showSaveFilePicker" in window) {
        const handle = await window.showSaveFilePicker({
          suggestedName,
          types: [
            {
              description: "JSON Files",
              accept: { "application/json": [".json"] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(payload);
        await writable.close();
        setStatusMessage(`Saved scenario to ${handle.name}.`);
        return;
      }

      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = suggestedName;
      anchor.click();
      URL.revokeObjectURL(url);
      setStatusMessage("Downloaded scenario JSON.");
    } catch (error) {
      if (error?.name === "AbortError") {
        setStatusMessage("Save cancelled.");
        return;
      }
      setStatusMessage("Unable to save JSON.");
    }
  }

  async function loadFromText(text) {
    try {
      const parsed = JSON.parse(text);
      const loaded = ensureLoadedPortfolio(parsed);
      setPortfolio(loaded.portfolio);
      setProperties(loaded.properties);
      setActivePropertyId(loaded.properties[0].id);
      setStatusMessage("Loaded saved JSON scenario.");
    } catch {
      setStatusMessage("Could not load that JSON file.");
    }
  }

  async function handleLoadJson() {
    try {
      if ("showOpenFilePicker" in window) {
        const [handle] = await window.showOpenFilePicker({
          multiple: false,
          types: [
            {
              description: "JSON Files",
              accept: { "application/json": [".json"] },
            },
          ],
        });
        const file = await handle.getFile();
        await loadFromText(await file.text());
        return;
      }

      fileInputRef.current?.click();
    } catch (error) {
      if (error?.name === "AbortError") {
        setStatusMessage("Load cancelled.");
      } else {
        setStatusMessage("Unable to open JSON file.");
      }
    }
  }

  async function handleFileInputChange(event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    await loadFromText(await file.text());
    event.target.value = "";
  }

  async function handlePdfExport() {
    await exportPortfolioPdf(portfolio, portfolioMetrics, propertyBundles);
    setStatusMessage("Exported colorful PDF report.");
  }

  async function handleExcelExport() {
    await exportPortfolioExcel(portfolio, portfolioMetrics, propertyBundles);
    setStatusMessage("Exported styled Excel workbook.");
  }

  function updatePortfolioLoan(loanId, field, value) {
    setPortfolio((current) => ({
      ...current,
      loans: current.loans.map((loan) => {
        if (loan.id !== loanId) {
          return loan;
        }
        if (field === "paymentType" && value === "interest-only") {
          return { ...loan, paymentType: value, termYears: "1" };
        }
        return { ...loan, [field]: value };
      }),
    }));
  }

  return (
    <div className="page-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden-file-input"
        onChange={handleFileInputChange}
      />

      <div className="hero">
        <div>
          <p className="eyebrow">Multi-property Investment Underwriting</p>
          <h1>Portfolio Analyzer</h1>
          <p className="hero-copy">
            Analyze multiple apartment and storefront assets inside one portfolio,
            work from property tabs, save scenarios to JSON, and export polished
            PDF and Excel reports.
          </p>
        </div>
        <div className="hero-note">
          <strong>Basis allocation rule</strong>
          <p>
            Net portfolio basis equals price basis minus seller assist, then it
            is distributed to each property by its share of pro forma income. If
            rents are blank, the app falls back to unit count so every property
            still receives an allocated basis.
          </p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="section-tag">Portfolio Setup</p>
            <h2>Portfolio Details</h2>
          </div>
          <div className="toolbar-wrap">
            <button type="button" className="ghost-button" onClick={handleLoadJson}>
              Load JSON
            </button>
            <button type="button" className="ghost-button" onClick={handleSaveJson}>
              Save JSON
            </button>
            <button type="button" className="ghost-button" onClick={handlePdfExport}>
              Export PDF
            </button>
            <button type="button" className="action-button" onClick={handleExcelExport}>
              Export Excel
            </button>
          </div>
        </div>
        <div className="field-grid field-grid-4">
          <label className="field field-wide">
            <span>Portfolio Name</span>
            <input
              type="text"
              value={portfolio.name}
              onChange={(event) => updatePortfolioField("name", event.target.value)}
              placeholder="Citywide Income Portfolio"
            />
          </label>
          <label className="field">
            <span>Total Portfolio Basis Price</span>
            <CurrencyInput
              value={portfolio.basisPrice}
              onChange={(value) => updatePortfolioField("basisPrice", value)}
              placeholder="$2,500,000"
            />
          </label>
          <label className="field">
            <span>Down Payment %</span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={portfolio.downPaymentPercent}
              onChange={(event) =>
                updatePortfolioField("downPaymentPercent", event.target.value)
              }
              placeholder="20"
            />
          </label>
          <label className="field">
            <span>Seller Assist</span>
            <CurrencyInput
              value={portfolio.sellerAssist}
              onChange={(value) => updatePortfolioField("sellerAssist", value)}
              placeholder="$25,000"
            />
          </label>
          <div className="field portfolio-inline-note">
            <span>Net Price Basis</span>
            <strong>{formatCurrency(portfolioMetrics.netBasisPrice)}</strong>
            <small>
              {statusMessage}
            </small>
          </div>
          <div className="field portfolio-inline-note">
            <span>Total Cash Invested</span>
            <strong>{formatCurrency(portfolioMetrics.cashInvested)}</strong>
            <small>
              Basis price x down payment % - seller assist
            </small>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="section-tag">Portfolio Output</p>
            <h2>Portfolio Performance Snapshot</h2>
          </div>
        </div>
        <div className="metrics-stack">
          <MetricGroup
            tag="Current Numbers"
            title="In-Place Performance"
            description="Current occupied rent roll, existing expenses, and today&apos;s return profile before pro-forma market or flip assumptions."
          >
            <MetricCard
              label="Current Total Monthly Rent"
              value={formatCurrency(headlineMetrics.currentTotalMonthlyRent)}
            />
            <MetricCard
              label="Current Gross Income"
              value={formatCurrency(portfolioMetrics.currentGrossIncomeAnnual)}
            />
            <MetricCard
              label="Current Total Annual Expense"
              value={formatCurrency(portfolioMetrics.operatingExpensesAnnual)}
            />
            <MetricCard
              label="Current NOI"
              value={formatCurrency(portfolioMetrics.currentNOI)}
            />
            <MetricCard
              label="Current Cap Rate"
              value={
                portfolioMetrics.currentCapRate !== null
                  ? formatPercent(portfolioMetrics.currentCapRate)
                  : "N/A"
              }
            />
            <MetricCard
              label="Current Cash-on-Cash"
              value={
                portfolioMetrics.currentCashOnCash !== null
                  ? formatPercent(portfolioMetrics.currentCashOnCash)
                  : "N/A"
              }
            />
            <MetricCard
              label="Annual Debt Service"
              value={formatCurrency(portfolioMetrics.annualDebtService)}
            />
            <MetricCard
              label="Current Cash Flow"
              value={formatCurrency(portfolioMetrics.currentCashFlow)}
            />
          </MetricGroup>

          <MetricGroup
            tag="Market Based Numbers"
            title="Market-Rent View"
            description="Full-market rent assumptions before flip savings, useful for basis checks and pro-forma valuation context."
          >
            <MetricCard
              label="Current Total Market Rent"
              value={formatCurrency(headlineMetrics.currentTotalMarketRent)}
            />
            <MetricCard
              label="Market Gross Income"
              value={formatCurrency(
                propertyBundles.reduce(
                  (sum, bundle) => sum + bundle.metrics.marketGrossIncomeAnnual,
                  0,
                ),
              )}
            />
            <MetricCard
              label="Current Total Annual Expense"
              value={formatCurrency(portfolioMetrics.operatingExpensesAnnual)}
            />
            <MetricCard
              label="Market Rent NOI"
              value={formatCurrency(portfolioMetrics.marketRentNOI)}
            />
            <MetricCard
              label="Market Cap Rate"
              value={
                portfolioMetrics.marketCapRate !== null
                  ? formatPercent(portfolioMetrics.marketCapRate)
                  : "N/A"
              }
            />
            <MetricCard
              label="Market Cash-on-Cash"
              value={
                portfolioMetrics.marketCashOnCash !== null
                  ? formatPercent(portfolioMetrics.marketCashOnCash)
                  : "N/A"
              }
            />
            <MetricCard
              label="Market Cash Flow"
              value={formatCurrency(portfolioMetrics.marketCashFlow)}
            />
            <MetricCard
              label="Vacancy Reserve"
              value={formatCurrency(
                propertyBundles.reduce(
                  (sum, bundle) => sum + bundle.metrics.marketVacancyLoss,
                  0,
                ),
              )}
            />
          </MetricGroup>

          <MetricGroup
            tag="Future Numbers"
            title="Post-Flip Outlook"
            description="Stabilized performance using market rents, annual rent lift, expense reductions, and projected future operations."
          >
            <MetricCard
              label="Post Flip Monthly Rent"
              value={formatCurrency(headlineMetrics.postFlipMonthlyRent)}
            />
            <MetricCard
              label="Post Flip Annual Rent"
              value={formatCurrency(headlineMetrics.postFlipAnnualRent)}
            />
            <MetricCard
              label="Future Gross Income"
              value={formatCurrency(portfolioMetrics.futureScheduledIncome)}
            />
            <MetricCard
              label="Future Expenses"
              value={formatCurrency(portfolioMetrics.futureOperatingExpenses)}
              helper={`${formatCurrency(portfolioMetrics.annualExpenseReduction)} in annual reductions`}
            />
            <MetricCard
              label="Annual Rent Increase"
              value={formatCurrency(headlineMetrics.annualRentIncrease)}
            />
            <MetricCard
              label="Annual Expense Reduction"
              value={formatCurrency(portfolioMetrics.annualExpenseReduction)}
            />
            <MetricCard
              label="Total Flip Value"
              value={formatCurrency(portfolioMetrics.totalFlipCost)}
            />
            <MetricCard
              label="Future NOI"
              value={formatCurrency(portfolioMetrics.futureNOI)}
            />
            <MetricCard
              label="Future Cap Rate"
              value={
                portfolioMetrics.futureCapRate !== null
                  ? formatPercent(portfolioMetrics.futureCapRate)
                  : "N/A"
              }
            />
            <MetricCard
              label="Future Cash-on-Cash"
              value={
                portfolioMetrics.futureCashOnCash !== null
                  ? formatPercent(portfolioMetrics.futureCashOnCash)
                  : "N/A"
              }
            />
            <MetricCard
              label="Future Cash Flow"
              value={formatCurrency(portfolioMetrics.futureCashFlow)}
            />
          </MetricGroup>
        </div>

        <div className="valuation-grid">
          <article className="valuation-card">
            <p className="section-tag">Pro-forma Based Valuation</p>
            <h3>Cap Rate Valuation</h3>
            <div className="valuation-row">
              <span>At 10% cap</span>
              <strong>{portfolioMetrics.currentValueAt10 ? formatCurrency(portfolioMetrics.currentValueAt10) : "N/A"}</strong>
            </div>
            <div className="valuation-row">
              <span>At 12% cap</span>
              <strong>{portfolioMetrics.currentValueAt12 ? formatCurrency(portfolioMetrics.currentValueAt12) : "N/A"}</strong>
            </div>
            <small>Uses market-rent-based NOI for current valuation across all properties.</small>
          </article>

          <article className="valuation-card">
            <p className="section-tag">Current NOI Based Valuation</p>
            <h3>In-Place Valuation</h3>
            <div className="valuation-row">
              <span>At 10% cap</span>
              <strong>{portfolioMetrics.currentNoiValueAt10 ? formatCurrency(portfolioMetrics.currentNoiValueAt10) : "N/A"}</strong>
            </div>
            <div className="valuation-row">
              <span>At 12% cap</span>
              <strong>{portfolioMetrics.currentNoiValueAt12 ? formatCurrency(portfolioMetrics.currentNoiValueAt12) : "N/A"}</strong>
            </div>
            <small>Uses actual current NOI before pro-forma market-rent adjustments.</small>
          </article>

          <article className="valuation-card">
            <p className="section-tag">Future Portfolio Value</p>
            <h3>Stabilized Valuation</h3>
            <div className="valuation-row">
              <span>At 10% cap</span>
              <strong>{portfolioMetrics.futureValueAt10 ? formatCurrency(portfolioMetrics.futureValueAt10) : "N/A"}</strong>
            </div>
            <div className="valuation-row">
              <span>At 12% cap</span>
              <strong>{portfolioMetrics.futureValueAt12 ? formatCurrency(portfolioMetrics.futureValueAt12) : "N/A"}</strong>
            </div>
            <small>Future portfolio NOI includes vacancy, rent lifts, and operating savings across all properties.</small>
          </article>
        </div>

        <div className="summary-strip">
          <span>Portfolio: {portfolio.name || "Unnamed portfolio"}</span>
          <span>Price Basis: {formatCurrency(portfolioMetrics.basisPrice)}</span>
          <span>Down Payment: {formatPercent(portfolioMetrics.downPaymentPercent / 100)}</span>
          <span>Seller Assist: {formatCurrency(portfolioMetrics.sellerAssist)}</span>
          <span>Total Cash Invested: {formatCurrency(portfolioMetrics.cashInvested)}</span>
          <span>Allocated Basis Total: {formatCurrency(portfolioMetrics.netBasisPrice)}</span>
          <span>Vacancy Reserve: {formatCurrency(portfolioMetrics.futureVacancyLoss)}</span>
          <span>Current Cash Flow: {formatCurrency(portfolioMetrics.currentCashFlow)}</span>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="section-tag">Portfolio Financing</p>
            <h2>Loan Details And Line Of Credit</h2>
          </div>
        </div>
        <div className="stack">
          {portfolioMetrics.loans.map((loan) => (
            <article className="subpanel" key={loan.id}>
              <div className="subpanel-header">
                <h3>{loan.name}</h3>
                <span className="loan-payment">
                  Monthly Payment: {formatCurrency(loan.monthlyPayment)}
                </span>
              </div>
              <div className="field-grid">
                <label className="field">
                  <span>Loan Name</span>
                  <input
                    type="text"
                    value={loan.name}
                    onChange={(event) =>
                      updatePortfolioLoan(loan.id, "name", event.target.value)
                    }
                  />
                </label>
                <label className="field">
                  <span>Balance / Principal</span>
                  {loan.sizingMode === "manual-balance" ? (
                    <CurrencyInput
                      value={loan.balance}
                      onChange={(value) => updatePortfolioLoan(loan.id, "balance", value)}
                      placeholder="$550,000"
                    />
                  ) : (
                    <div className="derived-value">{formatCurrency(loan.computedPrincipal)}</div>
                  )}
                </label>
                <label className="field">
                  <span>Loan Sizing</span>
                  <select
                    value={loan.sizingMode}
                    onChange={(event) =>
                      updatePortfolioLoan(loan.id, "sizingMode", event.target.value)
                    }
                  >
                    <option value="manual-balance">Manual Balance</option>
                    <option value="principal-percent">Loan Principal %</option>
                    <option value="cash-down">Cash Down Payment</option>
                  </select>
                </label>
                {loan.sizingMode === "principal-percent" ? (
                  <label className="field">
                    <span>Loan Principal % Of Total Portfolio Basis</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={loan.loanPrincipalPercent ?? ""}
                      onChange={(event) =>
                        updatePortfolioLoan(
                          loan.id,
                          "loanPrincipalPercent",
                          event.target.value,
                        )
                      }
                      placeholder="75"
                    />
                  </label>
                ) : null}
                {loan.sizingMode === "cash-down" ? (
                  <label className="field">
                    <span>Cash Down Payment</span>
                    <CurrencyInput
                      value={loan.cashDownPayment}
                      onChange={(value) =>
                        updatePortfolioLoan(loan.id, "cashDownPayment", value)
                      }
                      placeholder="$250,000"
                    />
                  </label>
                ) : null}
                <label className="field">
                  <span>Interest Rate %</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={loan.rate}
                    onChange={(event) =>
                      updatePortfolioLoan(loan.id, "rate", event.target.value)
                    }
                    placeholder="6.75"
                  />
                </label>
                <label className="field">
                  <span>Payment Type</span>
                  <select
                    value={loan.paymentType}
                    onChange={(event) =>
                      updatePortfolioLoan(loan.id, "paymentType", event.target.value)
                    }
                  >
                    <option value="amortizing">Amortizing</option>
                    <option value="interest-only">Interest Only</option>
                  </select>
                </label>
                <label className="field">
                  <span>Term (Years)</span>
                  <input
                    type="number"
                    min="1"
                    value={loan.termYears}
                    disabled={loan.paymentType === "interest-only"}
                    onChange={(event) =>
                      updatePortfolioLoan(loan.id, "termYears", event.target.value)
                    }
                    placeholder="30"
                  />
                </label>
                <div className="field portfolio-inline-note">
                  <span>Computed Loan Amount</span>
                  <strong>{formatCurrency(loan.computedPrincipal)}</strong>
                  <small>
                    {loan.sizingMode === "principal-percent"
                      ? "Based on total portfolio basis price"
                      : "Computed from the selected loan sizing method"}
                  </small>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="section-tag">Asset Tabs</p>
            <h2>Properties</h2>
          </div>
          <button type="button" className="action-button" onClick={addProperty}>
            Add Property
          </button>
        </div>
        <div className="property-tabs">
          {propertyBundles.map((bundle, index) => (
            <button
              key={bundle.property.id}
              type="button"
              className={`property-tab ${bundle.property.id === normalizedActivePropertyId ? "is-active" : ""}`}
              onClick={() => setActivePropertyId(bundle.property.id)}
            >
              <span className="property-tab-label">
                {bundle.property.address || `Property ${index + 1}`}
              </span>
              <small>{formatCurrency(bundle.metrics.futureNOI)} future NOI</small>
            </button>
          ))}
        </div>
      </section>

      {activeBundle ? (
        <PropertyEditor
          property={activeBundle.property}
          propertyIndex={propertyBundles.findIndex(
            (bundle) => bundle.property.id === activeBundle.property.id,
          )}
          metrics={activeBundle.metrics}
          basisShare={activeBundle.basisShare}
          allocatedBasis={activeBundle.allocatedBasis}
          canRemoveProperty={stableProperties.length > 1}
          formatCurrency={formatCurrency}
          formatPercent={formatPercent}
          onRemoveProperty={() => removeProperty(activeBundle.property.id)}
          onUpdatePropertyField={(field, value) =>
            applyPropertyChange(activeBundle.property.id, field, value)
          }
          onAddUnit={() => appendUnit(activeBundle.property.id)}
          onUpdateUnit={(unitId, field, value) =>
            updateUnit(activeBundle.property.id, unitId, field, value)
          }
          onRemoveUnit={(unitId) => removeUnit(activeBundle.property.id, unitId)}
          onAddExpense={() => addExpense(activeBundle.property.id)}
          onUpdateExpense={(expenseId, field, value) =>
            updateExpense(activeBundle.property.id, expenseId, field, value)
          }
          onRemoveExpense={(expenseId) => removeExpense(activeBundle.property.id, expenseId)}
          onAddFlipItem={() => addFlipItem(activeBundle.property.id)}
          onUpdateFlipItem={(itemId, field, value) =>
            updateFlipItem(activeBundle.property.id, itemId, field, value)
          }
          onRemoveFlipItem={(itemId) => removeFlipItem(activeBundle.property.id, itemId)}
        />
      ) : null}
    </div>
  );
}

export default App;
