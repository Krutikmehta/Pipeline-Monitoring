# Publishing Pipeline Monitoring Dashboard

A Node.js-based monitoring system for the publishing pipeline, tracking key components like database, validation service, storage, and cache. The system performs health checks, attempts auto-recovery, logs all events, and provides a real-time dashboard for editors and engineers.

---

## Features

- **Component Health Monitoring:** Continuously checks the status of pipeline components (database, validation service, storage, cache) via Docker container health.
- **Auto-Recovery:** Attempts to restart failing containers automatically up to a configurable maximum retry count.
- **Status Logging:** Logs health checks, failures, recoveries, and alerts to persistent files.
- **Dashboard:** Provides a web interface displaying overall pipeline status, individual component health, recovery attempts, and suggested actions.

---

## Table of Contents

- [Installation](#installation)
- [Usage](#usage)
- [Components](#components)
- [Configuration](#configuration)
- [Logging & Audit](#logging--audit)
- [Endpoints](#endpoints)
- [Dashboard](#dashboard)
- [License](#license)

---

## Installation

1. **Clone the repository:**

```bash
git clone https://github.com/your-org/pipeline-monitor.git
cd pipeline-monitor
```

2. **Install dependencies:**

```bash
npm install
```

3. **Ensure Docker is running** on the host machine, as container health is checked via Docker commands.

---

## Usage

Start the monitoring server:

```bash
node server.js
```

By default, the API and dashboard are available at:

```
http://localhost:4000/status
```

---

## Components

The monitoring system tracks these key pipeline components:

| Component          | Docker Container Name |
| ------------------ | --------------------- |
| Database           | `db_service`          |
| Validation Service | `validation_service`  |
| Storage (Document) | `storage_service`     |
| Cache              | `cache_service`       |

---

## Configuration

- **Health Check Interval:** `healthInterval` (default: 20 seconds)
- **Max Recovery Attempts:** `maxRetries` (default: 2)
- **Retry Delay:** `retryDelay` (default: 3 seconds)

These settings can be adjusted in `pipelineMonitor.js` constructor.

---

## Logging & Audit

All logs are stored in the `logs/` directory:

- **General Logs:** `logs/pipeline_monitor.log`

  - Tracks health checks, recovery attempts, warnings, and critical events.

- **Audit Logs:** `logs/pipeline_audit.log`

  - JSON-formatted entries of all important events, e.g., failures, recoveries, alerts.

---

## Endpoints

- **GET `/status`**
  Returns the current pipeline status as HTML dashboard (default) or JSON.

- **Query Parameters:**

  - `format=json` → Returns JSON response.

**Example JSON response:**

```json
{
  "timestamp": "2025-11-08T14:30:00.000Z",
  "overall": "healthy",
  "message": "System is operating normally.",
  "action": "No action needed.",
  "components": {
    "database": {
      "status": "healthy",
      "last_checked": "2025-11-08T14:30:00.000Z",
      "recoveries": 0
    },
    "validation_service": {
      "status": "healthy",
      "last_checked": "2025-11-08T14:30:00.000Z",
      "recoveries": 0
    }
  }
}
```

---

## Dashboard

- Displays overall status, messages, suggested actions, and last update timestamp.
- Shows individual component cards with:

  - Current status (healthy, degraded, recovering, down)
  - Last checked timestamp
  - Recovery attempts

- Auto-refreshes every **30 seconds**.

---

## License

MIT License © 2025 EssentiallySports
