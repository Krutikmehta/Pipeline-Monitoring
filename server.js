const express = require("express");
const { PipelineHealthMonitor } = require("./pipelineMonitor");

const app = express();
const monitor = new PipelineHealthMonitor();

monitor.start();

function renderStatusPage(status) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Publishing Pipeline Monitoring Dashboard</title>
  <style>
    body {
      font-family: "Inter", sans-serif;
      background-color: #f6f8fa;
      margin: 0;
      padding: 20px;
      color: #222;
    }

    h1 {
      text-align: center;
      margin-bottom: 10px;
    }

    .summary {
      background: white;
      padding: 16px 20px;
      border-radius: 10px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.05);
      margin-bottom: 20px;
    }

    .summary strong {
      color: #0077cc;
    }

    .components {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 15px;
    }

    .card {
      background: white;
      border-radius: 10px;
      padding: 15px 18px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.05);
      border-left: 6px solid transparent;
      transition: transform 0.2s ease;
    }

    .card:hover {
      transform: translateY(-3px);
    }

    .card h3 {
      margin: 0 0 8px 0;
      text-transform: capitalize;
    }

    .status {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 0.85em;
      font-weight: bold;
      color: white;
      text-transform: uppercase;
    }

    .healthy { background-color: #28a745; }
    .degraded { background-color: #ffc107; color: #222; }
    .down { background-color: #dc3545; }
    .recovering { background-color: #17a2b8; }

    .meta {
      font-size: 0.9em;
      margin-top: 8px;
    }

    footer {
      text-align: center;
      font-size: 0.85em;
      margin-top: 30px;
      color: #777;
    }
  </style>
</head>
<body>

  <h1>Publishing Pipeline Monitoring</h1>

  <div class="summary" id="summary">
    <p><strong>Overall:</strong> ${status.overall}</p>
    <p><strong>Message:</strong> ${status.message}</p>
    <p><strong>Suggested Action:</strong> ${status.action}</p>
    <p><small><strong>Last Updated:</strong> ${new Date(
      status.timestamp
    ).toLocaleString()}</small></p>
  </div>

  <div class="components">
    ${Object.entries(status.components)
      .map(([name, info]) => {
        const color = getStatusColor(info.status);
        return `
        <div class="card" style="border-left-color:${color}">
          <h3>${name.replaceAll("_", " ")}</h3>
          <span class="status ${info.status}">${info.status}</span>
          <div class="meta">
            <p><strong>Last Checked:</strong> ${new Date(
              info.last_checked
            ).toLocaleString()}</p>
          </div>
        </div>`;
      })
      .join("")}
  </div>

  <footer>© 2025 Publishing Pipeline Monitor</footer>

  <script>
    // Auto-refresh every 30 seconds
    setTimeout(() => window.location.reload(), 30000);
  </script>

</body>
</html>
`;
}

// Helper for status colors
function getStatusColor(status) {
  switch (status) {
    case "healthy":
      return "#28a745";
    case "degraded":
      return "#ffc107";
    case "down":
      return "#dc3545";
    case "recovering":
      return "#17a2b8";
    default:
      return "#ccc";
  }
}

app.get("/status", (req, res) => {
  const status = monitor.getStatus();

  console.log(status);
  if (req.query.format === "json") {
    res.json(status);
  } else {
    res.setHeader("Content-Type", "text/html");
    res.send(renderStatusPage(status));
  }
});

app.listen(4000, () =>
  console.log("Pipeline monitor API running at http://localhost:4000/status")
);
