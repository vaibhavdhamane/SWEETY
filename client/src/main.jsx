import { createRoot } from "react-dom/client";

function App() {
  return (
    <main>
      <h1>SWEETY</h1>
      <p>Personal blood glucose tracker</p>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
