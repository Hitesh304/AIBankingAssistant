import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./style.css";

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("Northstar UI crashed:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: "40px", fontFamily: "Arial, sans-serif", color: "#34455a" }}>
          <h2>Something went wrong</h2>
          <p>The dashboard hit a display error. Your saved data has not been deleted.</p>
          <button onClick={() => window.location.reload()}>Reload application</button>
          <p style={{ fontSize: "12px", color: "#8793a3" }}>
            If this happens again, open the browser developer console and check the first red error.
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
);
