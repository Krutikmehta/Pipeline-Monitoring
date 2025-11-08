// pipelineMonitor.test.js
const fs = require("fs");
const { exec } = require("child_process");
const {
  PipelineHealthMonitor,
  ComponentStatus,
  PipelineComponent,
} = require("../pipelineMonitor");

jest.mock("fs");
jest.mock("child_process", () => ({
  exec: jest.fn(),
}));

describe("PipelineHealthMonitor", () => {
  let monitor;

  beforeEach(() => {
    jest.clearAllMocks();
    fs.existsSync.mockReturnValue(true);
    fs.appendFileSync.mockImplementation(() => {});
    monitor = new PipelineHealthMonitor();
  });

  test("should initialize component status as healthy", () => {
    Object.values(PipelineComponent).forEach((component) => {
      expect(monitor.componentStatus[component]).toBe(ComponentStatus.HEALTHY);
      expect(monitor.recoveryAttempts[component]).toBe(0);
    });
  });

  test("performCheck should return true if container running", async () => {
    exec.mockImplementation((cmd, cb) => cb(null, "true", ""));
    const healthy = await monitor.performCheck(PipelineComponent.DATABASE);
    expect(healthy).toBe(true);
  });

  test("performCheck should return false if container not running", async () => {
    exec.mockImplementation((cmd, cb) => cb(null, "false", ""));
    const healthy = await monitor.performCheck(PipelineComponent.DATABASE);
    expect(healthy).toBe(false);
  });

  test("recover should restart container and mark healthy if successful", async () => {
    let callCount = 0;
    exec.mockImplementation((cmd, cb) => {
      callCount++;
      if (callCount === 1) cb(null, "", "");
      else cb(null, "true", "");
    });

    const result = await monitor.recover(PipelineComponent.DATABASE);
    expect(result).toBe(true);
    expect(monitor.componentStatus[PipelineComponent.DATABASE]).toBe(
      ComponentStatus.RECOVERING
    );
    expect(monitor.recoveryAttempts[PipelineComponent.DATABASE]).toBe(1);
  });

  test("monitorComponent marks DOWN after max retries", async () => {
    exec.mockImplementation((cmd, cb) => cb(null, "false", ""));
    monitor.maxRetries = 1;

    const alertSpy = jest.spyOn(monitor, "alert");

    await monitor.monitorComponent(PipelineComponent.DATABASE);
    await monitor.monitorComponent(PipelineComponent.DATABASE);

    expect(monitor.componentStatus[PipelineComponent.DATABASE]).toBe(
      ComponentStatus.DOWN
    );
  });

  test("getStatus returns correct structure and overall status", () => {
    monitor.componentStatus[PipelineComponent.DATABASE] =
      ComponentStatus.DEGRADED;
    const status = monitor.getStatus();
    expect(status).toHaveProperty("timestamp");
    expect(status).toHaveProperty("overall", ComponentStatus.DEGRADED);
    expect(status.components[PipelineComponent.DATABASE]).toMatchObject({
      status: ComponentStatus.DEGRADED,
      recoveries: 0,
    });
  });

  test("alert emits event", (done) => {
    monitor.on("alert", ({ component, message }) => {
      expect(component).toBe(PipelineComponent.DATABASE);
      expect(message).toContain("DOWN");
      done();
    });

    monitor.alert(PipelineComponent.DATABASE);
  });

  test("audit writes entry to audit log", () => {
    monitor.audit("TEST_EVENT", PipelineComponent.DATABASE, { info: "test" });

    // Check the last call to appendFileSync
    const lastCall =
      fs.appendFileSync.mock.calls[fs.appendFileSync.mock.calls.length - 1];

    expect(lastCall[0]).toBe("logs/pipeline_audit.log");
    expect(lastCall[1]).toContain('"event":"TEST_EVENT"');
  });
});
