import './Stepper.css';

export default function Stepper({ steps }) {
  return (
    <ul className="stepper">
      {steps.map((step, i) => (
        <li className="stepper-step" key={i}>
          <span className="stepper-dot" style={{ background: step.color }} />
          <div className="stepper-content">
            <div className="stepper-label">{step.label}</div>
            {step.time && <div className="stepper-time">{step.time}</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}
