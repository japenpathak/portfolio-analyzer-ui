import CurrencyInput from "./CurrencyInput";
import { toNumber } from "./portfolioModel";

function MetricCard({ label, value, helper }) {
  return (
    <article className="metric-card">
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
      {helper ? <small>{helper}</small> : null}
    </article>
  );
}

function PropertyMetricGroup({ tag, title, description, children }) {
  return (
    <section className="metric-group">
      <div className="metric-group-heading">
        <p className="section-tag">{tag}</p>
        <h3>{title}</h3>
        {description ? <p>{description}</p> : null}
      </div>
      <div className="property-output-grid">{children}</div>
    </section>
  );
}

function PropertySummary({ metrics, basisShare, allocatedBasis, formatCurrency, formatPercent }) {
  return (
    <div className="summary-strip property-summary-strip">
      <span>Allocated Basis: {formatCurrency(allocatedBasis)}</span>
      <span>Basis Share: {formatPercent(basisShare)}</span>
      <span>Current NOI: {formatCurrency(metrics.currentNOI)}</span>
      <span>Future NOI: {formatCurrency(metrics.futureNOI)}</span>
      <span>Current Value @ 12%: {metrics.currentValueAt12 ? formatCurrency(metrics.currentValueAt12) : "N/A"}</span>
    </div>
  );
}

function PropertyEditor({
  property,
  propertyIndex,
  metrics,
  basisShare,
  allocatedBasis,
  canRemoveProperty,
  formatCurrency,
  formatPercent,
  onRemoveProperty,
  onUpdatePropertyField,
  onAddUnit,
  onUpdateUnit,
  onRemoveUnit,
  onAddExpense,
  onUpdateExpense,
  onRemoveExpense,
  onAddFlipItem,
  onUpdateFlipItem,
  onRemoveFlipItem,
}) {
  const totalFlipCost = property.flipItems.reduce(
    (sum, item) => sum + toNumber(item.cost),
    0,
  );
  const totalRentIncreaseMonthly = property.flipItems.reduce(
    (sum, item) => sum + toNumber(item.rentIncreaseMonthly),
    0,
  );
  const totalExpenseReductionMonthly = property.flipItems.reduce(
    (sum, item) => sum + toNumber(item.expenseReductionMonthly),
    0,
  );
  const totalAnnualFlipBenefit =
    (totalRentIncreaseMonthly + totalExpenseReductionMonthly) * 12;
  const totalFlipReturn =
    totalFlipCost > 0 ? totalAnnualFlipBenefit / totalFlipCost : null;

  return (
    <article className="panel property-card">
      <div className="panel-heading">
        <div>
          <p className="section-tag">Property {propertyIndex + 1}</p>
          <h2>{property.address || `Property ${propertyIndex + 1}`}</h2>
        </div>
        <button
          type="button"
          className="ghost-button"
          onClick={onRemoveProperty}
          disabled={!canRemoveProperty}
        >
          Remove Property
        </button>
      </div>

      <div className="field-grid field-grid-4">
        <label className="field field-wide">
          <span>Property Address</span>
          <input
            type="text"
            value={property.address}
            onChange={(event) => onUpdatePropertyField("address", event.target.value)}
            placeholder="123 Main St, City, State"
          />
        </label>
        <label className="field">
          <span>Vacancy %</span>
          <input
            type="number"
            min="0"
            step="0.1"
            value={property.vacancyRate}
            onChange={(event) => onUpdatePropertyField("vacancyRate", event.target.value)}
            placeholder="5"
          />
        </label>
        <div className="field portfolio-inline-note">
          <span>Distributed Basis</span>
          <strong>{formatCurrency(allocatedBasis)}</strong>
          <small>{formatPercent(basisShare)} of portfolio basis</small>
        </div>
      </div>

      <PropertySummary
        metrics={metrics}
        basisShare={basisShare}
        allocatedBasis={allocatedBasis}
        formatCurrency={formatCurrency}
        formatPercent={formatPercent}
      />

      <div className="metrics-stack">
        <PropertyMetricGroup
          tag="Current Numbers"
          title="In-Place Property Performance"
          description="Current occupied rent, current annual expense load, and the property&apos;s in-place operating results."
        >
          <MetricCard
            label="Current Total Monthly Rent"
            value={formatCurrency(metrics.currentTotalMonthlyRent)}
          />
          <MetricCard
            label="Current Total Annual Expense"
            value={formatCurrency(metrics.operatingExpensesAnnual)}
          />
          <MetricCard
            label="Current NOI"
            value={formatCurrency(metrics.currentNOI)}
          />
          <MetricCard
            label="Current Cap Rate"
            value={metrics.currentCapRate !== null ? formatPercent(metrics.currentCapRate) : "N/A"}
          />
          <MetricCard
            label="Current Value @ 10%"
            value={metrics.currentValueAt10 ? formatCurrency(metrics.currentValueAt10) : "N/A"}
          />
        </PropertyMetricGroup>

        <PropertyMetricGroup
          tag="Future And Post-Flip Numbers"
          title="Market And Stabilized Outlook"
          description="Market-rent and post-flip metrics based on market rents, rent lifts, and modeled expense reductions."
        >
          <MetricCard
            label="Current Total Market Rent"
            value={formatCurrency(metrics.currentTotalMarketRent)}
          />
          <MetricCard
            label="Post Flip Monthly Rent"
            value={formatCurrency(metrics.postFlipMonthlyRent)}
          />
          <MetricCard
            label="Post Flip Annual Rent"
            value={formatCurrency(metrics.postFlipAnnualRent)}
          />
          <MetricCard
            label="Annual Rent Increase"
            value={formatCurrency(metrics.annualRentLift)}
          />
          <MetricCard
            label="Annual Expense Reduction"
            value={formatCurrency(metrics.annualExpenseReduction)}
          />
          <MetricCard
            label="Future NOI"
            value={formatCurrency(metrics.futureNOI)}
          />
          <MetricCard
            label="Future Cap Rate"
            value={metrics.futureCapRate !== null ? formatPercent(metrics.futureCapRate) : "N/A"}
          />
          <MetricCard
            label="Future Value @ 10%"
            value={metrics.futureValueAt10 ? formatCurrency(metrics.futureValueAt10) : "N/A"}
          />
        </PropertyMetricGroup>
      </div>

      <div className="property-section">
        <div className="panel-heading">
          <div>
            <p className="section-tag">Rent Roll</p>
            <h2>Units</h2>
          </div>
        </div>
        <div className="stack">
          {property.units.map((unit, unitIndex) => (
            <article className="subpanel" key={unit.id}>
              <div className="subpanel-header">
                <h3>{unit.label || `Unit ${unitIndex + 1}`}</h3>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => onRemoveUnit(unit.id)}
                  disabled={property.units.length === 1}
                >
                  Remove
                </button>
              </div>
              <div className="field-grid">
                <label className="field">
                  <span>Unit Label</span>
                  <input
                    type="text"
                    value={unit.label}
                    onChange={(event) => onUpdateUnit(unit.id, "label", event.target.value)}
                    placeholder="2F / Store A"
                  />
                </label>
                <label className="field">
                  <span>Type</span>
                  <select
                    value={unit.type}
                    onChange={(event) => onUpdateUnit(unit.id, "type", event.target.value)}
                  >
                    <option>Apartment</option>
                    <option>Storefront</option>
                  </select>
                </label>
                <label className="field">
                  <span>Beds</span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={unit.beds}
                    onChange={(event) => onUpdateUnit(unit.id, "beds", event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Baths</span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={unit.baths}
                    onChange={(event) => onUpdateUnit(unit.id, "baths", event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Sq Ft</span>
                  <input
                    type="number"
                    min="0"
                    value={unit.sqft}
                    onChange={(event) => onUpdateUnit(unit.id, "sqft", event.target.value)}
                    placeholder="950"
                  />
                </label>
                <label className="field">
                  <span>Condition</span>
                  <select
                    value={unit.condition}
                    onChange={(event) => onUpdateUnit(unit.id, "condition", event.target.value)}
                  >
                    <option>Poor</option>
                    <option>Average</option>
                    <option>Best Quality</option>
                  </select>
                </label>
                <label className="field">
                  <span>Current Rent / Month</span>
                  <CurrencyInput
                    value={unit.currentRent}
                    onChange={(value) => onUpdateUnit(unit.id, "currentRent", value)}
                    placeholder="$1,450"
                  />
                </label>
                <label className="field">
                  <span>Market Rent / Month</span>
                  <CurrencyInput
                    value={unit.marketRent}
                    onChange={(value) => onUpdateUnit(unit.id, "marketRent", value)}
                    placeholder="$1,650"
                  />
                </label>
              </div>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={unit.occupied}
                  onChange={(event) => onUpdateUnit(unit.id, "occupied", event.target.checked)}
                />
                <span>Currently occupied</span>
              </label>
            </article>
          ))}
        </div>
        <button type="button" className="action-button wide-button" onClick={onAddUnit}>
          Add Unit
        </button>
      </div>

      <div className="property-section">
        <div className="panel-heading">
          <div>
            <p className="section-tag">Operating Costs</p>
            <h2>Annual Expenses</h2>
          </div>
          <button type="button" className="action-button" onClick={onAddExpense}>
            Add Expense
          </button>
        </div>
        <div className="stack compact">
          {property.expenses.map((expense) => (
            <div className="row-card" key={expense.id}>
              <label className="field">
                <span>Expense Type</span>
                <input
                  type="text"
                  value={expense.type}
                  onChange={(event) => onUpdateExpense(expense.id, "type", event.target.value)}
                />
              </label>
              <label className="field">
                <span>Annual Amount</span>
                <CurrencyInput
                  value={expense.amount}
                  onChange={(value) => onUpdateExpense(expense.id, "amount", value)}
                  placeholder="$0"
                />
              </label>
              <button type="button" className="ghost-button" onClick={() => onRemoveExpense(expense.id)}>
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="property-section">
        <div className="panel-heading">
          <div>
            <p className="section-tag">Value-Add Plan</p>
            <h2>Flip / Rehab Items</h2>
          </div>
        </div>
        <div className="summary-strip">
          <span>Total Flip Value: {formatCurrency(totalFlipCost)}</span>
          <span>
            Total Rent Increase / Month: {formatCurrency(totalRentIncreaseMonthly)}
          </span>
          <span>
            Total Expense Reduction / Month:{" "}
            {formatCurrency(totalExpenseReductionMonthly)}
          </span>
          <span>
            Total Rate Of Return:{" "}
            {totalFlipReturn !== null ? formatPercent(totalFlipReturn) : "N/A"}
          </span>
        </div>
        {property.flipItems.length === 0 ? (
          <div className="empty-state">
            <strong>No flip items yet.</strong>
            <p>
              Add unit-level or property-level projects and the app will roll
              their rent lift and expense savings into future NOI.
            </p>
          </div>
        ) : (
          <div className="stack">
            {property.flipItems.map((item) => {
              const monthlyBenefit =
                toNumber(item.rentIncreaseMonthly) +
                toNumber(item.expenseReductionMonthly);
              const annualBenefit = monthlyBenefit * 12;
              const cost = toNumber(item.cost);
              const breakEvenMonths =
                cost > 0 && monthlyBenefit > 0 ? cost / monthlyBenefit : null;
              const annualReturn = cost > 0 ? annualBenefit / cost : null;

              return (
                <article className="subpanel" key={item.id}>
                  <div className="subpanel-header">
                    <h3>{item.label || "New Flip Item"}</h3>
                    <button type="button" className="ghost-button" onClick={() => onRemoveFlipItem(item.id)}>
                      Remove
                    </button>
                  </div>
                  <div className="field-grid">
                    <label className="field">
                      <span>Line Item</span>
                      <input
                        type="text"
                        value={item.label}
                        onChange={(event) => onUpdateFlipItem(item.id, "label", event.target.value)}
                        placeholder="Kitchen refresh / facade upgrade"
                      />
                    </label>
                    <label className="field">
                      <span>Scope</span>
                      <select
                        value={item.scope}
                        onChange={(event) => onUpdateFlipItem(item.id, "scope", event.target.value)}
                      >
                        <option value="property">Property</option>
                        <option value="unit">Unit</option>
                      </select>
                    </label>
                    <label className="field">
                      <span>Unit</span>
                      <select
                        value={item.unitId}
                        disabled={item.scope !== "unit"}
                        onChange={(event) => onUpdateFlipItem(item.id, "unitId", event.target.value)}
                      >
                        <option value="">Select unit</option>
                        {property.units.map((unit, unitIndex) => (
                          <option key={unit.id} value={unit.id}>
                            {unit.label || `Unit ${unitIndex + 1}`}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>Project Cost</span>
                      <CurrencyInput
                        value={item.cost}
                        onChange={(value) => onUpdateFlipItem(item.id, "cost", value)}
                        placeholder="$12,000"
                      />
                    </label>
                    <label className="field">
                      <span>Rent Increase / Month</span>
                      <CurrencyInput
                        value={item.rentIncreaseMonthly}
                        onChange={(value) =>
                          onUpdateFlipItem(item.id, "rentIncreaseMonthly", value)
                        }
                        placeholder="$200"
                      />
                    </label>
                    <label className="field">
                      <span>Expense Reduction / Month</span>
                      <CurrencyInput
                        value={item.expenseReductionMonthly}
                        onChange={(value) =>
                          onUpdateFlipItem(item.id, "expenseReductionMonthly", value)
                        }
                        placeholder="$45"
                      />
                    </label>
                  </div>
                  <div className="summary-bar">
                    <span>Annual benefit: {formatCurrency(annualBenefit)}</span>
                    <span>
                      Break-even: {breakEvenMonths ? `${breakEvenMonths.toFixed(1)} months` : "N/A"}
                    </span>
                    <span>
                      Annual return: {annualReturn !== null ? formatPercent(annualReturn) : "N/A"}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <button type="button" className="action-button wide-button" onClick={onAddFlipItem}>
          Add Flip Item
        </button>
      </div>

    </article>
  );
}

export default PropertyEditor;
