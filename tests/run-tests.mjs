// Importing node:test suites into one process avoids child-process isolation in sandboxes.
await import("./settings.test.mjs");
await import("./content.test.mjs");
await import("./popup.test.mjs");
await import("./extension-black-box.test.mjs");
