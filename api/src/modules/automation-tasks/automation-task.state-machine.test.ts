import { AutomationStatus } from "@concert/database";
import { describe, expect, it } from "vitest";
import {
  canTransitionTask,
  taskTransitions,
  terminalTaskStates
} from "./automation-task.state-machine.js";

const states = Object.values(AutomationStatus);

describe("automation task state machine", () => {
  it("allows every explicitly configured transition", () => {
    for (const currentState of states) {
      for (const target of taskTransitions[currentState]) {
        expect(canTransitionTask(currentState, target)).toBe(true);
      }
    }
  });

  it("rejects every transition not explicitly configured", () => {
    for (const currentState of states) {
      for (const target of states) {
        if (!taskTransitions[currentState].includes(target)) {
          expect(canTransitionTask(currentState, target)).toBe(false);
        }
      }
    }
  });

  it("does not allow transitions out of terminal states", () => {
    for (const terminalState of terminalTaskStates) {
      for (const target of states) {
        expect(canTransitionTask(terminalState, target)).toBe(false);
      }
    }
  });
});
