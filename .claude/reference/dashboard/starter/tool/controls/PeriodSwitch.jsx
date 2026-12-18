// CL-02 period-switch, converted from the design library to React. Same classes and look (tool/controls.css: .lib-seg).
// One choice of a period: a segmented switch. With a few periods (up to `few`) every one is a button, then All.
// With more: [All] beside a stepper. While All is pressed the stepper is one button, "Choose <label>", which picks the
// latest period; once a period is chosen it reads [previous] [the period, pressed] [next]. Periods arrive oldest first, labelled.
// <PeriodSwitch name="month" label="Month" all="All months" options={[{ value: "2026-08", label: "Aug 26" }]} value="2026-08" onChange={(v) => ...} />
export function PeriodSwitch({ name, label, options, value, onChange, all = "All", few = 6 }) {
  const at = options.findIndex((o) => o.value === value);
  const press = (v) => { if (v !== value) onChange(v); };
  const allButton = all == null ? null   /* an exported report with no all choice */
    : <button type="button" aria-pressed={at === -1 ? "true" : "false"} onClick={() => press(null)}>{all}</button>;
  if (options.length <= few) {
    return (
      <div className="cl-period" data-control="period" data-name={name}>
        <span className="cl-label">{label}</span>
        <div className="lib-seg" role="group" aria-label={label}>
          {options.map((o) => <button type="button" key={String(o.value)} aria-pressed={o.value === value ? "true" : "false"} onClick={() => press(o.value)}>{o.label}</button>)}
          {allButton}
        </div>
      </div>
    );
  }
  const last = options[options.length - 1];
  return (
    <div className="cl-period" data-control="period" data-name={name}>
      <span className="cl-label">{label}</span>
      <div className="cl-period-row">
        {allButton ? <div className="lib-seg" role="group" aria-label={`${label}: all`}>{allButton}</div> : null}
        <div className="lib-seg" role="group" aria-label={`${label}: one`}>
          {at === -1 ? (
            <button type="button" aria-pressed="false" onClick={() => press(last.value)}>Choose {String(label).toLowerCase()}</button>
          ) : (
            <>
              <button type="button" aria-label="Previous" aria-pressed="false" disabled={at === 0} onClick={() => press(options[at - 1].value)}>‹</button>
              <button type="button" aria-pressed="true">{options[at].label}</button>
              <button type="button" aria-label="Next" aria-pressed="false" disabled={at === options.length - 1} onClick={() => press(options[at + 1].value)}>›</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
