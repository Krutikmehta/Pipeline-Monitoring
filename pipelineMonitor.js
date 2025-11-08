const fs = require("fs");
const { exec } = require("child_process");

const ComponentStatus = {
  HEALTHY: "healthy",
  DEGRADED: "degraded",
  DOWN: "down",
  RECOVERING: "recovering",
};

const PipelineComponent = {
  DATABASE: "database",
  VALIDATION_SERVICE: "validation_service",
  STORAGE: "Document store",
  CACHE: "cache",
};

const ContainerNames = {
  [PipelineComponent.DATABASE]: "db_service",
  [PipelineComponent.VALIDATION_SERVICE]: "validation_service",
  [PipelineComponent.STORAGE]: "storage_service",
  [PipelineComponent.CACHE]: "cache_service",
};

class Logger {
  constructor(source) {
    this.source = source;
    this.logFile = "logs/pipeline_monitor.log";
    if (!fs.existsSync("logs")) fs.mkdirSync("logs");
  }

  write(level, msg) {
    const entry = `${new Date().toISOString()} [${level}] [${
      this.source
    }] ${msg}\n`;
    fs.appendFileSync(this.logFile, entry);
    console.log(entry.trim());
  }

  info(msg) {
    this.write("INFO", msg);
  }
  warn(msg) {
    this.write("WARN", msg);
  }
  error(msg) {
    this.write("ERROR", msg);
  }
  critical(msg) {
    this.write("CRITICAL", msg);
  }
}

class PipelineHealthMonitor {
  constructor() {
    this.logger = new Logger("PipelineMonitor");
    this.auditLogFile = "logs/pipeline_audit.log";
    this.componentStatus = {};
    // this.failureCounts = {};
    this.recoveryAttempts = {};
    this.lastCheck = {};
    this.maxRetries = 2;
    this.retryDelay = 3000;
    this.healthInterval = 20000;

    for (const c of Object.values(PipelineComponent)) {
      this.componentStatus[c] = ComponentStatus.HEALTHY;
      // this.failureCounts[c] = 0;
      this.recoveryAttempts[c] = 0;
      this.lastCheck[c] = new Date();
    }

    this.logger.info("Pipeline monitor initialized");
  }

  exec(cmd) {
    return new Promise((resolve, reject) => {
      exec(cmd, (err, stdout, stderr) => {
        if (err) reject(stderr || err.message);
        else resolve(stdout.trim());
      });
    });
  }

  async checkContainer(containerName) {
    try {
      const result = await this.exec(
        `docker inspect -f '{{.State.Running}}' ${containerName}`
      );
      return result === "true";
    } catch {
      return false;
    }
  }

  async performCheck(component) {
    const container = ContainerNames[component];
    const healthy = await this.checkContainer(container);
    this.lastCheck[component] = new Date();
    return healthy;
  }

  async recover(component) {
    const container = ContainerNames[component];
    this.recoveryAttempts[component]++;
    this.componentStatus[component] = ComponentStatus.RECOVERING;
    this.audit("RECOVERY_ATTEMPT", component, {
      attempt: this.recoveryAttempts[component],
    });

    this.logger.warn(`Restarting container for ${component}...`);
    try {
      await this.exec(`docker restart ${container}`);
      await new Promise((r) => setTimeout(r, 3000));
      const ok = await this.checkContainer(container);
      if (ok) {
        this.logger.info(
          `${component} successfully recovered (container restarted).`
        );
        this.audit("RECOVERY_SUCCESS", component);
        return true;
      }
      throw new Error("Container restart failed");
    } catch (err) {
      this.logger.error(`${component} recovery failed: ${err}`);
      this.audit("RECOVERY_FAILED", component, { error: err });
      return false;
    }
  }

  async monitorComponent(component) {
    const healthy = await this.performCheck(component);
    if (healthy) {
      if (this.componentStatus[component] !== ComponentStatus.HEALTHY) {
        this.logger.info(`${component} is back online`);
        this.audit("RECOVERY_SUCCESS", component);
      }
      this.componentStatus[component] = ComponentStatus.HEALTHY;
      this.recoveryAttempts[component] = 0;
      return;
    }

    this.audit("FAILURE_DETECTED", component, {});
    this.logger.warn(`${component} failed health check`);

    if (this.recoveryAttempts[component] < this.maxRetries) {
      const ok = await this.recover(component);
      if (ok) {
        this.componentStatus[component] = ComponentStatus.HEALTHY;
        return;
      }
      this.componentStatus[component] = ComponentStatus.DEGRADED;
    } else {
      this.componentStatus[component] = ComponentStatus.DOWN;
      this.logger.critical(
        `${component} marked DOWN after ${this.maxRetries} retries`
      );
      this.alert(component);
    }
  }

  async monitorAll() {
    this.logger.info("Running health checks...");
    await Promise.all(
      Object.values(PipelineComponent).map((c) => this.monitorComponent(c))
    );
  }

  getStatus() {
    const overall = this.computeOverall();
    return {
      timestamp: new Date().toISOString(),
      overall,
      message: this.editorMsg(overall),
      action: this.suggestAction(overall),
      components: Object.fromEntries(
        Object.entries(this.componentStatus).map(([c, s]) => [
          c,
          {
            status: s,
            last_checked: this.lastCheck[c].toISOString(),
            recoveries: this.recoveryAttempts[c],
          },
        ])
      ),
    };
  }

  computeOverall() {
    const states = Object.values(this.componentStatus);
    if (states.includes(ComponentStatus.DOWN)) return ComponentStatus.DOWN;
    if (states.includes(ComponentStatus.RECOVERING))
      return ComponentStatus.RECOVERING;
    if (states.includes(ComponentStatus.DEGRADED))
      return ComponentStatus.DEGRADED;
    return ComponentStatus.HEALTHY;
  }

  editorMsg(status) {
    switch (status) {
      case ComponentStatus.HEALTHY:
        return "System is operating normally.";
      case ComponentStatus.DEGRADED:
        return "Publishing may be slower than usual.";
      case ComponentStatus.RECOVERING:
        return "System is recovering. Please wait.";
      case ComponentStatus.DOWN:
        return "Publishing unavailable. Engineering notified.";
      default:
        return "Unknown status.";
    }
  }

  suggestAction(status) {
    switch (status) {
      case ComponentStatus.HEALTHY:
        return "No action needed.";
      case ComponentStatus.DEGRADED:
        return "Avoid bulk publishing, retry soon.";
      case ComponentStatus.RECOVERING:
        return "Wait for recovery to complete.";
      case ComponentStatus.DOWN:
        return "Contact tech@essentiallysports.com.";
      default:
        return "Check with support.";
    }
  }

  alert(component) {
    const msg = `ALERT: ${component} is DOWN after repeated recovery failures.`;
    this.logger.critical(msg);
    this.audit("ALERT_TRIGGERED", component, { message: msg });
  }

  audit(event, component, details = {}) {
    const entry = {
      timestamp: new Date().toISOString(),
      event,
      component,
      details,
    };
    fs.appendFileSync(this.auditLogFile, JSON.stringify(entry) + "\n");
  }

  start() {
    this.logger.info("Starting pipeline monitoring...");
    this.monitorAll();
    this._interval = setInterval(() => this.monitorAll(), this.healthInterval);
  }

  stop() {
    if (this._interval) clearInterval(this._interval);
    this.logger.info("Monitoring stopped.");
  }
}

module.exports = { PipelineHealthMonitor, ComponentStatus, PipelineComponent };
