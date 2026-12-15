import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isTransientHarnessBuildFailure,
  runHarnessBuildWithRetry,
} from '../scripts/validator-parity.mjs';

const RATE_LIMITED =
  "Could not GET 'https://repo.maven.apache.org/maven2/org/jruby/joni/joni/2.2.7/joni-2.2.7.pom'. Received status code 429 from server: Too Many Requests";
const COMPILE_ERROR =
  "src/main/java/io/gala/schema/parity/Main.java:10: error: ';' expected\n> Compilation failed; see the compiler output.\nExecution failed for task ':compileJava'.";

test('network failures are retried and build failures are not', () => {
  assert.equal(isTransientHarnessBuildFailure(RATE_LIMITED), true);
  assert.equal(
    isTransientHarnessBuildFailure(
      'java.net.SocketException: Connection reset',
    ),
    true,
  );
  assert.equal(
    isTransientHarnessBuildFailure('Read timed out while downloading a jar'),
    true,
  );
  assert.equal(isTransientHarnessBuildFailure(COMPILE_ERROR), false);
  assert.equal(
    isTransientHarnessBuildFailure(`${COMPILE_ERROR}\n${RATE_LIMITED}`),
    false,
  );
  assert.equal(
    isTransientHarnessBuildFailure('Checksum verification failed'),
    false,
  );
  assert.equal(isTransientHarnessBuildFailure(''), false);
});

test('a transient failure is retried with a growing pause and reports the winning attempt', () => {
  const outcomes = [
    { status: 1, output: RATE_LIMITED },
    { status: 1, output: RATE_LIMITED },
    { status: 0, output: '' },
  ];
  /** @type {number[]} */
  const pauses = [];
  /** @type {string[]} */
  const lines = [];
  const result = runHarnessBuildWithRetry({
    run: () =>
      outcomes.shift() ?? { status: 1, output: 'unexpected extra attempt' },
    sleep: (ms) => pauses.push(ms),
    log: (line) => lines.push(line),
  });
  assert.equal(result.attempts, 3);
  assert.equal(pauses.length, 2);
  assert.ok((pauses[1] ?? 0) > (pauses[0] ?? 0));
  assert.match(lines.at(-1) ?? '', /succeeded on attempt 3 of 3/u);
});

test('a compile failure stops at the first attempt', () => {
  let runs = 0;
  assert.throws(
    () =>
      runHarnessBuildWithRetry({
        run: () => {
          runs += 1;
          return { status: 1, output: COMPILE_ERROR };
        },
        sleep: () => assert.fail('must not pause'),
        log: () => {},
      }),
    /failed on attempt 1 of 3/u,
  );
  assert.equal(runs, 1);
});

test('a network failure that never clears stops after three attempts', () => {
  let runs = 0;
  assert.throws(
    () =>
      runHarnessBuildWithRetry({
        run: () => {
          runs += 1;
          return { status: 1, output: RATE_LIMITED };
        },
        sleep: () => {},
        log: () => {},
      }),
    /failed on attempt 3 of 3/u,
  );
  assert.equal(runs, 3);
});
