export default function ComingSoon({ title, stage, go }) {
  return (
    <main id="main" className="soon">
      <h1>{title}</h1>
      <p>This module is built in <b>Stage {stage}</b> of the RING/27 roadmap and is not available yet.</p>
      <button className="primary" onClick={() => go('home')}>← Back to dashboard</button>
    </main>
  );
}
